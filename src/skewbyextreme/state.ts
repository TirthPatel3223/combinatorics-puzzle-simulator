import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXIS, type CubeFace, FACE_NORMAL, THRESHOLD, TURNS, type TurnName, faceOf, regionMax, regionMin } from './geometry';
import type { ExtremeModel } from './pieces';

/** An exact turn: signed angle (right-handed about the turn's outward axis) and its cos/sin. */
export interface Turn {
  readonly turn: TurnName;
  readonly angle: number;
  readonly c: number;
  readonly s: number;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces that turn (when blocked: those mostly on the turning side). */
  readonly moving: readonly number[];
  /** Pieces lying across the cut (only when blocked). */
  readonly blockers: readonly number[];
}

/** An angle at which the turning part lines up so that some other turn becomes possible. */
export interface Stop extends Turn {
  readonly unlocks: readonly TurnName[];
}

/** A piece crosses a cut only if it reaches further than this past it. Aligned cuts give ~1e-12. */
const TOL = 1e-7;
/** Angle offset used to tell an isolated alignment (a stop) from a cut that is always clear. */
const PROBE = 0.003;
const TWO_PI = 2 * Math.PI;

/**
 * State of the Extreme Cube: one interned orientation per piece. All turns are about axes through the
 * centre, so a piece's orientation fixes where it is: world transform = orientation · home.
 *
 * Every cut goes through the centre, so pieces never overhang one another. A turn is possible
 * exactly when no piece lies across its cut, and a turning part can then stop at any angle.
 */
export class ExtremeState {
  readonly orient: Int32Array;
  private readonly mats: Array<Mat3 | null>;

  constructor(
    readonly model: ExtremeModel,
    orient?: Int32Array,
  ) {
    this.orient = orient ?? new Int32Array(model.pieces.length).fill(OrientationTable.IDENTITY);
    this.mats = new Array(model.pieces.length).fill(null);
  }

  static solved(model: ExtremeModel): ExtremeState {
    return new ExtremeState(model);
  }

  clone(): ExtremeState {
    return new ExtremeState(this.model, this.orient.slice());
  }

  equals(other: ExtremeState): boolean {
    return this.orient.every((g, i) => g === other.orient[i]);
  }

  isHome(): boolean {
    return this.orient.every((g) => g === OrientationTable.IDENTITY);
  }

  /** World transform of a piece (orientation · home). */
  matrix(i: number): Mat3 {
    let m = this.mats[i];
    if (!m) {
      m = mat3Mul(this.model.table.get(this.orient[i]), this.model.pieces[i].home);
      this.mats[i] = m;
    }
    return m;
  }

  private regionOf(i: number) {
    return this.model.shapes[this.model.pieces[i].shape].region;
  }

  /**
   * Where a piece is relative to a turn's cut: 1 wholly on the turning side, -1 wholly on the other,
   * 0 across it. `world` is the piece's transform; the axis is moved into the piece's own frame.
   */
  private side(i: number, world: Mat3, turn: TurnName): -1 | 0 | 1 {
    const d = mat3Vec(mat3Transpose(world), AXIS[turn]);
    const t = THRESHOLD(turn);
    const region = this.regionOf(i);
    if (regionMin(region, d) >= t - TOL) return 1;
    if (regionMax(region, d) <= t + TOL) return -1;
    return 0;
  }

  turnCheck(turn: TurnName): TurnCheck {
    const moving: number[] = [];
    const blockers: number[] = [];
    for (let i = 0; i < this.model.pieces.length; i++) {
      const s = this.side(i, this.matrix(i), turn);
      if (s === 1) moving.push(i);
      else if (s === 0) blockers.push(i);
    }
    return { ok: blockers.length === 0, moving, blockers };
  }

  canTurn(turn: TurnName): boolean {
    for (let i = 0; i < this.model.pieces.length; i++) {
      if (this.side(i, this.matrix(i), turn) === 0) return false;
    }
    return true;
  }

  /** The turns that are possible right now. */
  freeTurns(): TurnName[] {
    return TURNS.filter((t) => this.canTurn(t));
  }

  /**
   * Stops of a turn in a direction (+1 = clockwise seen from outside, i.e. negative angles),
   * nearest first. A stop is an angle where another turn becomes possible that is not possible just
   * before and after. Empty when the turn is blocked.
   */
  stops(turn: TurnName, dir: 1 | -1, limit = 12): Stop[] {
    const check = this.turnCheck(turn);
    if (!check.ok) return [];
    const a = AXIS[turn];
    const movingSet = new Set(check.moving);
    type Cand = { angle: number; c: number; s: number; targets: Set<TurnName> };
    const cands = new Map<number, Cand>();
    // Distinct cut normals of the turning pieces, in the world.
    const normals = new Map<string, { n: Vec3; c: number }>();
    for (const i of check.moving) {
      const m = this.matrix(i);
      for (const arc of this.regionOf(i).arcs) {
        const b = this.regionOf(i).bounds[arc.bound];
        const n = mat3Vec(m, b.n);
        const key = `${Math.round(n[0] * 1e6)},${Math.round(n[1] * 1e6)},${Math.round(n[2] * 1e6)},${b.c > 0}`;
        if (!normals.has(key)) normals.set(key, { n, c: b.c });
      }
    }
    for (const { n, c } of normals.values()) {
      const na = dot(n, a);
      if (Math.abs(Math.abs(na) - 1) < 1e-9) continue;
      for (const target of TURNS) {
        if (target === turn || Math.abs(THRESHOLD(target) - c) > 1e-9) continue;
        const b = AXIS[target];
        // A plane's normal may land on either direction of the target axis.
        for (const sign of c > 0 ? [1] : [1, -1]) {
          const goal: Vec3 = [b[0] * sign, b[1] * sign, b[2] * sign];
          if (Math.abs(dot(goal, a) - na) > 1e-9) continue;
          const t = aligningTurn(a, n, goal);
          if (!t) continue;
          let angle = t.angle;
          if (dir > 0) angle = angle < -1e-7 ? angle : angle - TWO_PI;
          else angle = angle > 1e-7 ? angle : angle + TWO_PI;
          if (Math.abs(angle) >= TWO_PI - 1e-7) continue;
          const key = Math.round(angle * 1e6);
          const hit = cands.get(key);
          if (hit) hit.targets.add(target);
          else cands.set(key, { angle, c: t.c, s: t.s, targets: new Set([target]) });
        }
      }
    }
    // A target is possible at an angle when the parts that stay and the parts that turn are all clear.
    const still = new Map<TurnName, boolean>();
    const stillClear = (target: TurnName): boolean => {
      let ok = still.get(target);
      if (ok === undefined) {
        ok = true;
        for (let i = 0; i < this.model.pieces.length && ok; i++) {
          if (!movingSet.has(i) && this.side(i, this.matrix(i), target) === 0) ok = false;
        }
        still.set(target, ok);
      }
      return ok;
    };
    const movingClear = (rot: Mat3, target: TurnName): boolean =>
      check.moving.every((i) => this.side(i, mat3Mul(rot, this.matrix(i)), target) !== 0);

    const out: Stop[] = [];
    for (const cand of [...cands.values()].sort((p, q) => Math.abs(p.angle) - Math.abs(q.angle))) {
      const rot = rotation(a, cand.c, cand.s);
      const before = rotation(a, Math.cos(cand.angle + dir * PROBE), Math.sin(cand.angle + dir * PROBE));
      const after = rotation(a, Math.cos(cand.angle - dir * PROBE), Math.sin(cand.angle - dir * PROBE));
      const unlocks: TurnName[] = [];
      for (const target of cand.targets) {
        if (!stillClear(target) || !movingClear(rot, target)) continue;
        if (movingClear(before, target) && movingClear(after, target)) continue;
        unlocks.push(target);
      }
      if (!unlocks.length) continue;
      out.push({ turn, angle: cand.angle, c: cand.c, s: cand.s, unlocks: TURNS.filter((t) => unlocks.includes(t)) });
      if (out.length >= limit) break;
    }
    return out;
  }

  /** Apply a turn. Throws if it is blocked. Returns the pieces that moved. */
  apply(t: Turn): readonly number[] {
    const check = this.turnCheck(t.turn);
    if (!check.ok) throw new Error(`turn ${t.turn} is blocked`);
    const table = this.model.table;
    const q = table.intern(rotation(AXIS[t.turn], t.c, t.s));
    for (const i of check.moving) {
      this.orient[i] = table.mul(q, this.orient[i]);
      this.mats[i] = null;
    }
    return check.moving;
  }

  /** World normal of each of a piece's stickers. */
  stickerNormals(i: number): Vec3[] {
    const m = this.matrix(i);
    return this.model.pieces[i].stickers.map((s) => mat3Vec(m, FACE_NORMAL[s.face]));
  }

  /** Pieces that stick out of the cube or sit askew. */
  displaced(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.model.pieces.length; i++) {
      const m = this.matrix(i);
      const askew = this.stickerNormals(i).some((n) => !faceOf(n));
      const outside = () =>
        this.model.shapes[this.model.pieces[i].shape].hull.some((p) =>
          mat3Vec(m, p).some((x) => Math.abs(x) > 1 + 1e-6),
        );
      if (askew || outside()) out.push(i);
    }
    return out;
  }

  isCubeShape(): boolean {
    return this.displaced().length === 0;
  }

  /** Solved by colour: a cube with one colour per face (like pieces may be swapped). */
  isColourSolved(): boolean {
    if (!this.isCubeShape()) return false;
    const faceColour = new Map<CubeFace, CubeFace>();
    for (let i = 0; i < this.model.pieces.length; i++) {
      const p = this.model.pieces[i];
      const normals = this.stickerNormals(i);
      for (let k = 0; k < p.stickers.length; k++) {
        const f = faceOf(normals[k])!;
        const prev = faceColour.get(f);
        if (prev && prev !== p.stickers[k].color) return false;
        faceColour.set(f, p.stickers[k].color);
      }
    }
    return true;
  }
}
