/** Where every piece is: one rotation about the mechanism's centre each. */

import { OrientationTable } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, length, mat3Transpose, mat3Vec, sub } from '../puzzle/vec';
import type { Model, Piece } from './model';
import { colorAt } from './parts';
import type { Grip } from './spec';
import { gap } from './surface';

/** A grip turned by a number of its steps, clockwise if positive. */
export interface Turn {
  readonly grip: number;
  readonly steps: number;
}

export const EPS = 1e-3;

export const invertTurn = (t: Turn): Turn => ({ grip: t.grip, steps: -t.steps });
/** Counter-clockwise about the grip's axis, in radians. */
export const angleOf = (g: Grip, steps: number): number => (-steps * g.degrees * Math.PI) / 180;
/** How many steps make a whole turn; 0 for an odd angle. */
export const stepsOf = (g: Grip): number => (g.odd ? 0 : Math.round(360 / g.degrees));

/** The shortest way to say the same turn: -5 of 12 steps, not 7. */
export function reduce(g: Grip, steps: number): number {
  const n = stepsOf(g);
  if (!n) return steps;
  const k = ((steps % n) + n) % n;
  return 2 * k > n ? k - n : k;
}

export class State {
  private constructor(
    readonly model: Model,
    private readonly table: OrientationTable,
    private readonly at: Int32Array,
  ) {}

  static solved(model: Model): State {
    return new State(model, new OrientationTable(), new Int32Array(model.pieces.length));
  }

  clone(): State {
    return new State(this.model, this.table, this.at.slice());
  }

  matrix(piece: number): Mat3 {
    return this.table.get(this.at[piece]);
  }

  key(): string {
    return this.at.join();
  }

  /** 1 in the part that turns, -1 outside it, 0 across its boundary. */
  private side(g: Grip, piece: number): number {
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
    const g = this.model.spec.grips[grip];
    const out: number[] = [];
    for (let i = 0; i < this.at.length; i++) {
      const s = this.side(g, i);
      if (s === 0) return null;
      if (s > 0) out.push(i);
    }
    return out;
  }

  /** The pieces that lie across a grip's boundary. */
  blockers(grip: number): number[] {
    const g = this.model.spec.grips[grip];
    return [...this.at.keys()].filter((i) => this.side(g, i) === 0);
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

  /** The rotation of the whole puzzle after which every piece's outside lies on the body (with the right colours), or null. */
  private rest(colors: boolean): Mat3 | null {
    const { spec, pieces } = this.model;
    // The wedges of a circle are all of one colour, so a circle that is a step off would pass by its colours alone.
    const placed = (inv: Mat3, piece: Piece, m: Mat3): boolean => {
      const q = mat3Vec(inv, mat3Vec(m, piece.center));
      return pieces.some((p) => length(sub(p.center, q)) < 0.06);
    };
    const fits = (inv: Mat3, piece: Piece, m: Mat3): boolean =>
      piece.spots.every(({ p, face }) => {
        const q: Vec3 = mat3Vec(inv, mat3Vec(m, p));
        let top = -Infinity;
        let on = 0;
        spec.body.forEach((f, i) => {
          const h = gap(f.s, q);
          if (h > top) [top, on] = [h, i];
        });
        return Math.abs(top) < EPS && (!colors || colorAt(spec.body[on], q) === colorAt(spec.body[face], p));
      });
    const tried = new Set<number>();
    for (const id of [0, ...this.at]) {
      if (tried.has(id)) continue;
      tried.add(id);
      const inv = mat3Transpose(this.table.get(id));
      if (pieces.every((piece, i) => fits(inv, piece, this.matrix(i)) && (!colors || !spec.circle || placed(inv, piece, this.matrix(i))))) return inv;
    }
    return null;
  }

  isSolved(): boolean {
    return this.at.every((x) => x === this.at[0]) || this.rest(true) !== null;
  }

  /** In the shape of the solved puzzle, whatever the colours. */
  inShape(): boolean {
    return this.at.every((x) => x === this.at[0]) || this.rest(false) !== null;
  }
}
