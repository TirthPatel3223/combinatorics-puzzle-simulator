/** Where every piece is: one interned rigid motion from home per piece. */

import { IDENTITY3, type Mat3, type Vec3, add, axisAngleMat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec, scale, sub } from '../puzzle/vec';
import type { Model } from './model';
import type { Grip } from './spec';

export interface Turn {
  readonly grip: number;
  /** Steps clockwise, seen from outside. */
  readonly steps: number;
}

export interface Motion {
  readonly r: Mat3;
  readonly t: Vec3;
}

export const stepsOf = (g: Grip): number => g.angles?.length ?? Math.round(360 / g.degrees);
/** Clockwise angle of some steps, in degrees. */
export const degreesOf = (g: Grip, steps: number): number => (g.angles ? Math.sign(steps) * g.angles[Math.abs(steps) % g.angles.length] : steps * g.degrees);
export const angleOf = (g: Grip, steps: number): number => (-degreesOf(g, steps) * Math.PI) / 180;
/** The same turn with the least steps, clockwise when both ways are as far. */
export function reduce(g: Grip, steps: number): number {
  const n = stepsOf(g);
  const k = ((steps % n) + n) % n;
  return 2 * k > n ? k - n : k;
}

const snap = (x: number) => {
  for (const q of [0, 0.5, 1, Math.SQRT1_2, Math.sqrt(3) / 2, 1 / 3, 2 / 3, Math.sqrt(8) / 3]) if (Math.abs(Math.abs(x) - q) < 1e-9) return Math.sign(x) * q + 0;
  return x;
};
export const turnMatrix = (axis: Vec3, angle: number): Mat3 => axisAngleMat3(axis, angle).map(snap) as unknown as Mat3;

/**
 * A rotation with its rows made square to each other and of length one again. Joined puzzles never run out of new motions, each
 * made from the last, and turning about a layer that has moved itself takes a transpose for an inverse. Without this the
 * rounding errors double every few turns, and after some 400 turns nothing fits.
 */
function squared(r: Mat3): Mat3 {
  const unit = (v: Vec3): Vec3 => {
    const l = Math.hypot(...v);
    return l === 1 ? v : scale(v, 1 / l);
  };
  const a = unit([r[0], r[1], r[2]]);
  const b: Vec3 = [r[3], r[4], r[5]];
  const c = unit(sub(b, scale(a, dot(a, b))));
  return [...a, ...c, ...cross(a, c)] as unknown as Mat3;
}

/** Interned motions, so that states are lists of numbers and never drift. */
export class Motions {
  private readonly list: Motion[] = [{ r: IDENTITY3, t: [0, 0, 0] }];
  private readonly keys = new Map<string, number>();
  private readonly products = new Map<number, number>();
  private readonly inverses = new Map<number, number>();

  constructor() {
    this.keys.set(this.key(this.list[0]), 0);
  }

  private key({ r, t }: Motion): string {
    let s = '';
    for (let i = 0; i < 9; i++) s += Math.round(r[i] * 1e4) + 0 + ',';
    for (let i = 0; i < 3; i++) s += Math.round(t[i] * 1e4) + 0 + ',';
    return s;
  }

  get(id: number): Motion {
    return this.list[id];
  }

  intern(m: Motion): number {
    const k = this.key(m);
    let id = this.keys.get(k);
    if (id === undefined) {
      // Next to a rounding step the same motion can have two keys. Only then all of them are looked through: joined puzzles make many.
      const edge = (x: number) => Math.abs(Math.abs((x * 1e4) % 1) - 0.5) < 0.03;
      id = !m.r.some(edge) && !m.t.some(edge) ? -1 : this.list.findIndex((o) => o.r.every((x, i) => Math.abs(x - m.r[i]) < 1e-6) && o.t.every((x, i) => Math.abs(x - m.t[i]) < 1e-6));
      if (id < 0) id = this.list.push({ r: squared(m.r), t: m.t }) - 1;
      this.keys.set(k, id);
    }
    return id;
  }

  /** First b, then a. */
  mul(a: number, b: number): number {
    if (a === 0) return b;
    if (b === 0) return a;
    const k = a * 1e6 + b;
    let id = this.products.get(k);
    if (id === undefined) {
      const [x, y] = [this.list[a], this.list[b]];
      id = this.intern({ r: mat3Mul(x.r, y.r), t: add(mat3Vec(x.r, y.t), x.t) });
      this.products.set(k, id);
    }
    return id;
  }

  inv(a: number): number {
    let id = this.inverses.get(a);
    if (id === undefined) {
      const { r, t } = this.list[a];
      const q = mat3Transpose(r);
      id = this.intern({ r: q, t: scale(mat3Vec(q, t), -1) });
      this.inverses.set(a, id);
    }
    return id;
  }
}

export const move = ({ r, t }: Motion, p: Vec3): Vec3 => add(mat3Vec(r, p), t);

const TOL = 1e-3;

export class State {
  private freed: ReadonlySet<number> | null = null;

  private constructor(
    readonly model: Model,
    /** Motion of each piece from home. */
    readonly at: Int32Array,
  ) {}

  static solved(model: Model): State {
    return new State(model, new Int32Array(model.pieces.length));
  }

  clone(): State {
    return new State(this.model, this.at.slice());
  }

  motion(piece: number): Motion {
    return this.model.motions.get(this.at[piece]);
  }

  key(): string {
    return this.at.join();
  }

  /** 1 inside the part, -1 outside, 0 across its cut. Undefined: does not count for this part. */
  private side(piece: number, grip: number): number {
    const { model } = this;
    const g = model.spec.grips[grip];
    if (piece === g.frame || (g.only !== undefined && model.pieces[piece].kind !== g.only)) return 2;
    const id = g.frame === undefined ? this.at[piece] : model.motions.mul(model.motions.inv(this.at[g.frame]), this.at[piece]);
    const memo = model.sides[grip];
    const k = piece * 1e6 + id;
    let s = memo.get(k);
    if (s === undefined) {
      s = this.look(piece, model.motions.get(id), g);
      memo.set(k, s);
    }
    return s;
  }

  private look(piece: number, m: Motion, g: Grip): number {
    const hull = g.body === undefined ? this.model.hulls[piece] : this.model.bodies[g.body].hulls.get(piece)!;
    const pts = hull.map((p) => move(m, p));
    let inside = true;
    for (const [n, d] of g.region) {
      let lo = Infinity;
      let hi = -Infinity;
      for (const p of pts) {
        const h = dot(n, p) - d;
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      }
      if (hi <= TOL) return -1;
      if (lo < -TOL) inside = false;
    }
    return inside ? 1 : 0;
  }

  /** The pieces of a part, or null when one lies across its cut. */
  members(grip: number): number[] | null {
    const out: number[] = [];
    const { body } = this.model.spec.grips[grip];
    if (body !== undefined) {
      const { own, beyond } = this.model.bodies[body];
      for (const i of own) {
        const s = this.side(i, grip);
        if (s === 0) return null;
        if (s === 1) out.push(i, ...(beyond.get(i) ?? []));
      }
      return out;
    }
    for (let i = 0; i < this.at.length; i++) {
      const s = this.side(i, grip);
      if (s === 0) return null;
      if (s === 1) out.push(i);
    }
    return out;
  }

  /** The pieces across the cut of a part. */
  blockers(grip: number): number[] {
    const out: number[] = [];
    const { body } = this.model.spec.grips[grip];
    for (const i of body === undefined ? this.at.keys() : this.model.bodies[body].own) if (this.side(i, grip) === 0) out.push(i);
    return out;
  }

  /** Why the turn cannot be made, or null. */
  obstacle(grip: number, steps: number): string | null {
    const g = this.model.spec.grips[grip];
    const m = this.members(grip);
    if (!m) return `${g.name} is blocked by a piece across its cut`;
    if (!m.length || (g.only === 'half' && m.length < 2)) return `There is nothing whole to turn at ${g.name}`;
    return this.model.spec.rule?.(this, grip, steps) ?? null;
  }

  canStep(grip: number, steps: number): boolean {
    return this.obstacle(grip, steps) === null;
  }

  /**
   * Whether a turn ends where the cuts line up. Uneven stops are places, and how far it is to the next one depends on where the
   * part stands. So `angles` has every way from one place to another, and only the ones that end in one count: where the
   * turned pieces are clear of another part's cut that they lie across just beside it.
   */
  private landsWell(grip: number, steps: number, moving: readonly number[]): boolean {
    const { spec, motions, besides } = this.model;
    const g = spec.grips[grip];
    // Half a turn brings the cuts onto each other.
    if (!g.angles || spec.rule || Math.abs(degreesOf(g, steps)) === 180) return true;
    const by = this.turnMotion({ grip, steps });
    const to = moving.map((i) => motions.mul(by, this.at[i]));
    const beside = (i: number, id: number, h: number): boolean => {
      const key = `${grip},${h},${i},${id}`;
      let crosses = besides.get(key);
      if (crosses === undefined) {
        const { r, t } = motions.get(id);
        crosses = [0.01, -0.01].some((a) => this.look(i, { r: mat3Mul(axisAngleMat3(g.axis, a), r), t }, spec.grips[h]) === 0);
        besides.set(key, crosses);
      }
      return crosses;
    };
    return spec.grips.some((o, h) => {
      if (Math.abs(dot(o.axis, g.axis)) > 0.999) return false;
      const clear = (i: number, id: number) => {
        const memo = this.model.sides[h];
        const k = i * 1e6 + id;
        if (!memo.has(k)) memo.set(k, this.look(i, motions.get(id), o));
        return memo.get(k) !== 0;
      };
      return moving.every((i, k) => clear(i, to[k])) && moving.some((i, k) => beside(i, to[k], h));
    });
  }

  /** Whether a part can turn that far, and has a place to stop there. */
  canStop(grip: number, steps: number): boolean {
    return this.canStep(grip, steps) && this.landsWell(grip, steps, this.members(grip)!);
  }

  /** The steps to the nearest stop one way round (1 clockwise, -1 anticlockwise), or null. */
  nextStop(grip: number, way: 1 | -1): number | null {
    for (let k = 1; k < stepsOf(this.model.spec.grips[grip]); k++) if (this.canStop(grip, way * k)) return way * k;
    return null;
  }

  /** The steps a part can make now: 1 … n-1 one way or the other, each stop once. */
  stops(grip: number): number[] {
    const g = this.model.spec.grips[grip];
    const n = stepsOf(g);
    const out: number[] = [];
    const m = this.members(grip);
    if (!m) return out;
    const { rule } = this.model.spec;
    for (let k = 1; k < n; k++) {
      const r = reduce(g, k);
      if (!rule) {
        if (m.length > (g.only === 'half' ? 1 : 0) && this.landsWell(grip, r, m)) out.push(r);
        continue;
      }
      const s = [r, r > 0 ? r - n : r + n].find((x) => this.canStep(grip, x));
      if (s !== undefined) out.push(s);
    }
    return out;
  }

  canTurn(grip: number): boolean {
    return this.free().has(grip);
  }

  /** The parts that can turn at all. */
  free(): ReadonlySet<number> {
    if (!this.freed) this.freed = new Set(this.model.spec.grips.flatMap((_, i) => (this.stops(i).length ? [i] : [])));
    return this.freed;
  }

  /** The line a part turns about, as things stand. */
  lineOf(grip: number): { readonly axis: Vec3; readonly centre?: Vec3 } {
    const { axis, centre, frame } = this.model.spec.grips[grip];
    if (frame === undefined) return { axis, centre };
    const m = this.motion(frame);
    return { axis: mat3Vec(m.r, axis), centre: move(m, centre ?? [0, 0, 0]) };
  }

  /** The motion of a turn, as things stand. */
  turnMotion({ grip, steps }: Turn): number {
    const { spec, motions } = this.model;
    const g = spec.grips[grip];
    const r = turnMatrix(g.axis, angleOf(g, steps));
    const c: Vec3 = g.centre ?? [0, 0, 0];
    const own = motions.intern({ r, t: sub(c, mat3Vec(r, c)) });
    return g.frame === undefined ? own : motions.mul(motions.mul(this.at[g.frame], own), motions.inv(this.at[g.frame]));
  }

  /** Makes the turn, or returns false and changes nothing. */
  apply(turn: Turn, check = true): boolean {
    if (check && !this.canStep(turn.grip, turn.steps)) return false;
    const m = this.members(turn.grip);
    if (!m) return false;
    const by = this.turnMotion(turn);
    for (const i of m) this.at[i] = this.model.motions.mul(by, this.at[i]);
    this.freed = null;
    return true;
  }

  /** The turn that takes this one back once it has been made. */
  inverse({ grip, steps }: Turn): Turn {
    const g = this.model.spec.grips[grip];
    return { grip, steps: this.model.spec.oneWay && !this.canStep(grip, -steps) ? Math.sign(steps) * (stepsOf(g) - Math.abs(steps)) : -steps };
  }

  /** True when the puzzle looks solved, whichever way it is held. */
  isSolved(): boolean {
    if (this.at.every((x) => x === this.at[0])) return true;
    const { motions, features, solvedLook } = this.model;
    const now = features.flatMap((own, i) => own.map((f) => f.look(motions.get(this.at[i]))));
    // Solved up to the way it is held: some piece tells how.
    for (const id of new Set(this.at)) {
      const back = motions.get(motions.inv(id));
      let ok = true;
      for (let i = 0; i < now.length && ok; i++) ok = solvedLook.has(now[i].back(back));
      if (ok) return true;
    }
    return false;
  }
}
