/**
 * Scrambling: a long run of random turns from solved, every one of them listed and played.
 *
 * A turn 3-cycles three pieces in each of three orbits and twists one corner, so this puzzle mixes
 * slowly. The distance from a uniformly random position, computed exactly for up to four pieces of an
 * orbit at a time (tools/bubbloid445/mixing.py):
 *
 *     turns             20      60     120     160     200     300
 *     4 of the 14      33%    4.8%    0.30%   0.05%  0.007%     ~0
 *     4 of the 8       19%   0.25%       ~0      ~0      ~0     ~0
 *     8 corners       0.8%      ~0       ~0      ~0      ~0     ~0
 *
 * Hence 200 turns. All 3^8 · (8!/2)^2 · (14!/2)^2 ≈ 5.1 × 10^33 positions are reachable.
 */

import { TIMING } from './config';
import { CORNERS, type Move } from './geometry';

export type Rng = () => number;

/** Random turns, never the same corner twice running (that would only merge into one turn). */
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
