/**
 * Scrambling: a run of random turns from solved, every one of them listed and played. No algorithms
 * are needed: nothing ever blocks, so random turns reach every position.
 *
 * Each turn picks one of the 8 corners, one of the six depths and a direction, never about the same
 * diagonal as the turn before (those would commute, and could merge or cancel).
 * tools/dayan-7x7-skewb/mixing.py computes how far from uniformly random three pieces of each orbit
 * still are after a given number of turns: under 0.1% from 40 turns on, none left at 60, which is
 * the length used (the tips' own twists are mixed by the tip turns among them).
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
