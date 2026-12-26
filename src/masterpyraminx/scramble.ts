/**
 * Random-move scrambles from solved, in csTimer's move set: two- and three-layer turns (U, Uw, ...),
 * then a random twist of each tip. A vertex's turns commute among themselves, so a run of turns at one
 * vertex names each of them once, the two-layer one first: nothing in a scramble cancels or could be
 * written shorter. All the moves are played from solved.
 */

import type { Move } from './geometry';

export type Rng = () => number;

/** Layer turns in a scramble; past this the mixing measures stop rising (tools/master-pyraminx/mixing.gen.ts). */
export const SCRAMBLE_LAYER_MOVES = 30;

export function scrambleMoves(rng: Rng = Math.random, length = SCRAMBLE_LAYER_MOVES): Move[] {
  const moves: Move[] = [];
  let last = { v: -1, to: 0 };
  while (moves.length < length) {
    const v = Math.floor(rng() * 4);
    const to = 2 + Math.floor(rng() * 2);
    const k = rng() < 0.5 ? 1 : -1;
    if (v === last.v && to <= last.to) continue;
    last = { v, to };
    moves.push({ v, from: 1, to, k });
  }
  for (let v = 0; v < 4; v++) {
    const twist = Math.floor(rng() * 3);
    if (twist) moves.push({ v, from: 1, to: 1, k: twist === 1 ? 1 : -1 });
  }
  return moves;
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
