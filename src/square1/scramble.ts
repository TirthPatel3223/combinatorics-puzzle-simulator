/**
 * Random-state scrambles, as WCA regulation 4b3 asks: every position with a free slice is equally
 * likely, and the position takes at least 11 moves to solve (4b3d), counting each `(x,y)` and `/`.
 * The 11 is checked against our solver's length, which is not always the shortest possible, but
 * positions that near to solved are far rarer than one in a thousand.
 */

import { formatSequence, mergeMoves } from './notation';
import { type Random, randomState, solve } from './solver';
import { type Move, invertMove } from './state';

export const MIN_MOVES = 11;

export interface Scramble {
  readonly moves: readonly Move[];
  readonly text: string;
}

export function generateScramble(random: Random = Math.random): Scramble {
  for (;;) {
    const state = randomState(random);
    const moves = mergeMoves([...solve(state, { random })].reverse().map(invertMove));
    if (moves.length < MIN_MOVES) continue;
    return { moves, text: formatSequence(moves) };
  }
}
