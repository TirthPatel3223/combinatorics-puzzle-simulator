/**
 * Mechanics of the AJ Clover Mastermorphix Plus.
 *
 * A turn rotates everything inside one disc's sphere about the disc's axis. It is possible only if no
 * piece straddles the sphere (the cuts are spheres, so a straddling piece cannot slide).
 *
 * A disc turns freely through any angle, but only at a few do its cuts line up with a neighbour's so
 * that the neighbour can turn again: 67.11°, 146.44° and their mirror images from solved, more once the
 * puzzle is jumbled. Those are the stops. None of them is a symmetry of the body, so every turn changes
 * the shape, and most leave some neighbours blocked.
 *
 * Orientations are interned in an `OrientationTable`, so long jumbled sessions never drift.
 */

import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { BODY_BALLS, bodyValue } from './body';
import { ALIGN_TOL, BODY_TOL, STRADDLE_TOL } from './config';
import { AXES, AXIS_COUNT, CUT_SPHERES, FACE_NORMAL, NEIGHBOURS } from './geometry';
import { FRAME, PIECES, PIECE_COUNT, SHAPES, SHAPE_CUTS, type PiecePlacement, faceOfNormal } from './pieces';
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
  /** Unsigned angle in (0, 2π), measured along the requested direction. */
  readonly angle: number;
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
  /** Per (shape, orientation id): the discs the piece is inside (bit set) and straddles (bit set). */
  private readonly cache = new Map<number, { inside: number; straddle: number; protrudes: boolean }>();

  constructor() {
    this.solvedOrientIds = PIECES.map((p) => this.table.intern(p.orientation));
  }

  /** Which of the 12 discs a piece of `shape` at orientation `id` is inside or crosses. */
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

  /** Pieces inside a disc's sphere (what turning it moves). */
  members(axis: number): number[] {
    const bit = 1 << axis;
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).inside & bit) out.push(i);
    return out;
  }

  /**
   * The stops in (0, 2π) when turning disc `axis` in direction `dir` (1 anticlockwise seen from outside,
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

  /** Would the moving pieces, turned by `rotId`, leave some neighbouring disc's sphere clear? */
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

  /** Every piece is inside the body and none crosses a cut sphere: the tetrahedron shape. */
  isTetraShape(): boolean {
    if (this.blockedMask() !== 0) return false;
    for (let i = 0; i < PIECE_COUNT; i++) if (this.relation(i).protrudes) return false;
    return true;
  }

  /** Pieces that cross a disc's cut or stick out of the body (out of place for the shape). */
  outOfShapeCount(): number {
    let n = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      const r = this.relation(i);
      if (r.protrudes || r.straddle) n++;
    }
    return n;
  }

  /** Tetrahedron shape with every sticker on the face its colour belongs to (the fixed corners show which). */
  isSolved(): boolean {
    if (!this.isTetraShape()) return false;
    for (let i = 0; i < PIECE_COUNT; i++) {
      if (i === FRAME) continue;
      const p = this.model.placements[i];
      const m = this.matrix(i);
      if (SHAPES[p.shape].faces.some((f, k) => faceOfNormal(mat3Vec(m, FACE_NORMAL[f])) !== p.colors[k])) return false;
    }
    return true;
  }
}

export function invertTurn(model: AjMorphixModel, t: Turn): Turn {
  return {
    axis: t.axis,
    angle: -t.angle,
    rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))),
  };
}
