import { FACES, FACE_AXIS, type Face } from './geometry';
import type { Move } from './notation';

export function generateScramble(rng: () => number, count = 25): Move[] {
  const moves: Move[] = [];
  let lastAxis = -1;
  const amounts = [1, -1, 2, -2, 3, -3, 4] as const;
  for (let i = 0; i < count; i++) {
    const candidates = FACES.filter((f) => FACE_AXIS[f] !== lastAxis);
    const face: Face = candidates[Math.floor(rng() * candidates.length)];
    const amount = amounts[Math.floor(rng() * amounts.length)];
    moves.push({ face, amount });
    lastAxis = FACE_AXIS[face];
  }
  return moves;
}
