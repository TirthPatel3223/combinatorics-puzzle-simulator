/**
 * Random-state scrambles, the way the WCA's scramble program (TNoodle) makes them: pick one of the
 * 933,120 positions at random, at least 6 turns from solved, find 11 layer turns that lead to it, and
 * add a random twist to each tip. Tips that come out untwisted add no move, so a scramble has 11 to 15
 * moves. All of them are played from solved.
 */

import { type Move, invertMove } from './geometry';
import { LAYER_MOVES, tables } from './solver';

export type Rng = () => number;

export const SCRAMBLE_LAYER_MOVES = 11;
export const MIN_DISTANCE = 6;

/**
 * Exactly `length` layer turns that solve `position`, never the same vertex twice running, or null.
 * Depth-first in a random order, cut off as soon as the turns left cannot reach solved.
 */
function solveExactly(position: number, length: number, rng: Rng): Move[] | null {
  const { next, depth } = tables();
  const path: number[] = [];
  const search = (p: number, left: number, last: number): boolean => {
    if (left === 0) return p === 0;
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 7; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const m of order) {
      if (m >> 1 === last) continue;
      const q = next(p, m);
      if (depth[q] > left - 1) continue;
      path.push(m);
      if (search(q, left - 1, m >> 1)) return true;
      path.pop();
    }
    return false;
  };
  return search(position, length, -1) ? path.map((m) => LAYER_MOVES[m]) : null;
}

export function scrambleMoves(rng: Rng = Math.random): Move[] {
  const { depth, reachable } = tables();
  let layers: Move[] | null = null;
  while (!layers) {
    const position = reachable[Math.floor(rng() * reachable.length)];
    if (depth[position] < MIN_DISTANCE) continue;
    const solution = solveExactly(position, SCRAMBLE_LAYER_MOVES, rng);
    // the turns that solve a position, undone, lead to it
    if (solution) layers = solution.reverse().map(invertMove);
  }
  const tips: Move[] = [];
  for (let v = 0; v < 4; v++) {
    const twist = Math.floor(rng() * 3);
    if (twist) tips.push({ v, tip: true, k: twist === 1 ? 1 : -1 });
  }
  return [...layers, ...tips];
}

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
