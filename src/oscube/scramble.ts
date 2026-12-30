/**
 * A scramble is a list of real turns from the solved cube, all of them played. Nothing on this cube is ever blocked, so
 * random turns mix it; two turns in a row are never about the same axis, because on a 2x2x2 the second would add nothing new.
 */

import { type Face, type Move, OsCubeState, TILES, turn } from './state';

export type Random = () => number;

/** Beyond this the tiles and the colours are mixed as well as they ever will be (tests/oscube/scramble.test.ts). */
export const SCRAMBLE_LENGTH = 20;
/** A scramble leaves at least this many tiles in, and as many out: neither solution is close by. */
const LEAST = 6;

export function applyMoves(moves: readonly Move[]): OsCubeState {
  const state = OsCubeState.solved();
  for (const m of moves) state.apply(m);
  return state;
}

export function randomTurns(random: Random, length: number): Move[] {
  const moves: Move[] = [];
  let axis = -1;
  while (moves.length < length) {
    let face: number;
    do face = Math.floor(random() * 6); while (face >> 1 === axis);
    axis = face >> 1;
    moves.push(turn(face as Face, 1 + Math.floor(random() * 3)));
  }
  return moves;
}

export function generateScramble(random: Random = Math.random, length = SCRAMBLE_LENGTH): Move[] {
  for (;;) {
    const moves = randomTurns(random, length);
    const out = applyMoves(moves).raisedCount();
    if (out >= LEAST && out <= TILES - LEAST) return moves;
  }
}
