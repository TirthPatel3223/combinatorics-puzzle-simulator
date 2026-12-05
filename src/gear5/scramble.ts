/**
 * Random scramble generator for Geared 5×5×5 (valid 180° geared turns X2, X2', X4).
 */

import { FACES } from './geometry';
import type { Move } from './notation';

const STEPS = [-1, 1, 2] as const;

export function generateScramble(length = 22, rng: () => number = Math.random): Move[] {
  const moves: Move[] = [];
  let lastFace = -1;
  for (let i = 0; i < length; i++) {
    let f = Math.floor(rng() * FACES.length);
    if (f === lastFace) f = (f + 1 + Math.floor(rng() * (FACES.length - 1))) % FACES.length;
    lastFace = f;
    const steps = STEPS[Math.floor(rng() * STEPS.length)]!;
    moves.push({ face: FACES[f]!, steps });
  }
  return moves;
}
