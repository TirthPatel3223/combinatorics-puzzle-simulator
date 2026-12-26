/** Which turn does a click make? The face of the solid that the pointer's ray meets first. */

import { type Vec3, dot } from '../puzzle/vec';
import { FACES } from './geometry';

export interface Part {
  /** The face whose layer the click turns. */
  readonly face: number;
}

/**
 * Where a ray (puzzle frame) enters the dodecahedron n·x ≤ 1: the face it enters by, or null if it
 * misses. Worked out from the twelve planes, so the 2000-odd meshes need not be searched.
 */
export function partOnRay(origin: Vec3, direction: Vec3): Part | null {
  let enter = -Infinity;
  let leave = Infinity;
  let face = -1;
  for (let f = 0; f < FACES.length; f++) {
    const speed = dot(FACES[f].n, direction);
    const room = 1 - dot(FACES[f].n, origin);
    if (Math.abs(speed) < 1e-12) {
      if (room < 0) return null;
      continue;
    }
    const t = room / speed;
    if (speed < 0) {
      if (t > enter) {
        enter = t;
        face = f;
      }
    } else leave = Math.min(leave, t);
  }
  return face >= 0 && enter <= leave && enter > 0 ? { face } : null;
}
