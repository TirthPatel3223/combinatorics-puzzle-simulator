/**
 * Puzzle state and turn rules.
 *
 * A state is one orientation per piece: the rotation that carries the piece's shape to where it is.
 * An axis can turn when no piece crosses its sphere. Turning it moves the pieces inside the sphere,
 * and nothing can collide on the way, at any angle, because a ball stays put when it is rotated about
 * its own axis. The puzzle jumbles: from the solved cube each axis has 8 other places to stop, where
 * some of the turned pieces' cuts line up with a neighbouring axis's sphere.
 */

import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { CUT_RADIUS, STRADDLE_TOL } from './config';
import { AXES, AXIS_COUNT, CUBE_ROTATIONS, FACE_NORMAL, NEIGHBOURS, NEIGHBOUR_COS, findAxis, sphereCenter } from './geometry';
import { PIECES, SHAPES, faceOfNormal } from './pieces';
import { shapeSamples } from './samples';

const TWO_PI = 2 * Math.PI;
/** Angles and directions that agree this closely are the same. */
const SAME = 1e-7;

export interface Turn {
  readonly axis: number;
  /** Right-handed angle about the axis (negative is clockwise seen from outside). */
  readonly angle: number;
  readonly c: number;
  readonly s: number;
}

export interface Stop extends Turn {
  /** Neighbouring axes the turned pieces line up with at this stop. */
  readonly unlocks: readonly number[];
}

export const invertTurn = (t: Turn): Turn => ({ axis: t.axis, angle: -t.angle, c: t.c, s: -t.s });

/** +1 = clockwise seen from outside the axis, -1 = anticlockwise. */
export type TurnDir = 1 | -1;

export type Side = 'in' | 'out' | 'cross';

const CENTERS: readonly Vec3[] = AXES.map((_, i) => sphereCenter(i));

/** Which side of axis `ball`'s sphere is a piece of shape `shape`, turned by `m`? */
export function sideOf(shape: number, m: Mat3, ball: number): Side {
  const c = CENTERS[ball];
  // The sphere's centre in the shape's own frame: m^T c.
  const bx = m[0] * c[0] + m[3] * c[1] + m[6] * c[2];
  const by = m[1] * c[0] + m[4] * c[1] + m[7] * c[2];
  const bz = m[2] * c[0] + m[5] * c[1] + m[8] * c[2];

  // Exact when the sphere is one of the shape's own walls.
  const k = Math.hypot(bx, by, bz);
  const own = findAxis([bx / k, by / k, bz / k], SAME);
  if (own >= 0) {
    if (SHAPES[shape].inside.includes(own)) return 'in';
    if (SHAPES[shape].outside.includes(own)) return 'out';
  }

  const s = shapeSamples()[shape];
  const d = Math.hypot(s.center[0] - bx, s.center[1] - by, s.center[2] - bz);
  if (d + s.radius <= CUT_RADIUS) return 'in';
  if (d - s.radius >= CUT_RADIUS) return 'out';

  const lo = (CUT_RADIUS - STRADDLE_TOL) ** 2;
  const hi = (CUT_RADIUS + STRADDLE_TOL) ** 2;
  let under = false;
  let over = false;
  let min = Infinity;
  let max = 0;
  const p = s.pts;
  for (let i = 0; i < p.length; i += 3) {
    const dx = p[i] - bx;
    const dy = p[i + 1] - by;
    const dz = p[i + 2] - bz;
    const q = dx * dx + dy * dy + dz * dz;
    if (q < lo) under = true;
    if (q > hi) over = true;
    if (under && over) return 'cross';
    if (q < min) min = q;
    if (q > max) max = q;
  }
  if (under) return 'in';
  if (over) return 'out';
  // The whole piece lies within the tolerance shell: take the nearer side.
  return Math.sqrt(min) + Math.sqrt(max) < 2 * CUT_RADIUS ? 'in' : 'out';
}

interface Sides {
  /** Bit j: inside ball j. */
  readonly inMask: number;
  /** Bit j: crosses sphere j, so axis j cannot turn. */
  readonly crossMask: number;
}

/** Shared by all states of one session: interned orientations and what each piece pose touches. */
export class AndromedaModel {
  readonly table = new OrientationTable();
  private readonly sides = new Map<number, Sides>();

  constructor() {
    // The cube's rotations get ids 0..23 (identity is 0), so "pose < 24" means cube shaped.
    for (const r of CUBE_ROTATIONS) this.table.intern(r);
  }

  sidesOf(shape: number, pose: number): Sides {
    const key = pose * SHAPES.length + shape;
    let out = this.sides.get(key);
    if (!out) {
      let inMask = 0;
      let crossMask = 0;
      const m = this.table.get(pose);
      for (let j = 0; j < AXIS_COUNT; j++) {
        const side = sideOf(shape, m, j);
        if (side === 'in') inMask |= 1 << j;
        else if (side === 'cross') crossMask |= 1 << j;
      }
      out = { inMask, crossMask };
      this.sides.set(key, out);
    }
    return out;
  }
}

export class AndromedaState {
  private stopsCache = new Map<number, readonly Stop[]>();

  private constructor(
    readonly model: AndromedaModel,
    /** Orientation id per piece. */
    readonly pose: number[],
  ) {}

  static solved(model = new AndromedaModel()): AndromedaState {
    return new AndromedaState(
      model,
      PIECES.map((p) => model.table.intern(CUBE_ROTATIONS[p.home])),
    );
  }

  clone(): AndromedaState {
    return new AndromedaState(this.model, [...this.pose]);
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.pose[piece]);
  }

  private sides(piece: number): Sides {
    return this.model.sidesOf(PIECES[piece].shape, this.pose[piece]);
  }

  /** The pieces a turn of this axis carries. */
  members(axis: number): number[] {
    const out: number[] = [];
    const bit = 1 << axis;
    for (let i = 0; i < PIECES.length; i++) if (this.sides(i).inMask & bit) out.push(i);
    return out;
  }

  /** The pieces that cross this axis's sphere. */
  blockers(axis: number): number[] {
    const out: number[] = [];
    const bit = 1 << axis;
    for (let i = 0; i < PIECES.length; i++) if (this.sides(i).crossMask & bit) out.push(i);
    return out;
  }

  canTurn(axis: number): boolean {
    const bit = 1 << axis;
    for (let i = 0; i < PIECES.length; i++) if (this.sides(i).crossMask & bit) return false;
    return true;
  }

  freeAxes(): number[] {
    let blocked = 0;
    for (let i = 0; i < PIECES.length; i++) blocked |= this.sides(i).crossMask;
    const out: number[] = [];
    for (let j = 0; j < AXIS_COUNT; j++) if (!(blocked & (1 << j))) out.push(j);
    return out;
  }

  /**
   * The places an axis can be turned to in one direction, nearest first: the angles at which a wall
   * of a turning piece lands on a neighbouring axis's sphere and no turning piece crosses it.
   * Empty when the axis is blocked.
   */
  stops(axis: number, dir: TurnDir): readonly Stop[] {
    const key = axis * 2 + (dir > 0 ? 1 : 0);
    let out = this.stopsCache.get(key);
    if (!out) {
      out = this.findStops(axis, dir);
      this.stopsCache.set(key, out);
    }
    return out;
  }

  private findStops(axis: number, dir: TurnDir): Stop[] {
    if (!this.canTurn(axis)) return [];
    const a = AXES[axis];
    const moving = this.members(axis);

    interface Candidate {
      angle: number;
      c: number;
      s: number;
      targets: Set<number>;
    }
    const candidates: Candidate[] = [];
    for (const i of moving) {
      const m = this.matrix(i);
      const shape = SHAPES[PIECES[i].shape];
      for (const k of [...shape.inside, ...shape.outside]) {
        const d = mat3Vec(m, AXES[k]);
        if (Math.abs(dot(d, a) - NEIGHBOUR_COS) > SAME) continue;
        for (const e of NEIGHBOURS[axis]) {
          const t = aligningTurn(a, d, AXES[e]);
          if (!t) continue;
          let angle = t.angle;
          if (dir > 0 && angle > 0) angle -= TWO_PI;
          if (dir < 0 && angle < 0) angle += TWO_PI;
          if (Math.abs(angle) < SAME || Math.abs(angle) > TWO_PI - SAME) continue;
          const hit = candidates.find((x) => Math.abs(x.angle - angle) < SAME);
          if (hit) hit.targets.add(e);
          else candidates.push({ angle, c: t.c, s: t.s, targets: new Set([e]) });
        }
      }
    }
    candidates.sort((p, q) => Math.abs(p.angle) - Math.abs(q.angle));

    const out: Stop[] = [];
    for (const { angle, c, s, targets } of candidates) {
      const q = rotation(a, c, s);
      const turned = moving.map((i) => ({ shape: PIECES[i].shape, m: mat3Mul(q, this.matrix(i)) }));
      const unlocks = [...targets].filter((e) => turned.every((t) => sideOf(t.shape, t.m, e) !== 'cross'));
      if (unlocks.length) out.push({ axis, angle, c, s, unlocks: unlocks.sort((x, y) => x - y) });
    }
    return out;
  }

  /** Every turn available now: each free axis to each of its stops. */
  legalTurns(): Stop[] {
    // Clockwise reaches every place anticlockwise does.
    return this.freeAxes().flatMap((axis) => [...this.stops(axis, 1)]);
  }

  /** Turn an axis. Throws if it is blocked. Returns the pieces that moved. */
  apply(t: Turn, check = true): number[] {
    if (check && !this.canTurn(t.axis)) throw new Error(`axis ${t.axis} is blocked`);
    const moving = this.members(t.axis);
    const table = this.model.table;
    const q = table.intern(rotation(AXES[t.axis], t.c, t.s));
    for (const i of moving) this.pose[i] = table.mul(q, this.pose[i]);
    this.stopsCache.clear();
    return moving;
  }

  /** Every piece is in a cube-shaped place (its sticker flat on a face). */
  isCubeShape(): boolean {
    return this.pose.every((p) => p < CUBE_ROTATIONS.length);
  }

  /** A cube with one colour per face. Pieces that look alike may have swapped places. */
  isSolved(): boolean {
    if (!this.isCubeShape()) return false;
    for (let i = 0; i < PIECES.length; i++) {
      const m = this.matrix(i);
      const piece = PIECES[i];
      const shape = SHAPES[piece.shape];
      for (let k = 0; k < shape.faces.length; k++) {
        if (faceOfNormal(mat3Vec(m, FACE_NORMAL[shape.faces[k]])) !== piece.stickers[k].color) return false;
      }
    }
    return true;
  }
}
