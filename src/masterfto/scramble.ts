/**
 * Scrambling: random outer face turns (U..BL) and 2-layer wide turns (Uw, Fw, Rw, Lw) from solved,
 * listed in lines of 10.
 *
 * Turns about the same axis commute, so a run along one axis never repeats the same face/depth
 * (nor two wide turns on the same axis). Wide turns are limited to the four canonical axes {U, F, R, L}
 * just as 4x4x4 WCA scrambles restrict wide turns to {R, U, F}.
 * tools/master-fto/mixing.gen.ts verifies that 50 moves saturate corners, both edge orbits, and
 * all centre orbits (tip, wing, mid).
 */

import { TIMING } from './config';
import { FACE_COUNT, type Move, axisOf } from './geometry';

export type Rng = () => number;

export const MOVES_PER_LINE = 10;

const POOL: readonly { readonly face: number; readonly from: number; readonly to: number }[] = [
  ...Array.from({ length: FACE_COUNT }, (_, face) => ({ face, from: 1, to: 1 })),
  // 2-layer wide turns on the four opposite-face axes {U, F, R, L}
  { face: 0, from: 1, to: 2 },
  { face: 1, from: 1, to: 2 },
  { face: 2, from: 1, to: 2 },
  { face: 3, from: 1, to: 2 },
];

export function scrambleLines(rng: Rng = Math.random, lines: number = TIMING.scrambleLines): Move[][] {
  const out: Move[][] = [];
  let axis = -1;
  let used = new Set<string>();
  for (let l = 0; l < lines; l++) {
    const line: Move[] = [];
    for (let j = 0; j < MOVES_PER_LINE; j++) {
      let pick: (typeof POOL)[number];
      let tag: string;
      do {
        pick = POOL[Math.floor(rng() * POOL.length)];
        tag = `${pick.face}:${pick.from}-${pick.to}`;
      } while (axisOf(pick.face) === axis && used.has(tag));
      if (axisOf(pick.face) !== axis) {
        axis = axisOf(pick.face);
        used = new Set();
      }
      used.add(tag);
      line.push({ ...pick, k: rng() < 0.5 ? 1 : -1 });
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
