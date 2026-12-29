/** Positions of the pieces, which turns are possible, where they can stop, and what they do. */

import { aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { GROUP } from './frame';
import type { Model, Relation } from './model';

export type TurnDir = 1 | -1;

export interface Turn {
  readonly axis: number;
  readonly layer: number;
  /** Signed angle about the axis; positive is anticlockwise seen from outside. */
  readonly angle: number;
  readonly rotId: number;
}

export interface Stop {
  readonly turn: Turn;
  /** Angle in (0, 2π) along the direction asked for. */
  readonly angle: number;
}

const TAU = 2 * Math.PI;
const SAME = 1e-4;
const normPos = (a: number) => ((a % TAU) + TAU) % TAU;

export class State {
  private blockedBits: Int32Array | null = null;

  private constructor(
    readonly model: Model,
    /** Turn of each piece since solved. */
    private readonly deltaIds: Int32Array,
    /** Orientation of each piece's shape. */
    private readonly worldIds: Int32Array,
    /** Sectors each axis' flower has turned, anticlockwise. */
    private readonly flowers: Int16Array,
  ) {}

  static solved(model: Model): State {
    return new State(model, new Int32Array(model.pieces.length), Int32Array.from(model.solvedIds), new Int16Array(model.axes.length));
  }

  clone(): State {
    const c = new State(this.model, this.deltaIds.slice(), this.worldIds.slice(), this.flowers.slice());
    c.blockedBits = this.blockedBits;
    return c;
  }

  matrix(piece: number): Mat3 {
    return this.model.table.get(this.worldIds[piece]);
  }

  delta(piece: number): Mat3 {
    return this.model.table.get(this.deltaIds[piece]);
  }

  deltaId(piece: number): number {
    return this.deltaIds[piece];
  }

  center(piece: number): Vec3 {
    return mat3Vec(this.delta(piece), this.model.pieces[piece].center);
  }

  relation(piece: number): Relation {
    return this.model.relation(this.model.pieces[piece].shape, this.worldIds[piece]);
  }

  /** Bits of the cuts that some piece lies across. */
  private blocked(): Int32Array {
    if (!this.blockedBits) {
      const out = new Int32Array(this.model.words);
      for (let i = 0; i < this.worldIds.length; i++) {
        const { across } = this.relation(i);
        for (let w = 0; w < out.length; w++) out[w] |= across[w];
      }
      this.blockedBits = out;
    }
    return this.blockedBits;
  }

  private clear(cut: number): boolean {
    return (this.blocked()[cut >> 5] & (1 << (cut & 31))) === 0;
  }

  /** The cuts a layer slides along: its own, and for an inner band the one outside it. */
  private edges(axis: number, layer: number): number[] {
    const { cuts, family } = this.model.axes[axis];
    const band = layer > 0 && this.model.spec.families[family].inner !== 'deep';
    return band ? [cuts[layer], cuts[layer - 1]] : [cuts[layer]];
  }

  canTurn(axis: number, layer = 0): boolean {
    if (this.model.isFlower(axis, layer)) return true;
    return this.edges(axis, layer).every((c) => this.clear(c));
  }

  /** Every turn that is possible, as axis * layers + layer (see `grip`). */
  free(): number[] {
    const out: number[] = [];
    this.model.axes.forEach((x, axis) => x.cuts.forEach((_, layer) => this.canTurn(axis, layer) && out.push(grip(axis, layer))));
    return out;
  }

  members(axis: number, layer = 0): number[] {
    if (this.model.isFlower(axis, layer)) return [];
    const [mine, outer] = this.edges(axis, layer);
    const out: number[] = [];
    for (let i = 0; i < this.worldIds.length; i++) {
      const { inside } = this.relation(i);
      if (!(inside[mine >> 5] & (1 << (mine & 31)))) continue;
      if (outer !== undefined && inside[outer >> 5] & (1 << (outer & 31))) continue;
      out.push(i);
    }
    return out;
  }

  /** The turn by k whole steps of the axis' own symmetry, anticlockwise when positive. */
  step(axis: number, layer: number, k: number): Turn {
    const angle = (k * TAU) / stepsIn(this.model, axis, layer);
    return { axis, layer, angle, rotId: this.model.table.intern(rotation(this.model.axes[axis].a, Math.cos(angle), Math.sin(angle))) };
  }

  /**
   * Where a layer can stop when turned in direction `dir`, nearest first: every angle at which the cut of some
   * neighbour comes clear of the turned pieces.
   */
  stops(axis: number, dir: TurnDir = 1, layer = 0): Stop[] {
    if (!this.canTurn(axis, layer)) return [];
    const { model } = this;
    const x = model.axes[axis];
    const { order } = model.spec.families[x.family];
    if (!model.spec.jumbles) {
      const n = model.isFlower(axis, layer) ? model.flowers!.sides[axis] : order;
      return Array.from({ length: n - 1 }, (_, k) => ({ turn: this.step(axis, layer, dir * (k + 1)), angle: ((k + 1) * TAU) / n }));
    }
    const moving = this.members(axis, layer);
    const near = model.neighbours[axis][layer];
    const cands: Array<{ angle: number; c: number; s: number }> = [];
    const seen = new Set<number>();
    for (const i of moving) {
      const { shape } = model.pieces[i];
      const key = this.worldIds[i] * model.shapes.length + shape;
      if (seen.has(key)) continue;
      seen.add(key);
      const m = this.matrix(i);
      for (const b of model.shapes[shape].bounds) {
        const wall = model.walls[b];
        const w = mat3Vec(m, wall.a);
        const along = dot(w, x.a);
        for (let j = 0; j < model.cutCount; j++) {
          if (!(near[j >> 5] & (1 << (j & 31)))) continue;
          const q = model.walls[j];
          if (q.surface !== wall.surface || Math.abs(along - dot(q.a, x.a)) > 1e-6) continue;
          const res = aligningTurn(x.a, w, q.a);
          if (!res) continue;
          const angle = normPos(dir * res.angle);
          if (angle < SAME || angle > TAU - SAME) continue;
          if (!cands.some((p) => Math.abs(p.angle - angle) < SAME)) cands.push({ angle, c: res.c, s: res.s });
        }
      }
    }
    cands.sort((u, v) => u.angle - v.angle);
    return cands.flatMap(({ angle, c, s }) => {
      const rotId = model.table.intern(rotation(x.a, c, s));
      if (!this.frees(moving, near, rotId)) return [];
      return [{ turn: { axis, layer, angle: dir * angle, rotId }, angle }];
    });
  }

  /** Would the moving pieces, turned, leave some neighbour's cut clear? */
  private frees(moving: readonly number[], near: Int32Array, rotId: number): boolean {
    const clear = near.slice();
    const strict = !!this.model.spec.petals?.strict;
    for (const i of moving) {
      const { across } = this.model.relation(this.model.pieces[i].shape, this.model.table.mul(rotId, this.worldIds[i]));
      let any = 0;
      if (strict && across.some((bits, w) => bits & near[w])) return false;
      for (let w = 0; w < clear.length; w++) any |= clear[w] &= ~across[w];
      if (!any) return false;
    }
    return true;
  }

  /** How far a flower has turned from its solved place, in radians anticlockwise. */
  flowerAngle(axis: number): number {
    return (this.flowers[axis] * TAU) / this.model.flowers!.sides[axis];
  }

  apply(turn: Turn, check = true): boolean {
    if (check && !this.canTurn(turn.axis, turn.layer)) return false;
    for (const i of this.members(turn.axis, turn.layer)) {
      this.deltaIds[i] = this.model.table.mul(turn.rotId, this.deltaIds[i]);
      this.worldIds[i] = this.model.table.mul(turn.rotId, this.worldIds[i]);
    }
    for (const { axis, sectors } of flowerTurns(this.model, turn)) this.flowers[axis] = (this.flowers[axis] + sectors) % this.model.flowers!.sides[axis];
    this.blockedBits = null;
    return true;
  }

  isOut(piece: number): boolean {
    if (this.model.spec.petals) return false;
    const r = this.relation(piece);
    // A ring is across some neighbour's cut wherever it stands.
    if (this.model.ringHolds(r)) return false;
    return r.protrudes || r.across.some((w) => w !== 0);
  }

  outCount(): number {
    let n = 0;
    for (let i = 0; i < this.worldIds.length; i++) if (this.isOut(i)) n++;
    return n;
  }

  /** Every cut clear and nothing sticking out: the solid it was. */
  inShape(): boolean {
    // With rings of their own the parts stay a ball wherever they stop.
    if (!this.model.spec.jumbles || this.model.spec.petals) return true;
    if (this.model.spec.rings) return this.outCount() === 0;
    return this.blocked().every((w) => w === 0) && this.outCount() === 0;
  }

  /** Shows what the solved puzzle shows, whichever way round it is held. */
  isSolved(): boolean {
    if (!this.inShape() || this.flowers.some((k) => k !== 0)) return false;
    const { model } = this;
    if (model.spec.rings || model.spec.petals) return this.isSorted();
    const shown = new Int32Array(model.stickerCount).fill(-1);
    for (let i = 0; i < this.worldIds.length; i++) {
      const p = model.pieces[i];
      if (model.shapes[p.shape].bare) continue;
      const m = this.matrix(i);
      for (const [k, at] of model.shapes[p.shape].middles.entries()) {
        const slot = model.slotOf(mat3Vec(m, at));
        if (slot < 0) return false;
        shown[slot] = p.colors[k];
      }
    }
    return GROUP.some((_, g) => {
      const to = model.turnedSlots(g);
      for (let s = 0; s < shown.length; s++) if (shown[to[s]] !== model.slotColorAt(s)) return false;
      return true;
    });
  }

  /** Every sticker in the field of its own colour, wherever in it: all that can be asked of a ring, which looks alike at any stop. */
  private isSorted(): boolean {
    const { model } = this;
    const at: [Vec3, number][] = [];
    /** Pieces in parts of one colour throughout, and the parts' own fields. */
    const held: [number[], number][] = [];
    const parts = model.spec.petals?.whole ? model.axes.filter((x) => x.family === model.spec.petals!.family) : [];
    const inside = (i: number, cut: number) => (this.relation(i).inside[cut >> 5] & (1 << (cut & 31))) !== 0;
    for (let i = 0; i < this.worldIds.length; i++) {
      const p = model.pieces[i];
      if (model.shapes[p.shape].bare) continue;
      const m = this.matrix(i);
      const mine = parts.filter((x) => inside(i, x.cuts[0]));
      if (mine.length) held.push([mine.map((x) => model.fieldAt(x.a)), p.colors[0]]);
      else model.shapes[p.shape].middles.forEach((q, k) => at.push([mat3Vec(m, q), p.colors[k]]));
    }
    const { faces } = model.spec.solid;
    return GROUP.some((g) => {
      const to = faces.map((f) => model.fieldAt(mat3Vec(g, f.n)));
      return at.every(([p, c]) => model.fieldAt(p) === to[c]) && held.every(([fields, c]) => fields.includes(to[c]));
    });
  }
}

/**
 * What a turn does to the flowers, in sectors (one side of the flower's face), anticlockwise. The pins of a turning face
 * carry its own flower along and roll those of the faces round it the other way, one sector for every corner that goes by.
 * Museum photo 7315-02 shows just that after one turn of the yellow pentagon.
 */
export function flowerTurns(model: Model, turn: Turn): { readonly axis: number; readonly sectors: number }[] {
  if (!model.flowers) return [];
  const { sides, near } = model.flowers;
  const k = Math.round((turn.angle * sides[turn.axis]) / TAU);
  const own = { axis: turn.axis, sectors: k };
  return model.isFlower(turn.axis, turn.layer) ? [own] : [own, ...near[turn.axis].map((axis) => ({ axis, sectors: -k }))];
}

/** Whole steps in a full turn; a disc without symmetry of its own still has its half turn. */
export const stepsIn = (model: Model, axis: number, layer: number): number =>
  model.isFlower(axis, layer) ? model.flowers!.sides[axis] : Math.max(2, model.spec.families[model.axes[axis].family].order);

/** One number for an axis and a layer. */
export const grip = (axis: number, layer: number): number => axis * 4 + layer;
export const gripAxis = (g: number): number => g >> 2;
export const gripLayer = (g: number): number => g & 3;

export function invertTurn(model: Model, t: Turn): Turn {
  return { ...t, angle: -t.angle, rotId: model.table.intern(mat3Transpose(model.table.get(t.rotId))) };
}
