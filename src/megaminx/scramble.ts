/**
 * Scrambling: the WCA's official Megaminx scramble (Stefan Pochmann's notation, in use since 2008) played
 * move by move from solved: 7 lines, each five pairs "R±± D±±" and then U or U'. That is 77 turns, all
 * listed and all played. Nothing ever blocks, so no search is needed; tests/megaminx/scramble.test.ts
 * measures how far it mixes (every piece off its home slot, every orbit touched).
 */

import { TIMING } from './config';
import { type Move, faceIndex } from './geometry';

export type Rng = () => number;

const U = faceIndex('U');
const L = faceIndex('L');

export const PAIRS_PER_LINE = 5;

export function scrambleLines(rng: Rng = Math.random, lines: number = TIMING.scrambleLines): Move[][] {
  const sign = () => (rng() < 0.5 ? 2 : -2);
  const out: Move[][] = [];
  for (let l = 0; l < lines; l++) {
    const line: Move[] = [];
    for (let i = 0; i < PAIRS_PER_LINE; i++) {
      line.push({ face: L, k: sign(), bulk: true }, { face: U, k: sign(), bulk: true });
    }
    line.push({ face: U, k: rng() < 0.5 ? 1 : -1, bulk: false });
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
