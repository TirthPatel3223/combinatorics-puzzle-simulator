/**
 * Uniform random scramble generator for Meffert's Gear Shift.
 *
 * Since all 6 face turns commute and span the entire reachable subgroup (1,280,000 states,
 * God's number = 4 moves per Jaap Scherphuis), a non-repeating sequence of 10–14 pull-spin moves
 * with varied tooth steps (1..4 in either sign) thoroughly scrambles both the 8-tooth and 5-tooth
 * cycles while animating cleanly in a couple of seconds.
 */

import { FACES } from './geometry';
import type { Move } from './notation';

const AMOUNTS = [-4, -3, -2, -1, 1, 2, 3, 4] as const;

export function generateScramble(length = 10, rng: () => number = Math.random): Move[] {
  const moves: Move[] = [];
  let lastFace = -1;
  for (let i = 0; i < length; i++) {
    let f = Math.floor(rng() * FACES.length);
    if (f === lastFace) f = (f + 1 + Math.floor(rng() * (FACES.length - 1))) % FACES.length;
    lastFace = f;
    const amount = AMOUNTS[Math.floor(rng() * AMOUNTS.length)]!;
    moves.push({ target: FACES[f]!, amount });
  }
  return moves;
}
