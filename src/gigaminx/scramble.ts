/**
 * Scrambling: csTimer's Gigaminx scramble (cs0x7f/cstimer, src/js/scramble/utilscramble.js,
 * `gigascramble`), played move by move from solved. Each line is ten Pochmann moves, alternately R or r
 * and D or d (each picked at random), each turned +, ++, - or -- at random, and then a y turn of the
 * whole puzzle (y, y2, y' or y2'). Every move is listed and played. Nothing ever blocks, so no search
 * is needed; tools/gigaminx/mixing.gen.ts measures how far it mixes and sets the number of lines.
 */

import { TIMING } from './config';
import { MASK, type Move, faceIndex } from './geometry';

export type Rng = () => number;

const U = faceIndex('U');
const L = faceIndex('L');

export const MOVES_PER_LINE = 10;

const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];

export function scrambleLines(rng: Rng = Math.random, lines: number = TIMING.scrambleLines): Move[][] {
  const out: Move[][] = [];
  for (let l = 0; l < lines; l++) {
    const line: Move[] = [];
    for (let j = 0; j < MOVES_PER_LINE; j++) {
      // csTimer: "Rr".charAt(rn(2)) / "Dd".charAt(rn(2)), then one of "+ ", "++", "- ", "--"
      const mask = rng() < 0.5 ? MASK.pochmann : MASK.pochmannWide;
      const k = pick(rng, [-1, -2, 1, 2]);
      line.push({ face: j % 2 === 0 ? L : U, k, mask });
    }
    // csTimer: "y" + one of "", "2", "'", "2'"
    line.push({ face: U, k: pick(rng, [1, 2, -1, -2]), mask: MASK.all });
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
