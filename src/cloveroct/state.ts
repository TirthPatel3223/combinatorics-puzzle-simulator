/**
 * Mechanics of the VeryPuzzle Clover Octahedron Fragmentation.
 *
 * Turning a disc rotates everything inside its cone about the disc's axis. It is possible only if no piece
 * crosses the cone.
 *
 * No turn but a full one gives the octahedron back: the axis is square to neither face nor edge, so every
 * turn changes the shape. After a half turn (180°) the two discs ahead and behind on the same equator can
 * turn, and the two beside it are blocked. After 94.5° or 132.7° one side neighbour can turn, which only
 * the extra cuts make possible. More such angles appear once the puzzle is jumbled. They are the stops.
 *
 * Orientations are interned in an `OrientationTable`, so long jumbled sessions never drift.
 */

import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { ALIGN_TOL, APEX, BODY_TOL, CONE_ANGLE, STRADDLE_TOL } from './config';
import { AXES, AXIS_COUNT, FACE_NORMAL, NEIGHBOURS, bodyValue } from './geometry';
import { PIECES, PIECE_COUNT, SHAPES, SHAPE_CUTS, type PiecePlacement, faceOfNormal } from './pieces';
import { SHAPE_SAMPLES, type ShapeSamples } from './samples';

export type TurnDir = 1 | -1;

export interface Turn {
  readonly axis: number;
  /** Signed rotation angle about the axis, in radians; positive is anticlockwise seen from outside. */
  readonly angle: number;
  readonly rotId: number;
}

export interface Stop {
  readonly turn: Turn;
  /** Unsigned angle in (0, 2Ï€), measured along the requested direction. */
  readonly angle: number;
}

const TAU = 2 * Math.PI;

function normPos(a: number): number {
  let x = a % TAU;
  if (x < 0) x += TAU;
  return x;
}

const COS = Math.cos(CONE_ANGLE);
const SIN = Math.sin(CONE_ANGLE);

/** Signed distances of a piece's samples to a cut cone: is any clearly inside, any clearly outside? */
function sides(s: ShapeSamples, m: Mat3, cut: number, tol = STRADDLE_TOL): { in: boolean; out: boolean } {
  // The cone's axis in the piece's own frame, which avoids rotating every sample.
  const a = AXES[cut];
  const ax = m[0] * a[0] + m[3] * a[1] + m[6] * a[2];
  const ay = m[1] * a[0] + m[4] * a[1] + m[7] * a[2];
  const az = m[2] * a[0] + m[5] * a[1] + m[8] * a[2];
  const at = (x: number, y: number, z: number) => {
    const along = x * ax + y * ay + z * az;
    return Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along)) * COS - (along - APEX) * SIN;
  };
  // The distance changes no faster than the point moves, so the middle often settles it.
  const mid = at(s.center[0], s.center[1], s.center[2]);
  if (mid - s.radius > tol) return { in: false, out: true };
  if (mid + s.radius < -tol) return { in: true, out: false };

  const pts = s.pts;
  let hasIn = false;
  let hasOut = false;
  for (let i = 0; i < pts.length; i += 3) {
    const d = at(pts[i], pts[i + 1], pts[i + 2]);
    if (d < -tol) hasIn = true;
    else if (d > tol) hasOut = true;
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
    if (bodyValue([x, y, z]) > 1 + BODY_TOL) return true;
  }
  return false;
}

export class CloverOctModel {
  readonly placements: readonly PiecePlacement[] = PIECES;
  readonly samples: readonly ShapeSamples[] = SHAPE_SAMPLES;
  readonly table = new OrientationTable();
  readonly solvedOrientIds: readonly number[];
  /** Per (shape, orientation id): the discs the piece is inside (bit set) and straddles (bit set). */
  private readonly cache = new Map<number, { inside: number; straddle: number; protrudes: boolean }>();

  constructor() {
    this.solvedOrientIds = PIECES.map((p) => this.table.intern(p.orientation));
  }

  /** Which of the 24 discs a piece of `shape` at orientation `id` is inside or crosses. */
  relation(shape: number, id: number): { inside: number; straddle: number; protrudes: boolean } {
    const key = id * SHAPES.length + shape;
    let hit = this.cache.get(key);
    if (hit) return hit;
    const s = this.samples[shape];
    const m = this.table.get(id);
    let inside = 0;
    let straddle = 0;
    for (let k = 0; k < AXIS_COUNT; k++) {
      const r = sides(s, m, k);
      if (r.in && r.out) straddle |= 1 << k;
      else if (r.in) inside |= 1 << k;
    }
    hit = { inside, straddle, protrudes: protrudesOf(s, m) };
    this.cache.set(key, hit);
    return hit;
  }
}

export class CloverOctState {
  readonly model: CloverOctModel;
  /** Rotation applied to each piece since solved. */
  private readonly deltaIds: Int32Array;
  /** Full orientation of each piece's canonical shape. */
  private readonly worldIds: Int32Array;
  private cachedBlocked = -1;

  private constructor(model: CloverOctModel, deltaIds: Int32Array, worldIds: Int32Array) {
    this.model = model;
    this.deltaIds = deltaIds;
    this.worldIds = worldIds;
  }

  static solved(model = new CloverOctModel()): CloverOctState {
    return new CloverOctState(model, new Int32Array(PIECE_COUNT), Int32Array.from(model.solvedOrientIds));
  }

  clone(): CloverOctState {
    const c = new CloverOctState(this.model, new Int32Array(this.deltaIds), new Int32Array(this.worldIds));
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

  /** Bit set of the discs that some piece straddles. */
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

  /** Pieces inside a disc's cone (what turning it moves). */
  members(axis: number): number[] {
    const bit = 1 << axis;
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).inside & bit) out.push(i);
    return out;
  }

  /**
   * The stops in (0, 2Ï€) when turning disc `axis` in direction `dir` (1 anticlockwise seen from outside,
   * -1 clockwise), nearest first: the angles where at least one neighbouring disc comes free of the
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
      for (const bound of SHAPE_CUTS[shape]) {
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

  /** Would the moving pieces, turned by `rotId`, leave some neighbouring disc's cone clear? */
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

  /** Every piece is inside the body and none crosses a cut sphere: the octahedron. */
  isOctahedron(): boolean {
    if (this.blockedMask() !== 0) return false;
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).protrudes) return false;
    return true;
  }

  /** Does the piece cross a disc's cut or stick out of the body (out of place for the shape)? */
  isOut(piece: number): boolean {
    const r = this.relation(piece);
    return r.protrudes || r.straddle !== 0;
  }

  outOfShapeCount(): number {
    let n = 0;
    for (let i = 0; i < PIECE_COUNT; i++) if (this.isOut(i)) n++;
    return n;
  }

  /** Octahedron shape with one colour on each face, whichever way round the puzzle is. */
  isSolved(): boolean {
    if (!this.isOctahedron()) return false;
    const shown = new Array<number>(FACE_NORMAL.length).fill(-1);
    for (let i = 0; i < PIECE_COUNT; i++) {
      const p = this.model.placements[i];
      const m = this.matrix(i);
      for (const [k, f] of SHAPES[p.shape].faces.entries()) {
        const at = faceOfNormal(mat3Vec(m, FACE_NORMAL[f]));
        if (shown[at] < 0) shown[at] = p.colors[k];
        else if (shown[at] !== p.colors[k]) return false;
      }
    }
    return true;
  }
}

export function invertTurn(model: CloverOctModel, t: Turn): Turn {
  return {
    axis: t.axis,
    angle: -t.angle,
    rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))),
  };
}

/** Half a turn, the one angle that is always a stop. */
export function halfTurn(model: CloverOctModel, axis: number, dir: TurnDir): Turn {
  return { axis, angle: dir * Math.PI, rotId: model.table.intern(rotation(AXES[axis], -1, 0)) };
}
