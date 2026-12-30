/** Where every piece is: one rotation about the mechanism's centre each. */

import { OrientationTable } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, dot, length, mat3Transpose, mat3Vec, sub } from '../puzzle/vec';
import { gap } from './surface';
import type { Model } from './model';
import type { Grip } from './spec';

/** A grip turned by a number of its steps, clockwise if positive. */
export interface Turn {
  readonly grip: number;
  readonly steps: number;
}

/** A piece may reach this far over a cut and still pass: far less than the gap between two pieces. */
const EPS = 2e-3;

export const invertTurn = (t: Turn): Turn => ({ grip: t.grip, steps: -t.steps });
/** Counter-clockwise about the grip's axis, in radians. */
export const angleOf = (g: Grip, steps: number): number => (-steps * g.degrees * Math.PI) / 180;
/** How many steps make a whole turn; 0 for an odd angle. */
export const stepsOf = (g: Grip): number => (g.odd ? 0 : Math.round(360 / g.degrees));

/** The shortest way to say the same turn. */
export function reduce(g: Grip, steps: number): number {
  const n = stepsOf(g);
  if (!n) return steps;
  const k = ((steps % n) + n) % n;
  return 2 * k > n ? k - n : k;
}

/** What all states of a model share: the rotations met so far, and how far each piece reaches along the axes in each. */
class Shared {
  readonly table = new OrientationTable();
  private readonly spans: Map<number, Float64Array>[];
  private readonly places: Map<number, string>[];
  /** Every height at which a layer of an axis can end. */
  private readonly cuts: readonly (readonly number[])[];

  constructor(readonly model: Model) {
    this.spans = model.pieces.map(() => new Map());
    this.places = model.pieces.map(() => new Map());
    this.cuts = [0, 1, 2].map((k) => [...new Set(model.spec.grips.filter((g) => g.k === k).flatMap((g) => [g.lo, g.hi]))].filter(Number.isFinite));
  }

  private readonly turns = new Map<number, number>();
  private readonly sides: Int8Array[] = [];

  /** The rotation of a turn. */
  turn(t: Turn): number {
    const key = t.grip * 1024 + t.steps + 512;
    let hit = this.turns.get(key);
    if (hit === undefined) {
      const g = this.model.spec.grips[t.grip];
      this.turns.set(key, (hit = this.table.intern(axisAngleMat3(g.axis, angleOf(g, t.steps)))));
    }
    return hit;
  }

  /** 1 in the layer that turns, -1 outside it, 0 across one of its cuts. */
  side(grip: number, piece: number, at: number): number {
    const row = this.sides[at] ?? (this.sides[at] = new Int8Array(this.model.pieces.length * this.model.spec.grips.length).fill(2));
    const i = piece * this.model.spec.grips.length + grip;
    if (row[i] === 2) {
      const g = this.model.spec.grips[grip];
      const s = this.span(piece, at);
      const lo = s[2 * g.k];
      const hi = s[2 * g.k + 1];
      row[i] = lo >= g.lo - EPS && hi <= g.hi + EPS ? 1 : hi <= g.lo + EPS || lo >= g.hi - EPS ? -1 : 0;
    }
    return row[i];
  }

  /** Which layers a piece lies in. */
  place(piece: number, at: number): string {
    let hit = this.places[piece].get(at);
    if (hit === undefined) {
      const s = this.span(piece, at);
      hit = this.cuts.map((list, k) => list.map((c) => (s[2 * k] >= c - EPS ? 1 : s[2 * k + 1] <= c + EPS ? 0 : 'x')).join('')).join();
      this.places[piece].set(at, hit);
    }
    return hit;
  }

  /** Lowest and highest point along the three axes. */
  span(piece: number, at: number): Float64Array {
    const hit = this.spans[piece].get(at);
    if (hit) return hit;
    const m = this.table.get(at);
    const out = new Float64Array([Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]);
    for (const p of this.model.pieces[piece].reach) {
      const q = mat3Vec(m, p);
      this.model.spec.axes.forEach((a, k) => {
        const h = dot(a, q);
        if (h < out[2 * k]) out[2 * k] = h;
        if (h > out[2 * k + 1]) out[2 * k + 1] = h;
      });
    }
    this.spans[piece].set(at, out);
    return out;
  }
}
const shared = new WeakMap<Model, Shared>();

export class State {
  private constructor(
    readonly model: Model,
    private readonly own: Shared,
    private readonly at: Int32Array,
  ) {}

  static solved(model: Model): State {
    let own = shared.get(model);
    if (!own) shared.set(model, (own = new Shared(model)));
    return new State(model, own, new Int32Array(model.pieces.length));
  }

  clone(): State {
    return new State(this.model, this.own, this.at.slice());
  }

  matrix(piece: number): Mat3 {
    return this.own.table.get(this.at[piece]);
  }

  /** The number of a piece's rotation. */
  turnOf(piece: number): number {
    return this.at[piece];
  }

  /** The layers that the pieces fill, whichever piece fills them: with the same layout the same turns are possible. */
  layout(): string {
    return [...this.at].map((at, i) => this.own.place(i, at)).sort().join(' ');
  }

  /** A number that two different states hardly ever share. */
  hash(): number {
    let a = 5381;
    let b = 52711;
    for (const x of this.at) {
      a = (Math.imul(a, 33) ^ x) >>> 0;
      b = (Math.imul(b, 65599) + x) >>> 0;
    }
    return a + (b & 0x1fffff) * 2 ** 32;
  }

  key(): string {
    return this.at.join();
  }

  /** 1 in the layer that turns, -1 outside it, 0 across one of its cuts. */
  side(grip: number, piece: number): number {
    return this.own.side(grip, piece, this.at[piece]);
  }

  /** The pieces a grip turns, or null if one of them is in the way. */
  members(grip: number): number[] | null {
    const out: number[] = [];
    for (let i = 0; i < this.at.length; i++) {
      const s = this.side(grip, i);
      if (s === 0) return null;
      if (s > 0) out.push(i);
    }
    return out.length ? out : null;
  }

  /** The pieces that lie across a grip's cuts. */
  blockers(grip: number): number[] {
    return [...this.at.keys()].filter((i) => this.side(grip, i) === 0);
  }

  canTurn(grip: number): boolean {
    return this.members(grip) !== null;
  }

  free(): Set<number> {
    return new Set(this.model.spec.grips.flatMap((_, i) => (this.canTurn(i) ? [i] : [])));
  }

  /** Makes a turn. False, and nothing changed, if it is blocked. */
  apply(t: Turn): boolean {
    const ids = this.members(t.grip);
    if (!ids) return false;
    const by = this.own.turn(t);
    for (const i of ids) this.at[i] = this.own.table.mul(by, this.at[i]);
    return true;
  }

  /** Whether, with the whole puzzle turned by some rotation, every piece fills the place of a piece like it. */
  private rest(colors: boolean): boolean {
    const { spec, pieces } = this.model;
    const near = (c: Vec3) => {
      let best = 0;
      let d = Infinity;
      pieces.forEach((p, i) => {
        const e = length(sub(p.center, c));
        if (e < d) [d, best] = [e, i];
      });
      return d < 0.03 ? pieces[best] : null;
    };
    const fits = (inv: Mat3, i: number): boolean => {
      const m = this.matrix(i);
      const put = (p: Vec3) => mat3Vec(inv, mat3Vec(m, p));
      const home = near(put(pieces[i].center));
      if (!home) return false;
      const there = spec.bodies[home.block.body].faces;
      const here = spec.bodies[pieces[i].block.body].faces;
      return pieces[i].spots.every(({ p, face }) => {
        const q = put(p);
        return home.faces.some((f) => Math.abs(gap(there[f].s, q)) < 3 * EPS && (there[f].only ?? []).every((o) => gap(o, q) < 3 * EPS) && (!colors || there[f].color === here[face].color));
      });
    };
    for (const id of new Set([0, ...this.at])) {
      const inv = mat3Transpose(this.own.table.get(id));
      if (pieces.every((_, i) => fits(inv, i))) return true;
    }
    return false;
  }

  isSolved(): boolean {
    return this.at.every((x) => x === this.at[0]) || this.rest(true);
  }

  /** In the shape of the solved puzzle, whatever the colours. */
  inShape(): boolean {
    return this.at.every((x) => x === this.at[0]) || this.rest(false);
  }
}
