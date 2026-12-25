/** Where every piece is: one rotation about the mechanism's centre each, from its place in the solved shape. */

import { OrientationTable } from '../curvy/orient';
import { type Mat3, axisAngleMat3, mat3Transpose, mat3Vec } from '../puzzle/vec';
import type { Model } from './model';
import type { Grip } from './spec';
import { gap } from './surface';

/** A grip turned by a number of its steps, clockwise if positive. */
export interface Turn {
  readonly grip: number;
  readonly steps: number;
}

const EPS = 1e-3;

export const invertTurn = (t: Turn): Turn => ({ grip: t.grip, steps: -t.steps });
/** Counter-clockwise about the grip's axis, in radians. */
export const angleOf = (g: Grip, steps: number): number => (-steps * g.degrees * Math.PI) / 180;
/** How many steps make a whole turn; 0 for an odd angle. */
export const stepsOf = (g: Grip): number => (g.odd ? 0 : Math.round(360 / g.degrees));

/** The shortest way to say the same turn: -1 of 3 steps, not 2. */
export function reduce(g: Grip, steps: number): number {
  const n = stepsOf(g);
  if (!n) return steps;
  const k = ((steps % n) + n) % n;
  return 2 * k > n ? k - n : k;
}

export class State {
  /** Which side of a grip a piece is on depends only on its rotation. */
  private readonly known: Int8Array[][];

  private constructor(
    readonly model: Model,
    private readonly table: OrientationTable,
    private readonly at: Int32Array,
    known?: Int8Array[][],
  ) {
    this.known = known ?? model.pieces.map(() => []);
  }

  static solved(model: Model): State {
    return new State(model, new OrientationTable(), new Int32Array(model.pieces.length));
  }

  clone(): State {
    return new State(this.model, this.table, this.at.slice(), this.known);
  }

  matrix(piece: number): Mat3 {
    return this.table.get(this.at[piece]);
  }

  key(): string {
    return this.at.join();
  }

  /** 1 in the layer that turns, -1 outside it, 0 across its boundary. */
  private side(grip: number, piece: number): number {
    const row = (this.known[piece][this.at[piece]] ??= new Int8Array(this.model.spec.grips.length).fill(9));
    if (row[grip] === 9) row[grip] = this.measure(this.model.spec.grips[grip], piece);
    return row[grip];
  }

  private measure(g: Grip, piece: number): number {
    const m = this.matrix(piece);
    let isIn = false;
    let isOut = false;
    for (const p of this.model.pieces[piece].hull) {
      const q = mat3Vec(m, p);
      let least = Infinity;
      for (const [s, side] of g.region) least = Math.min(least, gap(s, q) * side);
      if (least > EPS) isIn = true;
      else if (least < -EPS) isOut = true;
      if (isIn && isOut) return 0;
    }
    return isIn ? 1 : -1;
  }

  /** The pieces a grip turns, or null if one of them is in the way. */
  members(grip: number): number[] | null {
    const out: number[] = [];
    for (let i = 0; i < this.at.length; i++) {
      const s = this.side(grip, i);
      if (s === 0) return null;
      if (s > 0) out.push(i);
    }
    return out;
  }

  /** The pieces that lie across a grip's boundary. */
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
    const g = this.model.spec.grips[t.grip];
    const by = this.table.intern(axisAngleMat3(g.axis, angleOf(g, t.steps)));
    for (const i of ids) this.at[i] = this.table.mul(by, this.at[i]);
    return true;
  }

  /** Whether some rotation of the whole puzzle puts every piece's outside on the body, with the right colours if they count. */
  private rests(colors: boolean): boolean {
    const { model } = this;
    const tried = new Set<number>();
    for (const id of [0, ...this.at]) {
      if (tried.has(id)) continue;
      tried.add(id);
      const inv = mat3Transpose(this.table.get(id));
      const fits = model.pieces.every((piece, i) =>
        piece.spots.every(({ p, face }) => {
          const q = mat3Vec(inv, mat3Vec(this.matrix(i), p));
          if (Math.abs(model.under(q).h) > EPS) return false;
          if (!colors) return true;
          const c = model.colorAt(q);
          return c === null || c === piece.sites.find((s) => s.face === face)!.color;
        }),
      );
      if (fits) return true;
    }
    return false;
  }

  private get still(): boolean {
    return this.at.every((x) => x === this.at[0]);
  }

  isSolved(): boolean {
    return this.still || (!this.model.spec.picture && this.rests(true));
  }

  /** In the shape of the solved puzzle, whatever the colours. */
  inShape(): boolean {
    return this.still || this.rests(false);
  }
}
