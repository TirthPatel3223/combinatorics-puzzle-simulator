/**
 * Cubes whose layers meet in the middle have no core between them. One of their corners is glued to the mechanism instead, and
 * the circles that stay behind when a face turns stay with that corner. So what turns with a half depends on where the corner is.
 */

import { type Vec3, dot, mat3Transpose, mat3Vec, scale } from '../puzzle/vec';
import type { Model } from './model';
import type { State } from './state';

export interface Carry {
  /** Where the glued corner is when solved. */
  readonly corner: Vec3;
  /**
   * The faces across from it whose circles stay with it when they turn, as they are when solved; or 'all': the circles of the two
   * faces are one block, which goes with the half that holds the corner (the 3x3x2).
   */
  readonly still: readonly Vec3[] | 'all';
}

export class Carrier {
  private readonly glued: number;
  /** Per piece: its middle, on the regular puzzle under a mirror puzzle. */
  private readonly seats: readonly Vec3[];
  /** Per piece: the way its circle faces, or null outside the circles. */
  private readonly circle: readonly (Vec3 | null)[];

  constructor(
    private readonly model: Model,
    private readonly carry: Carry,
  ) {
    const { cuts } = model.spec;
    this.circle = model.pieces.map((p) => {
      const i = cuts.findIndex(({ s }, k) => (s.kind === 'lathe' || s.kind === 'cylinder') && p.sides[k] === -1);
      const s = i < 0 ? null : cuts[i].s;
      return s?.kind === 'lathe' ? scale(s.a, -1) : s?.kind === 'cylinder' ? s.a : null;
    });
    this.seats = model.pieces.map((p) => p.seat ?? p.center);
    this.glued = model.pieces.reduce((best, _, i) => (!this.circle[i] && dot(this.seats[i], carry.corner) > dot(this.seats[best], carry.corner) ? i : best), this.circle.indexOf(null));
  }

  /** Whether a layer's pieces are decided here: the halves are, and of the 3x3x2 only its two big ones. */
  rules(grip: number): boolean {
    const { region, axis } = this.model.spec.grips[grip];
    const [{ kind, d }] = [region[0][0] as { kind: string; d?: number }];
    return kind === 'plane' && d === 0 && (this.carry.still !== 'all' || Math.abs(axis[1]) > 0.5);
  }

  private at(state: State, piece: number, axis: Vec3): number {
    return dot(mat3Vec(state.matrix(piece), this.seats[piece]), axis);
  }

  /** Whether a middle slice stands on end: only pieces turned out of their layers have their own up lying down. */
  stands(state: State): boolean {
    return this.carry.still === 'all' && this.model.pieces.some((_, i) => Math.abs(state.matrix(i)[4]) < 0.5);
  }

  members(state: State, grip: number): number[] {
    const { axis } = this.model.spec.grips[grip];
    const all = [...this.model.pieces.keys()];
    const own = all.filter((i) => this.at(state, i, axis) > 1e-3);
    const holds = this.at(state, this.glued, axis) > 0;
    const { still } = this.carry;
    if (still === 'all') {
      // With a slice on end the two layers of circles part, and the middles lie across: they go with the corner.
      if (this.stands(state)) return holds ? [...own, ...all.filter((i) => Math.abs(this.at(state, i, axis)) <= 1e-3)] : own;
      return holds ? all.filter((i) => this.circle[i] || own.includes(i)) : own.filter((i) => !this.circle[i]);
    }
    /** The face that looks this way as the glued corner sees it: does its circle stay? */
    const stays = (way: Vec3) => {
      const v = mat3Vec(mat3Transpose(state.matrix(this.glued)), way);
      return still.some((s) => dot(s, v) > 0.9);
    };
    const facing = (way: Vec3) => all.filter((i) => this.circle[i] && dot(mat3Vec(state.matrix(i), this.circle[i]!), way) > 0.9);
    if (holds) return stays(scale(axis, -1)) ? [...own, ...facing(scale(axis, -1))] : own;
    if (!stays(axis)) return own;
    const left = new Set(facing(axis));
    return own.filter((i) => !left.has(i));
  }
}
