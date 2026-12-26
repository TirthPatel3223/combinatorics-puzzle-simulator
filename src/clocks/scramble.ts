/**
 * Scrambles. Turns with fixed pins add up in any order, so a scramble is a sum of trains, each times a number of hours. If the
 * trains form a basis of everything that can move, and every number of hours from 0 to 11 is equally likely, then every position
 * is exactly equally likely. So each turn here uses a train that is independent of the ones before it, until none is left. The
 * competition scramble of the ordinary clock does the same with 14 fixed settings of the pins.
 */

import { FLIP, pushMoves, turnMove, wcaMove } from './notation';
import type { ClockSpec } from './spec';
import { Clock, type Move, type Train } from './state';

type Rng = () => number;

/**
 * Dials whose only pin also touches a wheel (the sides of the corner triangles of Clock-21). Whichever way that pin stands, the
 * wheel turns the front or the back of such a dial, so its two faces always add up to the wheel: one of them is not free.
 */
export const tiedDials = (spec: ClockSpec): number[] =>
  spec.dials.flatMap((_, d) => {
    const pins = spec.mesh.filter((m) => m.includes(d));
    return !spec.wheels.includes(d) && pins.length === 1 && pins[0].some((e) => spec.wheels.includes(e)) ? [d] : [];
  });

/** How many of the faces can be set freely: a wheel's two faces count once, and a tied dial's too. */
export const independentDials = (spec: ClockSpec): number => 2 * spec.dials.length - spec.wheels.length - tiedDials(spec).length;

/** The faces a train turns, a wheel counted once. */
export function vectorOf(spec: ClockSpec, { front, back }: Train): Uint8Array {
  const D = spec.dials.length;
  const v = new Uint8Array(2 * D);
  for (const d of front) v[d] = 1;
  for (const d of back) if (!spec.wheels.includes(d)) v[D + d] = 1;
  return v;
}

/** Vectors that are independent mod 2 and mod 3, and so mod 12. */
export class Basis {
  private readonly rows = [2, 3].map((p) => ({ p, at: new Map<number, Uint8Array>() }));

  get size(): number {
    return Math.min(...this.rows.map((r) => r.at.size));
  }

  /** Adds v if it is independent of the others in both; otherwise changes nothing. */
  add(v: Uint8Array): boolean {
    const left: { at: Map<number, Uint8Array>; pivot: number; r: Uint8Array }[] = [];
    for (const { p, at } of this.rows) {
      const r = Uint8Array.from(v, (x) => x % p);
      let pivot = -1;
      for (let i = 0; i < r.length; i++) {
        if (!r[i]) continue;
        const row = at.get(i);
        if (!row) {
          if (pivot < 0) pivot = i;
          continue;
        }
        // Rows start with a one.
        const k = p - r[i];
        for (let j = i; j < r.length; j++) r[j] = (r[j] + k * row[j]) % p;
      }
      if (pivot < 0) return false;
      // 1 and 2 are their own inverses mod 3.
      const k = r[pivot];
      left.push({ at, pivot, r: r.map((x) => (x * k) % p) });
    }
    for (const { at, pivot, r } of left) at.set(pivot, r);
    return true;
  }
}

/** -5 … 6, all equally likely. */
const anyHours = (rng: Rng) => Math.floor(rng() * 12) - 5;

const WCA_ORDER = ['UR', 'DR', 'DL', 'UL', 'U', 'R', 'D', 'L', 'ALL', 'y2', 'U', 'R', 'D', 'L', 'ALL'];

export function scramble(spec: ClockSpec, rng: Rng = Math.random): Move[] {
  const clock = Clock.solved(spec);
  const moves: Move[] = [];
  const play = (m: Move) => {
    clock.play(m);
    moves.push(m);
  };
  if (spec.wca) {
    for (const name of WCA_ORDER) play(name === 'y2' ? FLIP : wcaMove(clock, name, anyHours(rng)));
    return moves;
  }
  const P = spec.pins.length;
  const basis = new Basis();
  const goal = independentDials(spec);
  // Pins as they stand for the next turn; a turn by no hours is left out, and its pushes go into the next one.
  const next = clock.clone();
  while (basis.size < goal) {
    let push: number[] = [];
    let wheel = 0;
    for (let tries = 0; ; tries++) {
      if (tries > 20000) throw new Error(`${spec.id}: no independent turn left`);
      // One pin if that is enough, more the longer it takes.
      const many = 1 + Math.floor(tries / 40);
      push = many > P / 2 ? spec.pins.flatMap((_, p) => (rng() < 0.5 ? [p] : [])) : [...new Set(Array.from({ length: many }, () => Math.floor(rng() * P)))];
      wheel = Math.floor(rng() * spec.wheels.length);
      next.apply({ push });
      if (basis.add(vectorOf(spec, next.train(wheel)))) break;
      next.apply({ push });
    }
    const hours = anyHours(rng);
    if (!hours) continue;
    pushMoves(clock, clock.up.flatMap((u, p) => (u !== next.up[p] ? [p] : []))).forEach(play);
    play(turnMove(clock, wheel, hours));
  }
  return moves;
}
