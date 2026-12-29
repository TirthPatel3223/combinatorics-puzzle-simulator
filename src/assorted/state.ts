/** Where every piece is, which layers can turn, and where they can stop. */

import { rotation, rotationByAngle } from '../curvy/orient';
import { type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import type { Align, Model } from './model';
import { outsideBy } from './body';

/** 1 anticlockwise seen from outside, -1 clockwise. */
export type TurnDir = 1 | -1;

export interface Turn {
  readonly grip: number;
  /** Signed; positive is anticlockwise seen from outside. */
  readonly angle: number;
  readonly rotId: number;
}

export interface Stop {
  readonly turn: Turn;
  /** Angle in (0, 2π) along the direction asked for. */
  readonly angle: number;
}

const TAU = 2 * Math.PI;
const EPS = 1e-3;
const SAME = 1e-4;

export class State {
  private constructor(
    readonly model: Model,
    private readonly at: Int32Array,
  ) {}

  static solved(model: Model): State {
    return new State(model, new Int32Array(model.pieces.length));
  }

  clone(): State {
    return new State(this.model, this.at.slice());
  }

  orientation(piece: number): number {
    return this.at[piece];
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.at[piece]);
  }

  /** Per grip: 1 in its layer, -1 outside it, 0 across its edge. */
  sides(piece: number): Int8Array {
    return this.model.sidesAt(piece, this.at[piece]);
  }

  canTurn(grip: number): boolean {
    if (this.model.carrier?.rules(grip)) return true;
    const along = this.model.along[grip];
    for (let i = 0; i < this.at.length; i++) {
      const sides = this.sides(i);
      if (!sides[grip] || (along !== null && !sides[along])) return false;
    }
    if (this.model.bars && !this.clears(grip, 1) && !this.clears(grip, -1)) return false;
    return !this.isBound(grip);
  }

  /** Whether a layer can go that many plain turns, clockwise if positive, without running into a bar. */
  clears(grip: number, steps: number): boolean {
    return !this.model.bars || this.model.bars.clears(this, grip, steps);
  }

  /** Whether bonds between pieces hold a layer that no piece crosses. */
  isBound(grip: number): boolean {
    const { bonds, grips } = this.model.spec;
    return !!bonds?.blocks(grips[grip], this.model.tagged.filter((i) => this.sides(i)[grip] === 1).length);
  }

  /** The layer a turn takes along, and how far. */
  along(t: Pick<Turn, 'grip' | 'angle'>): { readonly layer: number; readonly axis: Vec3; readonly angle: number } | null {
    const layer = this.model.along[t.grip];
    if (layer === null) return null;
    const { axis, ratio } = this.model.spec.grips[t.grip].drags!;
    return { layer, axis, angle: t.angle * ratio };
  }

  /** The fewest plain turns a layer can make at once: under a slice that stands on end only half a turn. */
  leastSteps(grip: number): number {
    return this.model.carrier?.rules(grip) && this.model.carrier.stands(this) ? 2 : 1;
  }

  /** The pieces wholly in a layer. */
  members(grip: number): number[] {
    if (this.model.carrier?.rules(grip)) return this.model.carrier.members(this, grip);
    const out: number[] = [];
    for (let i = 0; i < this.at.length; i++) if (this.sides(i)[grip] === 1) out.push(i);
    return out;
  }

  /** The pieces that lie across a layer's edge. */
  blockers(grip: number): number[] {
    return [...this.at.keys()].filter((i) => this.sides(i)[grip] === 0);
  }

  free(): number[] {
    return [...this.model.spec.grips.keys()].filter((g) => this.canTurn(g));
  }

  /** A turn by some plain turns of the layer, clockwise if positive. */
  step(grip: number, steps: number): Turn {
    const { axis, degrees } = this.model.spec.grips[grip];
    const angle = (-steps * degrees * Math.PI) / 180;
    return { grip, angle, rotId: this.model.table.intern(rotationByAngle(axis, angle)) };
  }

  /** Where a layer can stop when turned one way, nearest first: every angle at which some neighbour's cut comes clear of the turned pieces. */
  stops(grip: number, dir: TurnDir = 1): Stop[] {
    const { model } = this;
    if (!this.canTurn(grip)) return [];
    const moving = this.members(grip);
    const found: Align[] = [];
    for (const i of moving) {
      for (const by of model.alignsAt(i, this.at[i], grip)) {
        if (!found.some((f) => Math.abs(f.angle - by.angle) < SAME)) found.push(by);
      }
    }
    const { axis, others } = model.gripInfo[grip];
    return found
      .map((by) => ({ ...by, along: dir > 0 ? by.angle : TAU - by.angle }))
      .sort((a, b) => a.along - b.along)
      .flatMap(({ along, c, s }) => {
        const rotId = model.table.intern(rotation(axis, c, s));
        const then = moving.map((i) => model.mul(rotId, this.at[i]));
        const after = moving.map((i, k) => model.sidesAt(i, then[k]));
        // Where half the puzzle turns, a layer is only free if the other half has the rest of it.
        const hasRest = (h: number) => !model.spec.grips[grip].meets || this.at.every((o, i) => this.sides(i)[grip] === 1 || model.sidesAt(i, o)[h]);
        // A stop frees a layer that is not free just beside it as well.
        return others.some((h) => after.every((x) => x[h]) && hasRest(h) && moving.some((i, k) => !model.besideAt(i, then[k], grip, h))) ? [{ turn: { grip, angle: dir * along, rotId }, angle: along }] : [];
      });
  }

  /** Makes a turn. False, and nothing changed, if it is blocked. */
  apply(t: Turn, check = true): boolean {
    if (check && !this.canTurn(t.grip)) return false;
    const more = this.along(t);
    const along = more ? this.members(more.layer) : [];
    for (const i of this.members(t.grip)) this.at[i] = this.model.mul(t.rotId, this.at[i]);
    if (more) {
      const rot = this.model.table.intern(rotationByAngle(more.axis, more.angle));
      for (const i of along) this.at[i] = this.model.mul(rot, this.at[i]);
    }
    return true;
  }

  /** Whether some rotation of the whole puzzle lays every piece's outside on the body, with the right colours if asked. */
  private rests(colors: boolean): boolean {
    const { model } = this;
    const tried = new Set<number>();
    const hollow = !!model.spec.holes && model.spec.body.every((f) => f.s.kind === 'ball');
    const inGroup = (t: Mat3) => model.spec.group.some((g) => g.every((x, k) => Math.abs(x - t[k]) < 1e-6));
    for (const id of [0, ...this.at].slice(0, model.spec.shell ? 1 : undefined)) {
      if (tried.has(id)) continue;
      tried.add(id);
      const back = mat3Transpose(model.table.get(id));
      const fits = model.pieces.every((piece, i) => {
        if (piece.star || piece.hidden) return true;
        const m = this.matrix(i);
        // The outsides of a hollow ball lie at several depths: there a piece fits where a rotation of the solid takes it.
        if (hollow && !inGroup(mat3Mul(back, m))) return false;
        return piece.spots.every(({ p, color }) => {
          const q: Vec3 = mat3Vec(back, mat3Vec(m, p));
          const { d, face } = outsideBy(model.spec, q, piece.inner);
          return (hollow || Math.abs(d) < EPS) && (!colors || model.colorAt(q, face) === color);
        });
      });
      if (fits) return true;
    }
    return false;
  }

  isSolved(): boolean {
    if (this.at.every((x) => x === this.at[0])) return true;
    // A ring whose line does not match that of its disc still has the right colour.
    const { halving, grips } = this.model.spec;
    return this.rests(true) && (!halving || grips.every((g, i) => g.group === halving || this.canTurn(i)));
  }

  /** In the shape of the solved puzzle, whatever the colours. */
  inShape(): boolean {
    const { jumbles, shifts } = this.model.spec;
    return !(jumbles || shifts) || this.rests(false);
  }
}

export const invertTurn = (model: Model, t: Turn): Turn => ({ grip: t.grip, angle: -t.angle, rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))) });
