/**
 * Mechanics of the AJ Clover Mastermorphix Plus.
 *
 * A turn rotates everything inside one cut sphere about that sphere's edge axis. It is possible
 * only if no piece straddles the sphere (the cuts are spheres, so a straddling piece cannot slide).
 * Besides the 180° half-turn, an edge stops wherever the turned pieces' cuts line up with a
 * neighbouring edge again (±70.53° and ±109.47°): these are the jumbling turns.
 *
 * Orientations are interned in an `OrientationTable`, so long jumbled sessions never drift.
 */

import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { BODY_BALLS, bodyValue } from './body';
import { ALIGN_TOL, BODY_TOL, STRADDLE_TOL } from './config';
import { AXES, CUT_COUNT, CUT_SPHERES, FACE_NORMAL, NEIGHBOURS, cutAxis, cutIndex } from './geometry';
import { PIECES, PIECE_COUNT, SHAPES, SHAPE_CUTS, type PiecePlacement, faceOfNormal } from './pieces';
import { SHAPE_SAMPLES, type ShapeSamples } from './samples';

export type TurnDir = 1 | -1;

export interface Turn {
  readonly cut: number;
  /** Signed rotation angle about the cut's axis, in radians. */
  readonly angle: number;
  readonly rotId: number;
}

export interface Stop {
  readonly turn: Turn;
  /** Unsigned angle in (0, 2π), measured along the requested direction. */
  readonly angle: number;
  /** True for the 180° half-turn, false for a jumble stop. */
  readonly isHalf: boolean;
}

const TAU = 2 * Math.PI;

function normPos(a: number): number {
  let x = a % TAU;
  if (x < 0) x += TAU;
  return x;
}

/** Signed distances of a piece's samples to a sphere: is any clearly inside, any clearly outside? */
function sides(s: ShapeSamples, m: Mat3, cut: number, tol = STRADDLE_TOL): { in: boolean; out: boolean } {
  const sp = CUT_SPHERES[cut];
  const cx = m[0] * s.center[0] + m[1] * s.center[1] + m[2] * s.center[2] - sp.center[0];
  const cy = m[3] * s.center[0] + m[4] * s.center[1] + m[5] * s.center[2] - sp.center[1];
  const cz = m[6] * s.center[0] + m[7] * s.center[1] + m[8] * s.center[2] - sp.center[2];
  const dc = Math.hypot(cx, cy, cz);
  if (dc - s.radius > sp.radius + tol) return { in: false, out: true };
  if (dc + s.radius < sp.radius - tol) return { in: true, out: false };

  // The sphere centre in the piece's own frame avoids rotating every sample.
  const lx = m[0] * sp.center[0] + m[3] * sp.center[1] + m[6] * sp.center[2];
  const ly = m[1] * sp.center[0] + m[4] * sp.center[1] + m[7] * sp.center[2];
  const lz = m[2] * sp.center[0] + m[5] * sp.center[1] + m[8] * sp.center[2];
  const lo = (sp.radius - tol) ** 2;
  const hi = (sp.radius + tol) ** 2;
  const pts = s.pts;
  let hasIn = false;
  let hasOut = false;
  for (let i = 0; i < pts.length; i += 3) {
    const dx = pts[i] - lx;
    const dy = pts[i + 1] - ly;
    const dz = pts[i + 2] - lz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < lo) hasIn = true;
    else if (d2 > hi) hasOut = true;
    if (hasIn && hasOut) break;
  }
  return { in: hasIn, out: hasOut };
}


/** Does any sample of the piece, turned by m, stick out of the body? */
function protrudesOf(s: ShapeSamples, m: Mat3): boolean {
  const pts = s.pts;
  for (let i = 0; i < pts.length; i += 3) {
    const x = m[0] * pts[i] + m[1] * pts[i + 1] + m[2] * pts[i + 2];
    const y = m[3] * pts[i] + m[4] * pts[i + 1] + m[5] * pts[i + 2];
    const z = m[6] * pts[i] + m[7] * pts[i + 1] + m[8] * pts[i + 2];
    if (bodyValue([x, y, z], BODY_BALLS) > BODY_TOL) return true;
  }
  return false;
}

export class AjMorphixModel {
  readonly placements: readonly PiecePlacement[] = PIECES;
  readonly samples: readonly ShapeSamples[] = SHAPE_SAMPLES;
  readonly table = new OrientationTable();
  readonly solvedOrientIds: readonly number[];
  /** Per (shape, orientation id): the cuts the piece is inside (bit set) and straddles (bit set). */
  private readonly cache = new Map<number, { inside: number; straddle: number; protrudes: boolean }>();

  constructor() {
    this.solvedOrientIds = PIECES.map((p) => this.table.intern(p.orientation));
  }

  /** Which of the 24 cut spheres a piece of `shape` at orientation `id` is inside or crosses. */
  relation(shape: number, id: number): { inside: number; straddle: number; protrudes: boolean } {
    const key = id * SHAPES.length + shape;
    let hit = this.cache.get(key);
    if (hit) return hit;
    const s = this.samples[shape];
    const m = this.table.get(id);
    let inside = 0;
    let straddle = 0;
    for (let k = 0; k < CUT_COUNT; k++) {
      const r = sides(s, m, k);
      if (r.in && r.out) straddle |= 1 << k;
      else if (r.in) inside |= 1 << k;
    }
    hit = { inside, straddle, protrudes: protrudesOf(s, m) };
    this.cache.set(key, hit);
    return hit;
  }
}

export class AjMorphixState {
  readonly model: AjMorphixModel;
  /** Rotation applied to each piece since solved. */
  private readonly deltaIds: Int32Array;
  /** Full orientation of each piece's canonical shape. */
  private readonly worldIds: Int32Array;
  private cachedBlocked = -1;

  private constructor(model: AjMorphixModel, deltaIds: Int32Array, worldIds: Int32Array) {
    this.model = model;
    this.deltaIds = deltaIds;
    this.worldIds = worldIds;
  }

  static solved(model = new AjMorphixModel()): AjMorphixState {
    return new AjMorphixState(model, new Int32Array(PIECE_COUNT), Int32Array.from(model.solvedOrientIds));
  }

  clone(): AjMorphixState {
    const c = new AjMorphixState(this.model, new Int32Array(this.deltaIds), new Int32Array(this.worldIds));
    c.cachedBlocked = this.cachedBlocked;
    return c;
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.worldIds[piece]);
  }

  deltaMatrix(piece: number): Mat3 {
    return this.model.table.get(this.deltaIds[piece]);
  }

  /** Where the piece's solved-state reference point is now. */
  center(piece: number): Vec3 {
    return mat3Vec(this.deltaMatrix(piece), this.model.placements[piece].center);
  }

  private relation(piece: number): { inside: number; straddle: number; protrudes: boolean } {
    return this.model.relation(this.model.placements[piece].shape, this.worldIds[piece]);
  }

  /** Bit set of the cuts that some piece straddles. */
  blockedMask(): number {
    if (this.cachedBlocked < 0) {
      let mask = 0;
      for (let i = 0; i < PIECE_COUNT; i++) mask |= this.relation(i).straddle;
      this.cachedBlocked = mask;
    }
    return this.cachedBlocked;
  }

  canTurn(cut: number): boolean {
    return (this.blockedMask() & (1 << cut)) === 0;
  }

  freeCuts(): number[] {
    const out: number[] = [];
    for (let k = 0; k < CUT_COUNT; k++) if (this.canTurn(k)) out.push(k);
    return out;
  }

  /** Pieces inside cut sphere `cut` (what a turn of that cut moves). */
  members(cut: number): number[] {
    const bit = 1 << cut;
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).inside & bit) out.push(i);
    return out;
  }

  /**
   * Legal stops in (0, 2π) when turning `cut` in direction `dir` (1 anticlockwise seen from outside
   * the edge, -1 clockwise): the 180° half-turn and every jumble stop, nearest first.
   */
  stops(cut: number, dir: TurnDir = 1): Stop[] {
    if (!this.canTurn(cut)) return [];
    const a = cutAxis(cut);
    const ax = AXES[a];
    const moving = this.members(cut);

    const cands: Array<{ angle: number; c: number; s: number; isHalf: boolean }> = [];
    const push = (signed: number, c: number, s: number, isHalf: boolean) => {
      const ang = normPos(dir * signed);
      if (ang < ALIGN_TOL || ang > TAU - ALIGN_TOL) return;
      if (cands.some((q) => Math.abs(q.angle - ang) < ALIGN_TOL)) return;
      cands.push({ angle: ang, c, s, isHalf });
    };
    push(Math.PI, -1, 0, true);

    for (const pid of moving) {
      const m = this.matrix(pid);
      for (const bound of SHAPE_CUTS[this.model.placements[pid].shape]) {
        const w = mat3Vec(m, bound.axis);
        const wd = dot(w, ax);
        for (const j of NEIGHBOURS[a]) {
          if (Math.abs(wd - dot(AXES[j], ax)) > 1e-3) continue;
          const res = aligningTurn(ax, w, AXES[j]);
          if (res) push(res.angle, res.c, res.s, false);
        }
      }
    }
    cands.sort((u, v) => u.angle - v.angle);

    const out: Stop[] = [];
    for (const cand of cands) {
      const rotId = this.model.table.intern(rotation(ax, cand.c, cand.s));
      // A jumble stop is real if the turned part lines up with some neighbouring cut.
      if (!cand.isHalf && !this.alignsAt(moving, a, rotId)) continue;
      out.push({ turn: { cut, angle: dir * cand.angle, rotId }, angle: cand.angle, isHalf: cand.isHalf });
    }
    return out;
  }

  private alignsAt(moving: readonly number[], a: number, rotId: number): boolean {
    let clear = 0;
    for (const j of NEIGHBOURS[a]) clear |= (1 << cutIndex(j, 0)) | (1 << cutIndex(j, 1));
    for (const i of moving) {
      const shape = this.model.placements[i].shape;
      clear &= ~this.model.relation(shape, this.model.table.mul(rotId, this.worldIds[i])).straddle;
      if (!clear) return false;
    }
    return true;
  }

  /** Apply a turn in place; with `check`, refuse a blocked one. */
  apply(turn: Turn, check = true): boolean {
    if (check && !this.canTurn(turn.cut)) return false;
    for (const i of this.members(turn.cut)) {
      this.deltaIds[i] = this.model.table.mul(turn.rotId, this.deltaIds[i]);
      this.worldIds[i] = this.model.table.mul(turn.rotId, this.worldIds[i]);
    }
    this.cachedBlocked = -1;
    return true;
  }

  /** Every piece is inside the body and none crosses a cut sphere: the tetrahedron shape. */
  isTetraShape(): boolean {
    if (this.blockedMask() !== 0) return false;
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).protrudes) return false;
    return true;
  }

  /** Stickered pieces that cross a cut sphere or stick out of the body (out of place for the shape). */
  outOfShapeCount(): number {
    const blocked = this.blockedMask();
    let n = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      if (SHAPES[this.model.placements[i].shape].faces.length === 0) continue;
      const r = this.relation(i);
      if (r.protrudes || r.straddle & blocked) n++;
    }
    return n;
  }

  /** Tetrahedron shape with one colour on every face. */
  isSolved(): boolean {
    if (!this.isTetraShape()) return false;
    const faceColor = [-1, -1, -1, -1];
    for (let i = 0; i < PIECE_COUNT; i++) {
      const p = this.model.placements[i];
      const shape = SHAPES[p.shape];
      if (shape.faces.length === 0) continue;
      const m = this.matrix(i);
      for (let k = 0; k < shape.faces.length; k++) {
        const f = faceOfNormal(mat3Vec(m, FACE_NORMAL[shape.faces[k]]));
        const col = p.colors[k];
        if (faceColor[f] === -1) faceColor[f] = col;
        else if (faceColor[f] !== col) return false;
      }
    }
    return true;
  }
}

export function invertTurn(model: AjMorphixModel, t: Turn): Turn {
  return {
    cut: t.cut,
    angle: -t.angle,
    rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))),
  };
}

/** The same turn carried by a cube rotation `g` (used to replay algorithms in other orientations). */
export function conjugateTurn(model: AjMorphixModel, t: Turn, g: Mat3, cutMap: readonly number[]): Turn {
  const rot = mat3Mul(g, mat3Mul(model.table.get(t.rotId), mat3Transpose(g)));
  return { cut: cutMap[t.cut], angle: t.angle, rotId: model.table.intern(rot) };
}
