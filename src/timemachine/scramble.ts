/**
 * A scramble is a list of real moves from the solved puzzle, every one of which is played: layer turns
 * mix the 2x2 and carry half rings between wheels, dial turns slide the rings round so that the next
 * layer turn takes different sectors with it.
 */

import { FACES, type Face } from './geometry';
import { type Move, TimeMachineState, dial, turn } from './state';
import { formatSequence } from './notation';

export type Random = () => number;

/** Moves in a scramble, found by `tools`-style measurement in tests/timemachine/scramble.test.ts. */
export const SCRAMBLE_LENGTH = 40;

export interface Scramble {
  readonly moves: readonly Move[];
  readonly text: string;
}

export function generateScramble(random: Random = Math.random, length = SCRAMBLE_LENGTH): Scramble {
  const moves: Move[] = [];
  let lastTurn: Face | -1 = -1;
  let lastDial: Face | -1 = -1;
  while (moves.length < length) {
    // A dial turn only matters before a layer turn, and a layer turn only mixes if it follows
    // something different: alternate roughly two layer turns to one dial turn.
    if (random() < 0.62) {
      let f: Face;
      do f = FACES[Math.floor(random() * 6)]; while (f === lastTurn);
      lastTurn = f;
      moves.push(turn(f, 1 + Math.floor(random() * 3)));
    } else {
      let f: Face;
      do f = FACES[Math.floor(random() * 6)]; while (f === lastDial);
      lastDial = f;
      const k = 1 + Math.floor(random() * 6); // 1 to 6 sectors
      moves.push(dial(f, random() < 0.5 ? k : -k));
    }
  }
  return { moves, text: formatSequence(moves) };
}

/** The position a scramble makes from solved. */
export function applyScramble(s: Scramble): TimeMachineState {
  const st = TimeMachineState.solved();
  for (const m of s.moves) st.apply(m);
  return st;
}
