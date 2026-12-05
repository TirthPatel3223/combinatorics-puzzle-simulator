/**
 * The Curvy Copter and Curvy Copter Plus for the shape-graph exporter (shapes.gen.ts).
 *
 * Legality is the app's own engine (src/curvy/state.ts, notation.ts), never re-derived. Resolving a token
 * (`UF+`, `UF-`, `UF`) costs about 6 ms there, far too slow for every token of every shape, so the
 * resolver below memoises the engine's pure sub-results and composes them the way `resolveTurn` does:
 *
 *   - partition (state.ts:145-172) is per piece: the engine's `coneRange` of that piece about the axis,
 *     classified exactly as `partition` does, keyed by the piece kind and its world transform;
 *   - stop candidates (state.ts:313-334) are per moving piece; they are merged and sorted as `stops` does;
 *   - the unlock probes (`movingClearOf`, state.ts:294-299, 337-350) are an AND over the moving pieces of
 *     the engine's `coneRange` of one piece under the probe rotation, so they are memoised per piece;
 *   - the swept collision test (`sweep`, state.ts:207-288) is an OR over pairs (straddler, other piece);
 *     each pair is the engine's own `sweep` run on a partition of just those two pieces. A pair whose
 *     bounding spheres can never meet at any angle of the turn is skipped, as the engine's prefilter
 *     would skip it at every step.
 *
 * Facts are keyed by the *actual* world transform of a piece (orientation · home), not by its placement
 * (review item R2): the engine's surface samples are not symmetric under the edge's 2-fold or the
 * corner's 3-fold symmetry, so a flipped edge or a twisted corner could in principle behave differently.
 * Whenever a fact about an edge or a corner is computed, it is also computed for every other symmetric
 * representative of the same placement, and any difference is recorded as an engine finding.
 *
 * differential.gen.ts checks the composition against the unmodified `resolveTurn` on random states.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLORS, CUT_TILT_DEG, EXACT_TOL, OVERLAP_TOL, SAMPLE_SPACING, SWEEP_STEP_DEG } from '../../../src/curvy/config';
import {
  APEX,
  type CubeFace,
  type Constraint,
  EDGES,
  EDGE_AXIS,
  type EdgeName,
  FACES,
  FACE_NORMAL,
  coneSd,
  edgeOfAxis,
  pieceValue,
} from '../../../src/curvy/geometry';
import { type AppliedTurn, type Notated, resolveTurn } from '../../../src/curvy/notation';
import { OrientationTable, aligningTurn, rotation } from '../../../src/curvy/orient';
import { CUBE_ROTATIONS, type CurvyModel, buildModel } from '../../../src/curvy/pieces';
import { CurvyState } from '../../../src/curvy/state';
import type { CurvyVariantId } from '../../../src/curvy/variants';
import { mulberry32 } from '../../../src/puzzle/moves';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, sub } from '../../../src/puzzle/vec';
import * as X from './exact';

export const VARIANTS = {
  'curvy-copter': { model: 'cc', name: 'curvy_copter', title: 'Curvy Copter' },
  'curvy-copter-plus': { model: 'plus', name: 'curvy_copter_plus', title: 'Curvy Copter Plus' },
} as const satisfies Record<string, { model: CurvyVariantId; name: string; title: string }>;
export type CurvyVariant = keyof typeof VARIANTS;

/** Angle offset of the stop probes; a module constant of state.ts (checked against its source below). */
export const STOP_PROBE = 0.004;
const TWO_PI = 2 * Math.PI;
const NAX = EDGES.length;
/** Token kinds, in the order every axis is resolved. */
export const TOKENS = ['+', '-', ''] as const;
const PLUS = 0;
const MINUS = 1;
const HALF = 2;
const MAX_TURNS = 4096;

// partition categories
const MOVING = 1;
const STRADDLE = 2;
const DEEP = 4;
/** Partition category bits, for diagnostics. */
export const CATEGORY = { MOVING, STRADDLE, DEEP } as const;

export interface Part {
  moving: number[];
  stationary: number[];
  deepMoving: number[];
  deepStationary: number[];
  /** Pieces crossing the cut (riding or staying). */
  straddlers: number;
}

const newPart = (): Part => ({ moving: [], stationary: [], deepMoving: [], deepStationary: [], straddlers: 0 });

/**
 * Legality rule. The export always uses 'engine' (the app's rules). The other two exist only for
 * diagnose.gen.ts, to measure how the engine's rules move the shape count: 'clean-cut' blocks a turn
 * whenever any piece crosses its cut (the bare mechanism, no riding straddlers), 'no-collision' keeps the
 * engine's partition but drops its swept collision test.
 */
export type Rule = 'engine' | 'clean-cut' | 'no-collision';

/** A stop candidate of one piece: the raw aligning turn (state.ts:323) and the edge it aligns with. */
export interface PieceCand {
  readonly raw: number;
  readonly c: number;
  readonly s: number;
  readonly turn: number;
  readonly e: number;
}

/** A merged candidate, as `stops` builds them (state.ts:325-331). */
interface Cand {
  readonly angle: number;
  readonly c: number;
  readonly s: number;
  readonly turn: number;
  readonly edges: number[];
}

/** A resolved token: the fixed move (exact turn id), the signed angle turned and the moving pieces. */
export interface Resolution {
  readonly turn: number;
  readonly angle: number;
  readonly c: number;
  readonly s: number;
  readonly moving: readonly number[];
}

export interface Successor {
  readonly move: number;
  readonly angle: number;
  readonly token: number;
  readonly next: Int32Array;
}

interface Finding {
  count: number;
  examples: unknown[];
}

const rows3 = (m: Mat3): number[][] => [
  [m[0], m[1], m[2]],
  [m[3], m[4], m[5]],
  [m[6], m[7], m[8]],
];

function growInt8(a: Int8Array, need: number): Int8Array {
  if (need <= a.length) return a;
  const b = new Int8Array(Math.max(need, a.length * 2)).fill(-1);
  b.set(a);
  return b;
}

/**
 * Exact tables (piece transforms, placements, turns) and the memoised resolver for one variant.
 */
export class CurvyTables {
  readonly variant: CurvyVariant;
  readonly model: CurvyModel;
  readonly pieces: number;
  /** Per shape (piece kind): its rotational symmetries (cube rotations, exact), identity first. */
  readonly sym: X.Exact[][] = [];
  /** Per shape, per symmetry q: sticker j of the prototype is carried to sticker symPerm[k][q][j]. */
  readonly symPerm: number[][][] = [];
  /** Per shape, per symmetry q: the index of its inverse. */
  private readonly symInv: number[][] = [];

  // actual transforms ("xforms"): one per (kind, world transform) seen
  readonly xfShape: number[] = [];
  readonly xfMat: X.Exact[] = [];
  readonly xfPl: number[] = [];
  readonly xfRep: number[] = [];
  private readonly xfPiece: number[] = [];
  private readonly xfIndex = new Map<string, number>();

  // placements: a kind at a world pose modulo the kind's symmetry
  readonly plShape: number[] = [];
  readonly plMat: X.Exact[] = [];
  readonly plReps: Int32Array[] = [];
  private readonly plIndex = new Map<string, number>();

  // exact turns about the edge axes (the fixed moves)
  readonly turnAxis: number[] = [];
  readonly turnMat: X.Exact[] = [];
  readonly turnC: number[] = [];
  readonly turnS: number[] = [];
  private readonly turnInv: number[] = [];
  private readonly turnIndex = new Map<string, number>();

  // memos
  private cat: Int8Array = new Int8Array(1 << 16).fill(-1);
  private readonly cands: (PieceCand[] | undefined)[] = [];
  private readonly probes = new Map<string, boolean>();
  private readonly pairs = new Map<string, boolean>();
  private readonly firsts = new Map<string, Cand | null>();
  private readonly applied = new Map<number, number>();
  private readonly spheres = new Map<number, Float64Array | null>();
  private readonly orientCache = new Map<number, number>();

  private readonly scratch: CurvyState;
  private readonly piecesOfShape: number[][] = [];
  private readonly edgePiece = new Map<EdgeName, number>();
  private readonly part = newPart();
  private readonly partB = newPart();
  readonly stats = { engineCalls: 0, pairsSkipped: 0, firstHits: 0, firstMisses: 0 };

  /** Engine findings: facts that differ between symmetric representatives of one placement (R2). */
  readonly r2: Record<'partition' | 'candidates' | 'probe' | 'pair', Finding> = {
    partition: { count: 0, examples: [] },
    candidates: { count: 0, examples: [] },
    probe: { count: 0, examples: [] },
    pair: { count: 0, examples: [] },
  };
  /** Tokens of one axis that resolve to the same fixed move in one state (e.g. a stop at 180° and the half turn). */
  coincidentTokens = 0;
  /** Tokens that resolve to an angle beyond ±180° (the long way round to a stop). */
  readonly longWay: Finding = { count: 0, examples: [] };

  constructor(
    variant: CurvyVariant,
    readonly rule: Rule = 'engine',
  ) {
    this.variant = variant;
    this.model = buildModel(VARIANTS[variant].model);
    this.pieces = this.model.pieces.length;
    checkEngineConstants();
    // The scratch state belongs to a copy of the model with its own orientation table, so nothing here
    // touches the table of the states the unmodified engine plays on.
    const scratchModel: CurvyModel = { ...this.model, table: new OrientationTable() };
    this.scratch = new CurvyState(scratchModel);
    this.model.shapes.forEach((shape, k) => {
      this.piecesOfShape.push(this.model.pieces.filter((p) => p.shape === k).map((p) => p.id));
      this.findSymmetry(k, shape.constraints, shape.stickerFaces);
    });
    for (const p of this.model.pieces) if (p.kind === 'edge') this.edgePiece.set(p.slot as EdgeName, p.id);
  }

  // -- symmetry of the prototypes ------------------------------------------------------------------------

  /** The cube rotations that map a prototype's region onto itself, found from its constraints and checked on its samples. */
  private findSymmetry(k: number, cons: readonly Constraint[], faces: readonly CubeFace[]): void {
    const same = (u: Vec3, v: Vec3) => Math.abs(u[0] - v[0]) < 1e-9 && Math.abs(u[1] - v[1]) < 1e-9 && Math.abs(u[2] - v[2]) < 1e-9;
    const image = (g: Mat3, c: Constraint): Constraint =>
      c.kind === 'cone' ? { kind: 'cone', axis: mat3Vec(g, c.axis), inside: c.inside } : c.kind === 'tip' ? { kind: 'tip', face: mat3Vec(g, c.face) } : c;
    const has = (c: Constraint) =>
      cons.some((d) => {
        if (d.kind !== c.kind) return false;
        if (c.kind === 'cone' && d.kind === 'cone') return c.inside === d.inside && same(c.axis, d.axis);
        if (c.kind === 'tip' && d.kind === 'tip') return same(c.face, d.face);
        return true;
      });
    const syms: X.Exact[] = [];
    const perms: number[][] = [];
    const samples = this.model.shapes[k].samples;
    for (const g of CUBE_ROTATIONS) {
      if (!cons.every((c) => has(image(g, c)))) continue;
      // check on the samples: every sample point maps onto the piece's closed region
      for (let i = 0; i < samples.count; i++) {
        const p = mat3Vec(g, [samples.pts[3 * i], samples.pts[3 * i + 1], samples.pts[3 * i + 2]]);
        if (pieceValue(cons, p[0], p[1], p[2]) > 1e-9) throw new Error(`shape ${k}: symmetry fails on a sample`);
      }
      const perm = faces.map((f) => {
        const n = mat3Vec(g, FACE_NORMAL[f]);
        const j = faces.findIndex((h) => same(FACE_NORMAL[h], n));
        if (j < 0) throw new Error(`shape ${k}: a symmetry does not map its stickers onto its stickers`);
        return j;
      });
      syms.push(X.fromInteger(g));
      perms.push(perm);
    }
    if (!syms.length || !X.isIdentity(syms[0])) throw new Error(`shape ${k}: the identity must come first`);
    this.sym.push(syms);
    this.symPerm.push(perms);
    this.symInv.push(syms.map((s) => syms.findIndex((t) => X.isIdentity(X.mul(s, t, () => 'symmetry')))));
  }

  // -- tables --------------------------------------------------------------------------------------------

  /** The id of an actual transform of a piece kind, created (with its placement) if new. */
  xform(shape: number, w: X.Exact): number {
    const k = `${shape}:${X.key(w)}`;
    const hit = this.xfIndex.get(k);
    if (hit !== undefined) return hit;
    const [pl, rep] = this.placementOf(shape, w, true);
    const id = this.xfMat.length;
    this.xfShape.push(shape);
    this.xfMat.push(w);
    this.xfPl.push(pl);
    this.xfRep.push(rep);
    this.xfPiece.push(this.pieceOf(shape, w));
    this.xfIndex.set(k, id);
    this.cat = growInt8(this.cat, (id + 1) * NAX);
    const reps = this.plReps[pl];
    if (reps[rep] < 0) reps[rep] = id;
    return id;
  }

  /** An xform id if it exists, else -1 (used once the search is over, so nothing new is created). */
  findXform(shape: number, w: X.Exact): number {
    return this.xfIndex.get(`${shape}:${X.key(w)}`) ?? -1;
  }

  /** Placement of (kind, transform) and the symmetry index r with transform = canonical · sym[r]. */
  placementOf(shape: number, w: X.Exact, create: boolean): [number, number] {
    const syms = this.sym[shape];
    let best = w;
    let bestQ = 0;
    for (let q = 1; q < syms.length; q++) {
      const c = X.mul(w, syms[q], () => 'canonical form');
      if (X.compare(c, best) < 0) {
        best = c;
        bestQ = q;
      }
    }
    // w · sym[bestQ] = canonical, so w = canonical · sym[bestQ]^-1
    const rep = this.symInv[shape][bestQ];
    const k = `${shape}:${X.key(best)}`;
    let pl = this.plIndex.get(k);
    if (pl === undefined) {
      if (!create) return [-1, rep];
      pl = this.plMat.length;
      this.plShape.push(shape);
      this.plMat.push(best);
      this.plReps.push(new Int32Array(syms.length).fill(-1));
      this.plIndex.set(k, pl);
    }
    return [pl, rep];
  }

  get xformCount(): number {
    return this.xfMat.length;
  }

  get placementCount(): number {
    return this.plMat.length;
  }

  /** Every symmetric representative of an xform's placement, as xform ids (created if needed). */
  repsOf(t: number): Int32Array {
    const pl = this.xfPl[t];
    const reps = this.plReps[pl];
    for (let r = 0; r < reps.length; r++) {
      if (reps[r] < 0) this.xform(this.plShape[pl], X.mul(this.plMat[pl], this.sym[this.plShape[pl]][r], () => 'representative'));
    }
    return reps;
  }

  /** Which piece evaluates facts of an xform: edges by slot (the anchoring rule names the slot), else any of the kind. */
  private pieceOf(shape: number, w: X.Exact): number {
    const ids = this.piecesOfShape[shape];
    if (this.model.pieces[ids[0]].kind !== 'edge') return ids[0];
    const slot = edgeOfAxis(mat3Vec(X.toFloat(w), EDGE_AXIS.UF));
    const id = slot ? this.edgePiece.get(slot) : undefined;
    if (id === undefined) throw new Error('an edge piece left its slot');
    return id;
  }

  private otherPiece(t: number, avoid: number): number {
    const i = this.xfPiece[t];
    if (i !== avoid) return i;
    const alt = this.piecesOfShape[this.xfShape[t]].find((j) => j !== avoid);
    if (alt === undefined) throw new Error('no second piece of this kind');
    return alt;
  }

  /** The exact turn id of a rotation about an axis given by its cosine and sine (created if new). */
  turnOf(axis: number, c: number, s: number): number {
    const m = X.snap(rotation(EDGE_AXIS[EDGES[axis]], c, s), () => `turn ${EDGES[axis]} (${c}, ${s})`);
    const k = `${axis}:${X.key(m)}`;
    const hit = this.turnIndex.get(k);
    if (hit !== undefined) return hit;
    const id = this.turnMat.length;
    if (id >= MAX_TURNS) throw new Error('too many distinct turns');
    this.turnAxis.push(axis);
    this.turnMat.push(m);
    this.turnC.push(c);
    this.turnS.push(s);
    this.turnInv.push(-1);
    this.turnIndex.set(k, id);
    return id;
  }

  /** Look up a turn without creating it (-1 if never seen). */
  findTurn(axis: number, c: number, s: number): number {
    const m = X.snap(rotation(EDGE_AXIS[EDGES[axis]], c, s), () => 'turn');
    return this.turnIndex.get(`${axis}:${X.key(m)}`) ?? -1;
  }

  inverseTurn(turn: number): number {
    let inv = this.turnInv[turn];
    if (inv < 0) {
      inv = this.turnOf(this.turnAxis[turn], this.turnC[turn], -this.turnS[turn]);
      this.turnInv[turn] = inv;
      this.turnInv[inv] = turn;
    }
    return inv;
  }

  get turnCount(): number {
    return this.turnMat.length;
  }

  /** Canonical angle of a turn in (-π, π]. */
  turnAngle(turn: number): number {
    return Math.atan2(this.turnS[turn], this.turnC[turn]);
  }

  // -- states --------------------------------------------------------------------------------------------

  /** The solved state: every piece at home. */
  home(): Int32Array {
    const s = new Int32Array(this.pieces);
    for (let i = 0; i < this.pieces; i++) s[i] = this.xform(this.model.pieces[i].shape, X.fromInteger(this.model.pieces[i].home));
    return s;
  }

  /** An engine state as xform ids (its matrices snapped exactly). */
  fromEngine(st: CurvyState, create = true): Int32Array {
    const s = new Int32Array(this.pieces);
    for (let i = 0; i < this.pieces; i++) {
      const w = X.snap(st.matrix(i), () => `piece ${i}`);
      const shape = this.model.pieces[i].shape;
      s[i] = create ? this.xform(shape, w) : this.findXform(shape, w);
    }
    return s;
  }

  /** Shape key: the sorted placement ids of a state. */
  key(s: Int32Array, out: Int32Array): void {
    for (let i = 0; i < this.pieces; i++) out[i] = this.xfPl[s[i]];
    out.sort();
  }

  /** Apply a fixed move to a state whose moving pieces are known. */
  apply(s: Int32Array, moving: readonly number[], turn: number): Int32Array {
    const next = s.slice();
    for (const i of moving) next[i] = this.applyXf(s[i], turn);
    return next;
  }

  /** Apply a fixed move, working out its moving pieces from the partition. */
  applyMove(s: Int32Array, turn: number): Int32Array {
    this.partition(s, this.turnAxis[turn], this.partB);
    return this.apply(s, this.partB.moving, turn);
  }

  applyXf(t: number, turn: number): number {
    const k = t * MAX_TURNS + turn;
    let out = this.applied.get(k);
    if (out === undefined) {
      out = this.xform(this.xfShape[t], X.mul(this.turnMat[turn], this.xfMat[t], () => `turn ${turn} on xform ${t}`));
      this.applied.set(k, out);
    }
    return out;
  }

  // -- the engine, on a scratch state --------------------------------------------------------------------

  /** Put piece i of the scratch state at an xform, through the engine's own orientation · home. */
  private place(i: number, t: number): void {
    const k = t * 128 + i;
    let o = this.orientCache.get(k);
    if (o === undefined) {
      o = this.scratch.model.table.intern(mat3Mul(X.toFloat(this.xfMat[t]), mat3Transpose(this.model.pieces[i].home)));
      this.orientCache.set(k, o);
    }
    if (this.scratch.orient[i] !== o) {
      this.scratch.orient[i] = o;
      (this.scratch as unknown as { mats: (Mat3 | null)[] }).mats[i] = null;
    }
  }

  private coneRange(i: number, a: Vec3, extra: Mat3 | null, bail: boolean): [number, number, number] {
    this.stats.engineCalls++;
    return (this.scratch as unknown as { coneRange: (...args: unknown[]) => [number, number, number] }).coneRange(i, a, extra, EXACT_TOL, bail);
  }

  /** Partition category of one piece (state.ts:151-169, applied to that piece only). */
  private evalCat(t: number, axis: number): number {
    const i = this.xfPiece[t];
    this.place(i, t);
    const edge = EDGES[axis];
    const [lo, hi, inside] = this.coneRange(i, EDGE_AXIS[edge], null, false);
    if (hi <= EXACT_TOL) return MOVING;
    if (lo >= -EXACT_TOL) return 0;
    const piece = this.model.pieces[i];
    const anchored = piece.kind === 'edge' && piece.slot !== edge;
    const rides = !anchored && inside > this.model.shapes[piece.shape].samples.count / 2;
    if (rides) return MOVING | STRADDLE | (hi > OVERLAP_TOL ? DEEP : 0);
    return STRADDLE | (-lo > OVERLAP_TOL ? DEEP : 0);
  }

  catOf(t: number, axis: number): number {
    const k = t * NAX + axis;
    const v = this.cat[k];
    if (v >= 0) return v;
    const reps = this.repsOf(t);
    let mine = -1;
    const vals: number[] = [];
    for (const u of reps) {
      const val = this.cat[u * NAX + axis] >= 0 ? this.cat[u * NAX + axis] : this.evalCat(u, axis);
      this.cat[u * NAX + axis] = val;
      vals.push(val);
      if (u === t) mine = val;
    }
    if (vals.some((x) => x !== vals[0])) this.note('partition', { placement: this.xfPl[t], axis: EDGES[axis], categories: vals });
    return mine;
  }

  /** Stop candidates of one moving piece (state.ts:314-333 for that piece). */
  private evalCands(t: number, axis: number): PieceCand[] {
    const i = this.xfPiece[t];
    this.place(i, t);
    const m = this.scratch.matrix(i);
    const a = EDGE_AXIS[EDGES[axis]];
    const out: PieceCand[] = [];
    for (const local of this.model.shapes[this.xfShape[t]].coneAxes) {
      const d = mat3Vec(m, local);
      const da = dot(d, a);
      if (Math.abs(Math.abs(da) - 1) < 1e-9) continue;
      for (let e = 0; e < NAX; e++) {
        if (e === axis) continue;
        const ce = EDGE_AXIS[EDGES[e]];
        if (Math.abs(dot(ce, a) - da) > 1e-9) continue;
        const tt = aligningTurn(a, d, ce);
        if (!tt) continue;
        out.push({ raw: tt.angle, c: tt.c, s: tt.s, turn: this.turnOf(axis, tt.c, tt.s), e });
      }
    }
    return out;
  }

  candsOf(t: number, axis: number): PieceCand[] {
    const k = t * NAX + axis;
    const hit = this.cands[k];
    if (hit) return hit;
    const reps = this.repsOf(t);
    let mine: PieceCand[] = [];
    const sigs: string[] = [];
    for (const u of reps) {
      const val = this.cands[u * NAX + axis] ?? this.evalCands(u, axis);
      this.cands[u * NAX + axis] = val;
      sigs.push(val.map((c) => `${c.turn}/${c.e}`).sort().join(' '));
      if (u === t) mine = val;
    }
    if (sigs.some((x) => x !== sigs[0])) this.note('candidates', { placement: this.xfPl[t], axis: EDGES[axis], candidates: sigs });
    return mine;
  }

  /** `straddles` on every symmetric representative of the piece's placement (the engine on each twist). */
  probeVariants(t: number, axis: number, turn: number, e: number, probe: number, rot: Mat3): boolean[] {
    return this.repsOf(t).map((u) => this.straddles(u, axis, turn, e, probe, rot));
  }

  /** Does one piece cross a cone after a rotation (one term of `movingClearOf`, state.ts:295-298)? */
  straddles(t: number, axis: number, turn: number, e: number, probe: number, rot: Mat3): boolean {
    const k = `${t},${axis},${turn},${e},${probe}`;
    const hit = this.probes.get(k);
    if (hit !== undefined) return hit;
    const reps = this.repsOf(t);
    const c = EDGE_AXIS[EDGES[e]];
    let mine = false;
    const vals: boolean[] = [];
    for (const u of reps) {
      const ku = `${u},${axis},${turn},${e},${probe}`;
      let val = this.probes.get(ku);
      if (val === undefined) {
        const i = this.xfPiece[u];
        this.place(i, u);
        const [lo, hi] = this.coneRange(i, c, rot, true);
        val = lo < -EXACT_TOL && hi > EXACT_TOL;
        this.probes.set(ku, val);
      }
      vals.push(val);
      if (u === t) mine = val;
    }
    if (vals.some((x) => x !== vals[0])) {
      this.note('probe', { placement: this.xfPl[t], axis: EDGES[axis], turn: this.turnAngle(turn), cone: EDGES[e], probe, values: vals });
    }
    return mine;
  }

  /** Does a straddler collide with one other piece somewhere along the turn (the engine's sweep on those two)? */
  private evalPair(role: number, ts: number, tj: number, axis: number, angle: number): boolean {
    const is = this.xfPiece[ts];
    const ij = this.otherPiece(tj, is);
    this.place(is, ts);
    this.place(ij, tj);
    const part: Part =
      role === 0
        ? { moving: [ij], stationary: [], deepMoving: [], deepStationary: [is], straddlers: 1 }
        : { moving: [], stationary: [ij], deepMoving: [is], deepStationary: [], straddlers: 1 };
    this.stats.engineCalls++;
    const hits = (this.scratch as unknown as { sweep: (a: Vec3, angle: number, p: Part) => number[] }).sweep(EDGE_AXIS[EDGES[axis]], angle, part);
    return hits.length > 0;
  }

  collides(role: number, ts: number, tj: number, axis: number, angle: number): boolean {
    if (this.neverMeet(role, ts, tj, axis)) {
      this.stats.pairsSkipped++;
      return false;
    }
    const ak = Math.round(angle * 1e9);
    const k = `${role},${ts},${tj},${axis},${ak}`;
    const hit = this.pairs.get(k);
    if (hit !== undefined) return hit;
    const rs = this.repsOf(ts);
    const rj = this.repsOf(tj);
    let mine = false;
    const vals: boolean[] = [];
    for (const us of rs) {
      for (const uj of rj) {
        const ku = `${role},${us},${uj},${axis},${ak}`;
        let val = this.pairs.get(ku);
        if (val === undefined) {
          val = this.evalPair(role, us, uj, axis, angle);
          this.pairs.set(ku, val);
        }
        vals.push(val);
        if (us === ts && uj === tj) mine = val;
      }
    }
    if (vals.some((x) => x !== vals[0])) {
      this.note('pair', { role, straddler: this.xfPl[ts], other: this.xfPl[tj], axis: EDGES[axis], angle: (angle * 180) / Math.PI, values: vals });
    }
    return mine;
  }

  /**
   * One pair's swept collision on these two representatives only: no memo and no comparison with the other
   * symmetric representatives (facts.gen.ts samples that comparison instead of making it for every pair).
   */
  collidesOnce(role: number, ts: number, tj: number, axis: number, angle: number): boolean {
    if (this.neverMeet(role, ts, tj, axis)) {
      this.stats.pairsSkipped++;
      return false;
    }
    return this.evalPair(role, ts, tj, axis, angle);
  }

  /**
   * True when the engine's bounding-sphere prefilter (state.ts:258, 278) rejects the pair at every angle:
   * one centre turns on a circle about the axis, the other stays put, so their distance is at least the
   * distance between the two circles' (radius, height) points. Conservative by 1e-6.
   */
  private neverMeet(role: number, ts: number, tj: number, axis: number): boolean {
    const sp = this.sphereOf(ts, axis, role);
    if (!sp) return true; // no points beyond the tolerance: the engine skips this straddler
    const shape = this.model.shapes[this.xfShape[tj]].samples;
    const jc = mat3Vec(X.toFloat(this.xfMat[tj]), shape.center);
    const a = EDGE_AXIS[EDGES[axis]];
    const zs = dot([sp[0], sp[1], sp[2]], a);
    const zj = dot(jc, a);
    const rs = Math.sqrt(Math.max(0, sp[0] * sp[0] + sp[1] * sp[1] + sp[2] * sp[2] - zs * zs));
    const rj = Math.sqrt(Math.max(0, dot(jc, jc) - zj * zj));
    return Math.hypot(zs - zj, rs - rj) > sp[3] + shape.radius + 1e-6;
  }

  /** Centre and radius of a straddler's points beyond the cut (pointsOf and sphere in state.ts:210-237). */
  private sphereOf(t: number, axis: number, role: number): Float64Array | null {
    const k = (t * NAX + axis) * 2 + role;
    const hit = this.spheres.get(k);
    if (hit !== undefined) return hit;
    const m = X.toFloat(this.xfMat[t]);
    const s = this.model.shapes[this.xfShape[t]].samples;
    const a = EDGE_AXIS[EDGES[axis]];
    const pts: number[] = [];
    for (let i = 0; i < s.count; i++) {
      const p = mat3Vec(m, [s.pts[3 * i], s.pts[3 * i + 1], s.pts[3 * i + 2]]);
      const v = coneSd(p[0], p[1], p[2], a[0], a[1], a[2]);
      if (role === 0 ? v < -OVERLAP_TOL : v > OVERLAP_TOL) pts.push(p[0], p[1], p[2]);
    }
    let out: Float64Array | null = null;
    if (pts.length) {
      const n = pts.length / 3;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let i = 0; i < n; i++) {
        cx += pts[3 * i];
        cy += pts[3 * i + 1];
        cz += pts[3 * i + 2];
      }
      cx /= n;
      cy /= n;
      cz /= n;
      let r = 0;
      for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(pts[3 * i] - cx, pts[3 * i + 1] - cy, pts[3 * i + 2] - cz));
      out = Float64Array.of(cx, cy, cz, r);
    }
    this.spheres.set(k, out);
    return out;
  }

  private note(kind: keyof CurvyTables['r2'], example: unknown): void {
    const f = this.r2[kind];
    f.count++;
    if (f.examples.length < 20) f.examples.push(example);
  }

  // -- composition, as resolveTurn and CurvyState.stops do it -------------------------------------------

  /** The partition of a state by an axis's cut (piece indices, in index order). */
  partition(s: Int32Array, axis: number, out: Part): void {
    out.moving.length = 0;
    out.stationary.length = 0;
    out.deepMoving.length = 0;
    out.deepStationary.length = 0;
    out.straddlers = 0;
    for (let i = 0; i < this.pieces; i++) {
      const c = this.catOf(s[i], axis);
      if (c & STRADDLE) out.straddlers++;
      if (c & MOVING) {
        out.moving.push(i);
        if (c & DEEP) out.deepMoving.push(i);
      } else {
        out.stationary.push(i);
        if (c & DEEP) out.deepStationary.push(i);
      }
    }
  }

  /**
   * The first candidate (nearest first) that unlocks another edge, for a set of moving pieces: what
   * `stops(edge, dir, 1)` would return before its sweep check. It depends on the moving pieces only.
   */
  private firstUnlock(axis: number, dir: 1 | -1, movingXf: Int32Array): Cand | null {
    const k = `${axis}${dir > 0 ? '+' : '-'}${movingXf.join(',')}`;
    const hit = this.firsts.get(k);
    if (hit !== undefined) {
      this.stats.firstHits++;
      return hit;
    }
    this.stats.firstMisses++;
    const a = EDGE_AXIS[EDGES[axis]];
    const cands: Cand[] = [];
    for (const t of movingXf) {
      for (const x of this.candsOf(t, axis)) {
        let ang = x.raw;
        if (dir > 0) ang = ang < -1e-9 ? ang : ang - TWO_PI;
        else ang = ang > 1e-9 ? ang : ang + TWO_PI;
        if (Math.abs(ang) >= TWO_PI - 1e-9) continue;
        const same = cands.find((y) => Math.abs(y.angle - ang) < 1e-9);
        if (same) {
          if (!same.edges.includes(x.e)) same.edges.push(x.e);
        } else cands.push({ angle: ang, c: x.c, s: x.s, turn: x.turn, edges: [x.e] });
      }
    }
    cands.sort((p, q) => Math.abs(p.angle) - Math.abs(q.angle));
    let found: Cand | null = null;
    for (const cand of cands) {
      const rot = rotation(a, cand.c, cand.s);
      const plus = rotation(a, Math.cos(cand.angle + STOP_PROBE), Math.sin(cand.angle + STOP_PROBE));
      const minus = rotation(a, Math.cos(cand.angle - STOP_PROBE), Math.sin(cand.angle - STOP_PROBE));
      const clear = (e: number, probe: number, r: Mat3) => {
        for (const t of movingXf) if (this.straddles(t, axis, cand.turn, e, probe, r)) return false;
        return true;
      };
      const unlocks = cand.edges.some((e) => {
        if (!clear(e, 0, rot)) return false;
        return !(clear(e, 1, plus) && clear(e, 2, minus));
      });
      if (unlocks) {
        found = cand;
        break;
      }
    }
    this.firsts.set(k, found);
    return found;
  }

  /** `checkPartition` (state.ts:184-188): free if nothing straddles deeply, else the swept test pair by pair. */
  sweepOk(s: Int32Array, part: Part, axis: number, angle: number): boolean {
    if (this.rule === 'no-collision') return true;
    if (!part.deepMoving.length && !part.deepStationary.length) return true;
    for (const st of part.deepStationary) {
      for (const j of part.moving) if (this.collides(0, s[st], s[j], axis, angle)) return false;
    }
    for (const mv of part.deepMoving) {
      for (const j of part.stationary) if (this.collides(1, s[mv], s[j], axis, angle)) return false;
    }
    return true;
  }

  private movingXf(s: Int32Array, part: Part): Int32Array {
    const out = new Int32Array(part.moving.length);
    for (let k = 0; k < out.length; k++) out[k] = s[part.moving[k]];
    return out.sort();
  }

  /** Resolve one token at a state whose partition for the axis is `part` (resolveTurn, notation.ts:86-108). */
  private resolveWith(s: Int32Array, part: Part, movingXf: Int32Array, axis: number, token: number): Resolution | null {
    if (this.rule === 'clean-cut' && part.straddlers > 0) return null;
    if (token === HALF) {
      for (const dir of [1, -1]) {
        const angle = -dir * Math.PI;
        if (this.sweepOk(s, part, axis, angle)) return { turn: this.turnOf(axis, -1, 0), angle, c: -1, s: 0, moving: part.moving };
      }
      return null;
    }
    const dir = token === PLUS ? 1 : -1;
    const cand = this.firstUnlock(axis, dir, movingXf);
    if (!cand) return null;
    if (!this.sweepOk(s, part, axis, cand.angle)) return null;
    return { turn: cand.turn, angle: cand.angle, c: cand.c, s: cand.s, moving: part.moving };
  }

  /** Resolve one token (axis, '+' / '-' / half) at a state. */
  resolve(s: Int32Array, axis: number, token: number): Resolution | null {
    const part = newPart();
    this.partition(s, axis, part);
    const r = this.resolveWith(s, part, this.movingXf(s, part), axis, token);
    return r && { ...r, moving: part.moving.slice() };
  }

  /** The engine's turnCheck(edge, angle) at a state. */
  turnCheck(s: Int32Array, axis: number, angle: number): boolean {
    const part = newPart();
    this.partition(s, axis, part);
    return this.sweepOk(s, part, axis, angle);
  }

  /** Every legal fixed move of a state, each once, in axis and token order. */
  expand(s: Int32Array): Successor[] {
    const out: Successor[] = [];
    const part = this.part;
    for (let axis = 0; axis < NAX; axis++) {
      this.partition(s, axis, part);
      const mx = this.movingXf(s, part);
      let first = -1;
      let second = -1;
      for (let token = 0; token < 3; token++) {
        const r = this.resolveWith(s, part, mx, axis, token);
        if (!r) continue;
        if (Math.abs(r.angle) > Math.PI + 1e-9) {
          this.longWay.count++;
          if (this.longWay.examples.length < 20) this.longWay.examples.push({ axis: EDGES[axis], token: TOKENS[token], angle: (r.angle * 180) / Math.PI });
        }
        if (r.turn === first || r.turn === second) {
          this.coincidentTokens++;
          continue;
        }
        if (first < 0) first = r.turn;
        else second = r.turn;
        out.push({ move: r.turn, angle: r.angle, token, next: this.apply(s, part.moving, r.turn) });
      }
    }
    return out;
  }

  /**
   * Review item R1. At the state a fixed move led to, is the exact reverse reached by a token, or only
   * legal as the exact reverse turn (the app's undo), or blocked (a violation of reversibility)?
   */
  reverse(next: Int32Array, succ: Successor): 'token' | 'undo' | 'blocked' {
    const inv = this.inverseTurn(succ.move);
    const axis = this.turnAxis[succ.move];
    const part = this.partB;
    this.partition(next, axis, part);
    const mx = this.movingXf(next, part);
    for (let token = 0; token < 3; token++) {
      const r = this.resolveWith(next, part, mx, axis, token);
      if (r && r.turn === inv) return 'token';
    }
    return this.sweepOk(next, part, axis, -succ.angle) ? 'undo' : 'blocked';
  }

  /**
   * Diagnostics: every token's resolution at a state, turns[axis * 3 + token] (token 0 '+', 1 '-', 2 half)
   * the exact turn id or -1 if blocked, and the moving pieces of each axis.
   */
  resolveAll(s: Int32Array, turns: Int16Array, moving: number[][]): void {
    const part = newPart();
    for (let axis = 0; axis < NAX; axis++) {
      this.partition(s, axis, part);
      const mx = this.movingXf(s, part);
      moving[axis] = part.moving.slice();
      for (let token = 0; token < 3; token++) {
        const r = this.resolveWith(s, part, mx, axis, token);
        turns[axis * 3 + token] = r ? r.turn : -1;
      }
    }
  }

  /** Diagnostics: the engine's coneRange [lo, hi, inside] of an xform about an axis's cut cone. */
  rangeOf(t: number, axis: number): [number, number, number] {
    const i = this.xfPiece[t];
    this.place(i, t);
    return this.coneRange(i, EDGE_AXIS[EDGES[axis]], null, false);
  }

  memoSizes(): Record<string, number> {
    return {
      xforms: this.xfMat.length,
      placements: this.plMat.length,
      turns: this.turnMat.length,
      probes: this.probes.size,
      pairs: this.pairs.size,
      firsts: this.firsts.size,
      engine_calls: this.stats.engineCalls,
      pairs_skipped: this.stats.pairsSkipped,
    };
  }

  // -- export helpers ------------------------------------------------------------------------------------

  /** Prototype sticker frames (centre on the face, outward normal, in-plane direction from the face centre). */
  stickerFrames(shape: number): { centre: Vec3; normal: Vec3; tangent: Vec3 }[] {
    const sh = this.model.shapes[shape];
    const faces = sh.stickerFaces;
    const frames: ({ centre: Vec3; normal: Vec3; tangent: Vec3 } | null)[] = faces.map(() => null);
    const s = sh.samples;
    for (let j = 0; j < faces.length; j++) {
      if (frames[j]) continue;
      const n = FACE_NORMAL[faces[j]];
      let cx = 0;
      let cy = 0;
      let cz = 0;
      let count = 0;
      for (let i = 0; i < s.count; i++) {
        const p: Vec3 = [s.pts[3 * i], s.pts[3 * i + 1], s.pts[3 * i + 2]];
        if (Math.abs(dot(p, n) - 1) > 1e-6) continue;
        cx += p[0];
        cy += p[1];
        cz += p[2];
        count++;
      }
      if (!count) throw new Error(`shape ${shape}: no samples on its ${faces[j]} sticker`);
      const c: Vec3 = [cx / count, cy / count, cz / count];
      const onFace: Vec3 = sub(c, [n[0] * (dot(c, n) - 1), n[1] * (dot(c, n) - 1), n[2] * (dot(c, n) - 1)]);
      const frame = { centre: onFace, normal: n, tangent: normalize(sub(onFace, n)) };
      // the stickers this one is carried to by the kind's symmetry get the carried frame
      this.sym[shape].forEach((g, q) => {
        const to = this.symPerm[shape][q][j];
        if (frames[to]) return;
        const gm = X.toFloat(g);
        frames[to] = { centre: mat3Vec(gm, frame.centre), normal: mat3Vec(gm, frame.normal), tangent: mat3Vec(gm, frame.tangent) };
      });
    }
    return frames as { centre: Vec3; normal: Vec3; tangent: Vec3 }[];
  }

  engineConstants(): Record<string, number> {
    return {
      EXACT_TOL,
      OVERLAP_TOL,
      SWEEP_STEP_DEG,
      SAMPLE_SPACING,
      CUT_TILT_DEG,
      APEX,
      STOP_PROBE,
      samples: this.model.shapes.reduce((n, s) => n + s.samples.count, 0),
    };
  }
}

/** STOP_PROBE is private to state.ts; make sure this copy of it still matches the source. */
function checkEngineConstants(): void {
  const src = readFileSync(join(__dirname, '../../../src/curvy/state.ts'), 'utf8');
  const m = /const STOP_PROBE = ([0-9.e-]+);/.exec(src);
  if (!m || Number(m[1]) !== STOP_PROBE) throw new Error('STOP_PROBE in src/curvy/state.ts changed; update tools/export/partial/curvy.ts');
  const step = /SWEEP_STEP_DEG \* Math\.PI\) \/ 180/.test(src);
  if (!step) throw new Error('the sweep step formula in state.ts changed; check tools/export/partial/curvy.ts');
}

// -- the unmodified engine ---------------------------------------------------------------------------------

export const ALL_TOKENS: readonly Notated[] = EDGES.flatMap((edge): Notated[] => [
  { edge, kind: 'stop', dir: 1 },
  { edge, kind: 'stop', dir: -1 },
  { edge, kind: 'half', dir: 1 },
]);

export function tokenName(n: Notated): string {
  return n.kind === 'half' ? n.edge : `${n.edge}${n.dir > 0 ? '+' : '-'}`;
}

/** Index of a token in ALL_TOKENS: axis * 3 + (0 '+', 1 '-', 2 half). */
export function tokenIndex(n: Notated): number {
  return EDGES.indexOf(n.edge) * 3 + (n.kind === 'half' ? HALF : n.dir > 0 ? PLUS : MINUS);
}

/**
 * A random walk played on the unmodified engine: each step proposes one of the 36 tokens uniformly and
 * makes it if `resolveTurn` allows it. Returns the turns made and the final state.
 */
export function engineWalk(model: CurvyModel, seed: number, moves: number, maxProposals = 50 * moves): { turns: AppliedTurn[]; tokens: string[]; state: CurvyState } {
  const rng = mulberry32(seed);
  const st = CurvyState.solved(model);
  const turns: AppliedTurn[] = [];
  const tokens: string[] = [];
  for (let k = 0; k < maxProposals && turns.length < moves; k++) {
    const n = ALL_TOKENS[Math.floor(rng() * ALL_TOKENS.length)];
    const r = resolveTurn(st, n);
    if (!r.ok) continue;
    st.apply(r.turn, false);
    turns.push(r.turn);
    tokens.push(tokenName(n));
  }
  return { turns, tokens, state: st };
}

export { rows3, COLORS, FACES };
