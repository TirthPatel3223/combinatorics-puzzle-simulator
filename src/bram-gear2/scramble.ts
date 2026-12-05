/**
 * Random scramble generator for Bram & Oskar Gear 2×2 / Gear 2×2 Plus.
 * Alternates geared U/D quarter & half turns with 180° side flips (R2, L2, F2, B2).
 */

import type { Move } from './notation';

const GEARED_FACES = ['U', 'D'] as const;
const SIDE_FACES = ['R', 'L', 'F', 'B'] as const;
const GEARED_AMOUNTS = [-2, -1, 1, 2] as const;

export function generateScramble(length = 18, rng: () => number = Math.random): Move[] {
  const moves: Move[] = [];
  let needGeared = rng() < 0.5;
  let lastSide = -1;
  for (let i = 0; i < length; i++) {
    if (needGeared) {
      const face = GEARED_FACES[Math.floor(rng() * GEARED_FACES.length)]!;
      const amount = GEARED_AMOUNTS[Math.floor(rng() * GEARED_AMOUNTS.length)]!;
      moves.push({ face, amount });
    } else {
      let s = Math.floor(rng() * SIDE_FACES.length);
      if (s === lastSide) s = (s + 1 + Math.floor(rng() * (SIDE_FACES.length - 1))) % SIDE_FACES.length;
      lastSide = s;
      moves.push({ face: SIDE_FACES[s]!, amount: 2 });
    }
    needGeared = !needGeared;
  }
  return moves;
}
