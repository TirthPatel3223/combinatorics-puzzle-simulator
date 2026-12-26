/**
 * Scrambling: a run of random turns from solved, every one of them listed and played. Nothing ever blocks,
 * so random turns reach every position. Each turn picks one of the 8 corners and a direction, never
 * about the same diagonal as the turn before (those would merge or cancel). Turning an end of a diagonal
 * also spins that diagonal's gear, so the gears get mixed by the same turns.
 */

import { TIMING } from './config';
import { CORNERS, type Move } from './geometry';

export type Rng = () => number;

export function scrambleMoves(rng: Rng = Math.random, count: number = TIMING.scrambleTurns): Move[] {
  const out: Move[] = [];
  let last = -1;
  while (out.length < count) {
    const corner = Math.floor(rng() * CORNERS.length);
    if (CORNERS[corner].diagonal === last) continue;
    last = CORNERS[corner].diagonal;
    out.push({ corner, dir: rng() < 0.5 ? 1 : -1 });
  }
  return out;
}
