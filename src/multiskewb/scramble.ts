/**
 * Scrambling: a run of random turns from solved, every one of them listed and played.
 *
 * Each turn picks one of the 8 corners and a direction. tools/multiskewb/mixing.py computes how far
 * from uniformly random the slowest kinds of piece still are after a given number of turns, which is
 * how the length was chosen.
 */

import { TIMING } from './config';
import { CORNERS, type Move } from './geometry';

export type Rng = () => number;

/** Random turns, never the same corner twice running (those could merge or cancel). */
export function scrambleMoves(rng: Rng = Math.random, count: number = TIMING.scrambleTurns): Move[] {
  const out: Move[] = [];
  let last = -1;
  while (out.length < count) {
    const corner = Math.floor(rng() * CORNERS.length);
    if (corner === last) continue;
    last = corner;
    out.push({ corner, dir: rng() < 0.5 ? 1 : -1 });
  }
  return out;
}
