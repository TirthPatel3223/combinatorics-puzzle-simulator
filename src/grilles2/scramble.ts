/**
 * Scrambling: a run of random turns from solved, every one of them listed and played.
 *
 * The turns are the 12 face turns and the 32 corner turns (both depths, both directions). A turn is never
 * the same face or corner as the one before it (those could merge or cancel). Every turn is legal from any
 * position, so a random run is a real scramble: it moves every piece.
 */

import { TIMING } from './config';
import { ALL_MOVES, type Move } from './geometry';

export type Rng = () => number;

const axisKey = (m: Move): string => (m.kind === 'face' ? m.face : `c${m.corner}`);

/** Random turns, never the same face or corner twice running. */
export function scrambleMoves(rng: Rng = Math.random, count: number = TIMING.scrambleTurns): Move[] {
  const out: Move[] = [];
  let last = '';
  while (out.length < count) {
    const m = ALL_MOVES[Math.floor(rng() * ALL_MOVES.length)];
    if (axisKey(m) === last) continue;
    last = axisKey(m);
    out.push(m);
  }
  return out;
}
