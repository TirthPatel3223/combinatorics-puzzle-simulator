import { FACES, FACE_AXIS, type Axis, type Face } from './geometry';
import type { Gear3Model } from './model';
import type { Gear3Move } from './moves';

/**
 * Seeded scrambler for the Unified 3×3×3 Gear Family.
 *
 *  - All-geared puzzles (180°-only on all 6 faces): picks random turns on `U, R, F` (or all 6 faces,
 *    avoiding redundant consecutive turns on the same axis) with amounts ±2, ±4, +6 (1–3 half-turns)
 *    so the 41,472-state group is thoroughly mixed in 20 moves.
 *  - Extreme / Ultimate (U/D 90° free, R/L/F/B 180° geared): mixes 90° U/D turns and 180°/360° side
 *    turns across all 6 faces (28 moves) so corners, geared edges, equatorial edges, and base parities
 *    all scramble deeply.
 */
export function generateGear3Scramble(model: Gear3Model, rng: () => number): Gear3Move[] {
  const moves: Gear3Move[] = [];
  const count = model.spec.allGeared ? 20 : 28;
  let lastFace: Face | null = null;
  let lastAxis: Axis | null = null;

  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];

  for (let i = 0; i < count; i++) {
    // On all-geared puzzles, opposite faces (e.g. R & L) differ by a whole-cube rotation,
    // so avoid repeating the same axis consecutively. On Extreme/Ultimate, U & D are independent!
    const candidates = FACES.filter((f) => {
      if (f === lastFace) return false;
      if (model.spec.allGeared && FACE_AXIS[f] === lastAxis) return false;
      if (!model.spec.allGeared && !model.faceAllowsQuarter[f] && FACE_AXIS[f] === lastAxis) return false;
      return true;
    });
    const face = pick(candidates);
    const amount = model.faceAllowsQuarter[face]
      ? pick([1, -1, 2] as const)
      : pick([2, -2, 4, -4, 6] as const);
    moves.push({ face, amount });
    lastFace = face;
    lastAxis = FACE_AXIS[face];
  }
  return moves;
}
