/**
 * How a clock moves. Inside there are two layers of gears, front and back. A pin carries one gear: pushed out at the front it
 * meshes with the front dials around it, pushed out at the back with the back dials. A dial's front and back turn separately,
 * except on a wheel, whose two faces are one part. Turning a wheel turns everything that is joined to it through gears.
 *
 * Dials that share a pin turn the same way and by the same angle, so a train of gears can never lock, and pins turn the other
 * way. All angles are kept in hours, clockwise seen from the FRONT, for the back faces too: on the back that reads backwards.
 */

import type { ClockSpec } from './spec';

/** One thing done to the clock. `hours` is clockwise seen from the front. */
export type Step = { readonly push: readonly number[] } | { readonly wheel: number; readonly hours: number } | { readonly flip: true };

/** A named move; it can take more than one step (UR3+ sets the pins and turns a wheel). */
export interface Move {
  readonly name: string;
  readonly steps: readonly Step[];
}

export const invertMove = ({ name, steps }: Move): Move => ({
  name,
  steps: [...steps].reverse().map((s) => ('wheel' in s ? { wheel: s.wheel, hours: -s.hours } : s)),
});

/** What turns together. */
export interface Train {
  readonly front: ReadonlySet<number>;
  readonly back: ReadonlySet<number>;
  readonly pins: ReadonlySet<number>;
}

const mod12 = (h: number) => ((h % 12) + 12) % 12;

export class Clock {
  private readonly pinsOf: readonly (readonly number[])[];
  private readonly isWheel: ReadonlySet<number>;

  private constructor(
    readonly spec: ClockSpec,
    readonly front: number[],
    readonly back: number[],
    /** Whether a pin is out at the front. */
    readonly up: boolean[],
    /** How far each pin has turned, in hours of the dials. */
    readonly pinTurn: number[],
    /** Whether the back is towards the viewer. */
    public flipped: boolean,
  ) {
    this.isWheel = new Set(spec.wheels);
    this.pinsOf = spec.dials.map((_, d) => spec.mesh.flatMap((m, p) => (m.includes(d) ? [p] : [])));
  }

  /** Every hand at twelve, every pin out at the front. */
  static solved(spec: ClockSpec): Clock {
    const zero = (n: number) => new Array<number>(n).fill(0);
    return new Clock(spec, zero(spec.dials.length), zero(spec.dials.length), spec.pins.map(() => true), zero(spec.pins.length), false);
  }

  clone(): Clock {
    return new Clock(this.spec, [...this.front], [...this.back], [...this.up], [...this.pinTurn], this.flipped);
  }

  /** Everything that turns with a wheel (an index into spec.wheels) as the pins are now. */
  train(wheel: number): Train {
    const front = new Set<number>();
    const back = new Set<number>();
    const pins = new Set<number>();
    const todo: [dial: number, atFront: boolean][] = [];
    const visit = (d: number, atFront: boolean) => {
      const seen = atFront ? front : back;
      if (seen.has(d)) return;
      seen.add(d);
      todo.push([d, atFront]);
      if (this.isWheel.has(d)) visit(d, !atFront);
    };
    visit(this.spec.wheels[wheel], true);
    for (let next = todo.pop(); next; next = todo.pop()) {
      const [d, atFront] = next;
      for (const p of this.pinsOf[d]) {
        if (this.up[p] !== atFront || pins.has(p)) continue;
        pins.add(p);
        for (const e of this.spec.mesh[p]) visit(e, atFront);
      }
    }
    return { front, back, pins };
  }

  apply(step: Step): void {
    if ('push' in step) for (const p of step.push) this.up[p] = !this.up[p];
    else if ('flip' in step) this.flipped = !this.flipped;
    else {
      const t = this.train(step.wheel);
      for (const d of t.front) this.front[d] = mod12(this.front[d] + step.hours);
      for (const d of t.back) this.back[d] = mod12(this.back[d] + step.hours);
      for (const p of t.pins) this.pinTurn[p] -= step.hours;
    }
  }

  play(move: Move): void {
    move.steps.forEach((s) => this.apply(s));
  }

  /** Every hand at twelve, or the whole maze line joined up. The pins may stand as they like. */
  isSolved(): boolean {
    return this.faceSolved(this.front) && this.faceSolved(this.back);
  }

  faceSolved(face: readonly number[]): boolean {
    const free = halfTurnDials(this.spec);
    return face.every((h, d) => h === 0 || (h === 6 && free.has(d)));
  }
}

const cache = new WeakMap<ClockSpec, ReadonlySet<number>>();
/** Maze dials with a straight piece of the line, which looks the same after half a turn. */
export function halfTurnDials(spec: ClockSpec): ReadonlySet<number> {
  let s = cache.get(spec);
  if (!s) {
    const { maze = [], dials } = spec;
    s = new Set(maze.filter((d, i) => {
      if (!i || i === maze.length - 1) return false;
      const [a, b] = [dials[maze[i - 1]], dials[maze[i + 1]]];
      return Math.hypot(a[0] + b[0] - 2 * dials[d][0], a[1] + b[1] - 2 * dials[d][1]) < 1e-6;
    }));
    cache.set(spec, s);
  }
  return s;
}
