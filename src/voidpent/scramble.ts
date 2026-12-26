/**
 * Scrambling: random face turns, played move by move from solved. Each turn is one of the 12 faces turned
 * one or two fifths either way. Two turns in a row never share an axis: opposite faces turn the two halves
 * of the same cut, so U D is (up to turning the whole puzzle) another U turn.
 */

import { SCRAMBLE } from './config';
import { FACE_COUNT, type Move, axisOf } from './geometry';

export type Rng = () => number;

const AMOUNTS = [1, -1, 2, -2] as const;

export function scrambleMoves(rng: Rng = Math.random, length: number = SCRAMBLE.moves): Move[] {
  const out: Move[] = [];
  let last = -1;
  for (let i = 0; i < length; i++) {
    let face: number;
    do face = Math.floor(rng() * FACE_COUNT);
    while (axisOf(face) === last);
    last = axisOf(face);
    out.push({ face, k: AMOUNTS[Math.floor(rng() * AMOUNTS.length)] });
  }
  return out;
}

/** A small seeded generator for tests and measurements. */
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
