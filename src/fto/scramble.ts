/**
 * Scrambling: random outer face turns from solved, listed in lines of 10.
 *
 * A face never repeats consecutively (A A = A'), and A B A is skipped when A and B are opposite
 * faces (they commute, so A B A = A' B). Nothing blocks; tools/fto/mixing.gen.ts verifies that
 * 30 moves saturate corners, edges and both centre orbits.
 */

import { TIMING } from './config';
import { FACE_COUNT, type Move, opposite } from './geometry';

export type Rng = () => number;

export const MOVES_PER_LINE = 10;

export function scrambleLines(rng: Rng = Math.random, lines: number = TIMING.scrambleLines): Move[][] {
  const out: Move[][] = [];
  let last = -1;
  let before = -1;
  for (let l = 0; l < lines; l++) {
    const line: Move[] = [];
    for (let j = 0; j < MOVES_PER_LINE; j++) {
      let face: number;
      do face = Math.floor(rng() * FACE_COUNT);
      while (face === last || (face === before && opposite(face) === last));
      line.push({ face, from: 1, to: 1, k: rng() < 0.5 ? 1 : -1 });
      before = last;
      last = face;
    }
    out.push(line);
  }
  return out;
}

export const scrambleMoves = (rng: Rng = Math.random, lines?: number): Move[] => scrambleLines(rng, lines).flat();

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
