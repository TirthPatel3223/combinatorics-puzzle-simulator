/** Where every piece is: one rotation about the mechanism's centre each, from its place in the solved shape. */

import { OrientationTable } from '../curvy/orient';
import { type Mat3, type Vec3, axisAngleMat3, cross, dot, length, mat3Mul, mat3Transpose, mat3Vec, scale, sub } from '../puzzle/vec';
import { type Model, depthIn } from './model';
import type { Grip } from './spec';
import type { Surf } from './surface';

/** A grip turned by a number of its steps, clockwise if positive. */
export interface Turn {
  readonly grip: number;
  /** On a layer that has only stops, which of them it is. */
  readonly steps: number;
  /** The angle to a stop, anticlockwise about the axis, in radians. NaN in an algorithm as written: see `settled`. */
  readonly angle?: number;
}

/** Where a layer can stop between plain turns: `along` is the angle in (0, 2π) in the direction asked for. */
export interface Stop {
  readonly turn: Turn;
  readonly angle: number;
}
/** 1 anticlockwise seen from outside, -1 clockwise. */
export type TurnDir = 1 | -1;

const EPS = 1e-3;

export const invertTurn = (t: Turn): Turn => ({ grip: t.grip, steps: -t.steps, ...(t.angle === undefined ? {} : { angle: -t.angle }) });
/** Counter-clockwise about the grip's axis, in radians. */
export const angleOf = (g: Grip, t: Pick<Turn, 'steps' | 'angle'>): number => t.angle ?? (-t.steps * g.degrees * Math.PI) / 180;
/** How many steps make a whole turn; 0 for an odd angle. */
export const stepsOf = (g: Grip): number => (g.odd || !g.degrees ? 0 : Math.round(360 / g.degrees));

/** The shortest way to say the same turn: -1 of 3 steps, not 2. */
export function reduce(g: Grip, steps: number): number {
  const n = stepsOf(g);
  if (!n) return steps;
  const k = ((steps % n) + n) % n;
  return 2 * k > n ? k - n : k;
}

const TAU = 2 * Math.PI;

/** Where a surface lies round an axis: how high, how far out and in which direction its middle is, and its size. A turned cut lies where its axis points. */
function markOf(s: Surf, axis: Vec3, m?: Mat3): { kind: string; h: number; l: number; r: number; at: number }[] {
  const c = s.kind === 'ball' ? s.c : s.kind === 'plane' ? s.n : s.kind === 'lathe' ? s.a : null;
  if (!c) return [];
  const p = m ? mat3Vec(m, c) : c;
  const h = dot(p, axis);
  const out = sub(p, scale(axis, h));
  const l = length(out);
  if (l < EPS) return [];
  const u: Vec3 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1];
  const e = cross(u, axis); // as long as axis × e, so the angle comes out right
  const mark = (v: Vec3, k: number) => ({ kind: s.kind, h: dot(v, axis), l, r: (s.kind === 'ball' ? s.r : s.kind === 'plane' ? s.d : s.kind === 'lathe' ? s.curve.reduce((a, p) => a + p[0] + 2 * p[1], 0) : 0) * k, at: Math.atan2(dot(v, cross(axis, e)), dot(v, e)) });
  // A plane is the same seen from both of its sides.
  return s.kind === 'plane' ? [mark(p, 1), mark(scale(p, -1), -1)] : [mark(p, 1)];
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

  private measure(g: Grip, piece: number, m = this.matrix(piece)): number {
    let isIn = false;
    let isOut = false;
    for (const p of this.model.pieces[piece].hull) {
      const q = mat3Vec(m, p);
      const least = depthIn(g, q);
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

  /** The rotation of a piece, by number: equal numbers, equal rotations. */
  orientation(piece: number): number {
    return this.at[piece];
  }

  /**
   * Where a layer can stop when turned one way, nearest first: every angle at which a cut of the turned pieces comes to lie
   * on a cut of a layer beside it and so frees that layer.
   */
  stops(grip: number, dir: TurnDir = 1): Stop[] {
    const { grips } = this.model.spec;
    const { axis } = grips[grip];
    const moving = this.members(grip);
    if (!moving?.length) return [];
    // Marks that tell where a cut is: the same marks at the same places, the same cut.
    const goals = grips.flatMap((g, h) => (h === grip ? [] : [g.region, ...(g.also ?? [])].flatMap((r) => r.flatMap(([s]) => markOf(s, axis)))));
    const angles: number[] = [];
    const seen = new Set<string>();
    for (const i of moving) {
      for (const [k, { s }] of this.model.pieces[i].cuts.entries()) {
        const own = this.model.spec.cuts.indexOf(s);
        // The cuts round a piece that was turned before the body was shaped are its own.
        const key = `${this.at[i]},${own < 0 ? `${i}.${k}` : own}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const from of markOf(s, axis, this.matrix(i))) {
          for (const to of goals) {
            if (from.kind !== to.kind || Math.abs(from.h - to.h) > EPS || Math.abs(from.l - to.l) > EPS || Math.abs(from.r - to.r) > EPS) continue;
            const t = (((dir * (to.at - from.at)) % TAU) + TAU) % TAU;
            if (t > EPS && t < TAU - EPS && !angles.some((a) => Math.abs(a - t) < 1e-5)) angles.push(t);
          }
        }
      }
    }
    const others = grips.flatMap((g, h) => (h !== grip && dot(g.axis, axis) < 0.9999 ? [h] : []));
    return angles.sort((a, b) => a - b).flatMap((angle) => {
      const turn: Turn = { grip, steps: -dir, angle: dir * angle };
      const next = this.clone();
      next.apply(turn);
      // It frees a layer that is not free just beside it as well.
      const beside = axisAngleMat3(axis, dir * (angle + 0.02));
      const frees = others.some((h) => next.canTurn(h) && moving.some((i) => !this.measure(grips[h], i, mat3Mul(beside, this.matrix(i)))));
      return frees ? [{ turn, angle }] : [];
    }).map((s, k) => ({ ...s, turn: { ...s.turn, steps: -dir * (k + 1) } }));
  }

  /** A turn as written, with the angle of its stop from here; null if it is blocked or there is no such stop. */
  settled(t: Turn): Turn | null {
    if (!this.canTurn(t.grip)) return null;
    if (t.angle === undefined || !Number.isNaN(t.angle)) return t;
    return this.stops(t.grip, t.steps > 0 ? -1 : 1)[Math.abs(t.steps) - 1]?.turn ?? null;
  }

  /** Makes a turn. False, and nothing changed, if it is blocked. */
  apply(t: Turn): boolean {
    const ids = this.members(t.grip);
    if (!ids) return false;
    const g = this.model.spec.grips[t.grip];
    const by = this.table.intern(axisAngleMat3(g.axis, angleOf(g, t)));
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
