/**
 * Scrambling: a run of random turns from solved, every one of them listed and played. No algorithms
 * are needed: nothing ever blocks, so random turns reach every position.
 *
 * Each turn picks one of the 8 corners, a depth and a direction, never about the same diagonal as the
 * turn before (those would commute, and could merge or cancel). Slice turns move few pieces, so it
 * takes a while to mix; tools/elite-skewb/mixing.py computes how far from uniformly random a few
 * pieces of each kind still are after a given number of turns, which is how the length was chosen.
 */

import { TIMING } from './config';
import { CORNERS, DEPTHS, type Move } from './geometry';

export type Rng = () => number;

/** The body diagonal (0-3) a corner turns about: opposite corners share one. */
export const diagonalOf = (corner: number): number => {
  const [x, y, z] = CORNERS[corner].vertex;
  const s = Math.sign(x);
  return (y * s > 0 ? 0 : 2) + (z * s > 0 ? 0 : 1);
};

export function scrambleMoves(rng: Rng = Math.random, count: number = TIMING.scrambleTurns): Move[] {
  const out: Move[] = [];
  let last = -1;
  while (out.length < count) {
    const corner = Math.floor(rng() * CORNERS.length);
    if (diagonalOf(corner) === last) continue;
    last = diagonalOf(corner);
    out.push({ corner, depth: DEPTHS[Math.floor(rng() * DEPTHS.length)], dir: rng() < 0.5 ? 1 : -1 });
  }
  return out;
}
