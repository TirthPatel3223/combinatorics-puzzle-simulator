/**
 * Scrambling: random 2-layer corner turns (U R F L B D, 90°/180°/-90°) from solved, followed by
 * random twists of the 6 tips (u r f l b d). Avoids repeating the same vertex or redundant opposite-axis
 * A B A runs.
 */

import { TIMING } from './config';
import { type Move, type Quarter, VERTEX_COUNT, oppositeVertex } from './geometry';

export type Rng = () => number;

export const MOVES_PER_LINE = 10;

const QUARTERS: readonly Quarter[] = [1, -1, 2];

export function scrambleLines(rng: Rng = Math.random, lines: number = TIMING.scrambleLines): Move[][] {
  const out: Move[][] = [];
  let last = -1;
  let before = -1;
  for (let l = 0; l < lines; l++) {
    const line: Move[] = [];
    for (let j = 0; j < MOVES_PER_LINE; j++) {
      let v: number;
      do v = Math.floor(rng() * VERTEX_COUNT);
      while (v === last || (v === before && oppositeVertex(v) === last));
      const k = QUARTERS[Math.floor(rng() * QUARTERS.length)];
      line.push({ v, from: 1, to: 2, k });
      before = last;
      last = v;
    }
    out.push(line);
  }
  const tips: Move[] = [];
  for (let v = 0; v < VERTEX_COUNT; v++) {
    const q = Math.floor(rng() * 4);
    if (q) tips.push({ v, from: 1, to: 1, k: q === 1 ? 1 : q === 2 ? 2 : -1 });
  }
  if (tips.length) out.push(tips);
  return out;
}

export const scrambleMoves = (rng: Rng = Math.random, lines?: number): Move[] => scrambleLines(rng, lines).flat();

/** A small seeded generator for tests and reproducible scrambles. */
export function seeded(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}
