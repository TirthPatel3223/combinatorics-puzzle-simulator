/**
 * Mechanics of the MF8 & Vergo Pentagram.
 *
 * Turning a corner rotates everything inside its cap about the corner's axis. It is possible only if no
 * piece crosses the cap's sphere.
 *
 * A turn of 120° puts every cut back where it was, so with those turns alone the puzzle keeps its shape
 * and nothing ever blocks. Turned 44.48° or 75.52° instead, a cap lines its cuts up with three of the six
 * caps two corners away: those can turn, the other six neighbours are blocked, and the puzzle
 * jumbles. More such angles appear once it is jumbled. They are the stops.
 *
 * Orientations are interned in an `OrientationTable`, so long jumbled sessions never drift.
 */

import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { ALIGN_TOL, BODY_TOL, CUT_DEPTH, STRADDLE_TOL } from './config';
import { AXES, AXIS_COUNT, FACE_NORMAL, NEIGHBOURS, bodyValue } from './geometry';
import { ALL_PIECES, PIECE_COUNT, SHAPES, type PiecePlacement, faceOfNormal } from './pieces';

export type TurnDir = 1 | -1;

export interface Turn {
  readonly axis: number;
  /** Signed rotation angle about the axis, in radians; positive is anticlockwise seen from outside. */
  readonly angle: number;
  readonly rotId: number;
}

export interface Stop {
  readonly turn: Turn;
  /** Unsigned angle in (0, 2π), measured along the requested direction. */
  readonly angle: number;
}

const TAU = 2 * Math.PI;

function normPos(a: number): number {
  let x = a % TAU;
  if (x < 0) x += TAU;
  return x;
}

interface Relation {
  /** Caps the piece is inside, and caps whose cut it crosses (bit sets). */
  readonly inside: number;
  readonly straddle: number;
  /** Does it stick out of the dodecahedron? */
  readonly protrudes: boolean;
}

/** Where a convex piece with these corners is once turned by m; exact, for its corners tell everything. */
function relationOf(corners: readonly Vec3[], m: Mat3): Relation {
  const at = corners.map((v) => mat3Vec(m, v));
  let inside = 0;
  let straddle = 0;
  AXES.forEach((axis, k) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of at) {
      const d = dot(axis, p) - CUT_DEPTH;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    if (lo < -STRADDLE_TOL && hi > STRADDLE_TOL) straddle |= 1 << k;
    else if (hi > STRADDLE_TOL) inside |= 1 << k;
  });
  return { inside, straddle, protrudes: at.some((p) => bodyValue(p) > 1 + BODY_TOL) };
}

export class PentagramModel {
  readonly placements: readonly PiecePlacement[] = ALL_PIECES;
  readonly table = new OrientationTable();
  readonly solvedOrientIds: readonly number[];
  /** Per (shape, orientation id): the caps the piece is inside (bit set) and straddles (bit set). */
  private readonly cache = new Map<number, Relation>();

  constructor() {
    this.solvedOrientIds = ALL_PIECES.map((p) => this.table.intern(p.orientation));
  }

  /** Which of the 20 caps a piece of `shape` at orientation `id` is inside or crosses. */
  relation(shape: number, id: number): Relation {
    const key = id * SHAPES.length + shape;
    let hit = this.cache.get(key);
    if (hit) return hit;
    hit = relationOf(SHAPES[shape].poly.vertices, this.table.get(id));
    this.cache.set(key, hit);
    return hit;
  }
}

export class PentagramState {
  readonly model: PentagramModel;
  /** Rotation applied to each piece since solved. */
  private readonly deltaIds: Int32Array;
  /** Full orientation of each piece's canonical shape. */
  private readonly worldIds: Int32Array;
  private cachedBlocked = -1;

  private constructor(model: PentagramModel, deltaIds: Int32Array, worldIds: Int32Array) {
    this.model = model;
    this.deltaIds = deltaIds;
    this.worldIds = worldIds;
  }

  static solved(model = new PentagramModel()): PentagramState {
    return new PentagramState(model, new Int32Array(ALL_PIECES.length), Int32Array.from(model.solvedOrientIds));
  }

  clone(): PentagramState {
    const c = new PentagramState(this.model, new Int32Array(this.deltaIds), new Int32Array(this.worldIds));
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

  private relation(piece: number): Relation {
    return this.model.relation(this.model.placements[piece].shape, this.worldIds[piece]);
  }

  /** Bit set of the caps that some piece straddles. */
  blockedMask(): number {
    if (this.cachedBlocked < 0) {
      let mask = 0;
      for (let i = 0; i < PIECE_COUNT; i++) mask |= this.relation(i).straddle;
      this.cachedBlocked = mask;
    }
    return this.cachedBlocked;
  }

  canTurn(axis: number): boolean {
    return (this.blockedMask() & (1 << axis)) === 0;
  }

  freeAxes(): number[] {
    const out: number[] = [];
    for (let k = 0; k < AXIS_COUNT; k++) if (this.canTurn(k)) out.push(k);
    return out;
  }

  /** Pieces inside a cap (what turning it moves), the hidden ones included. */
  members(axis: number): number[] {
    const bit = 1 << axis;
    const out: number[] = [];
    for (let i = 0; i < ALL_PIECES.length; i++) if (this.relation(i).inside & bit) out.push(i);
    return out;
  }

  /**
   * The stops in (0, 2π) when turning cap `axis` in direction `dir` (1 anticlockwise seen from outside,
   * -1 clockwise), nearest first: the angles where at least one neighbouring cap comes free of the
   * turned pieces.
   */
  stops(axis: number, dir: TurnDir = 1): Stop[] {
    if (!this.canTurn(axis)) return [];
    const ax = AXES[axis];
    const moving = this.members(axis);

    const cands: Array<{ angle: number; c: number; s: number }> = [];
    const seen = new Set<string>();
    for (const pid of moving) {
      const { shape } = this.model.placements[pid];
      const key = `${shape},${this.worldIds[pid]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const m = this.matrix(pid);
      for (const bound of SHAPES[shape].cuts) {
        const w = mat3Vec(m, bound);
        for (const j of NEIGHBOURS[axis]) {
          if (Math.abs(dot(w, ax) - dot(AXES[j], ax)) > 1e-6) continue;
          const res = aligningTurn(ax, w, AXES[j]);
          if (!res) continue;
          const angle = normPos(dir * res.angle);
          if (angle < ALIGN_TOL || angle > TAU - ALIGN_TOL) continue;
          if (!cands.some((q) => Math.abs(q.angle - angle) < ALIGN_TOL)) cands.push({ angle, c: res.c, s: res.s });
        }
      }
    }
    cands.sort((u, v) => u.angle - v.angle);

    const out: Stop[] = [];
    for (const cand of cands) {
      const rotId = this.model.table.intern(rotation(ax, cand.c, cand.s));
      if (!this.freesNeighbour(moving, axis, rotId)) continue;
      out.push({ turn: { axis, angle: dir * cand.angle, rotId }, angle: cand.angle });
    }
    return out;
  }

  /** Would the moving pieces, turned by `rotId`, leave some neighbouring cap's cut clear? */
  private freesNeighbour(moving: readonly number[], axis: number, rotId: number): boolean {
    let clear = 0;
    for (const j of NEIGHBOURS[axis]) clear |= 1 << j;
    for (const i of moving) {
      const shape = this.model.placements[i].shape;
      clear &= ~this.model.relation(shape, this.model.table.mul(rotId, this.worldIds[i])).straddle;
      if (!clear) return false;
    }
    return true;
  }

  /** Apply a turn in place; with `check`, refuse a blocked one. */
  apply(turn: Turn, check = true): boolean {
    if (check && !this.canTurn(turn.axis)) return false;
    for (const i of this.members(turn.axis)) {
      this.deltaIds[i] = this.model.table.mul(turn.rotId, this.deltaIds[i]);
      this.worldIds[i] = this.model.table.mul(turn.rotId, this.worldIds[i]);
    }
    this.cachedBlocked = -1;
    return true;
  }

  /** Every piece is inside the body and none crosses a cut sphere: the dodecahedron. */
  isDodecahedron(): boolean {
    if (this.blockedMask() !== 0) return false;
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).protrudes) return false;
    return true;
  }

  /** Does the piece cross a cap's cut or stick out of the body (out of place for the shape)? */
  isOut(piece: number): boolean {
    const r = this.relation(piece);
    return r.protrudes || r.straddle !== 0;
  }

  outOfShapeCount(): number {
    let n = 0;
    for (let i = 0; i < PIECE_COUNT; i++) if (this.isOut(i)) n++;
    return n;
  }

  /** Dodecahedron shape with one colour on each face, whichever way round the puzzle is. */
  isSolved(): boolean {
    if (!this.isDodecahedron()) return false;
    const shown = new Array<number>(FACE_NORMAL.length).fill(-1);
    for (let i = 0; i < PIECE_COUNT; i++) {
      const p = this.model.placements[i];
      const m = this.matrix(i);
      for (const [k, { face: f }] of SHAPES[p.shape].stickers.entries()) {
        const at = faceOfNormal(mat3Vec(m, FACE_NORMAL[f]));
        if (shown[at] < 0) shown[at] = p.colors[k];
        else if (shown[at] !== p.colors[k]) return false;
      }
    }
    return true;
  }
}

export function invertTurn(model: PentagramModel, t: Turn): Turn {
  return {
    axis: t.axis,
    angle: -t.angle,
    rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))),
  };
}

/** Turns that carry the cap a third of the way round: 1 anticlockwise seen from outside, -1 clockwise. */
export function thirdTurn(model: PentagramModel, axis: number, dir: TurnDir): Turn {
  const s = (dir * Math.sqrt(3)) / 2;
  return { axis, angle: (dir * TAU) / 3, rotId: model.table.intern(rotation(AXES[axis], -0.5, s)) };
}
