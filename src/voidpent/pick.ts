/**
 * Which face is under the pointer: where the ray first enters the dodecahedron. It is worked out on the
 * solid itself, not on the meshes, so a click into a hole turns the face the hole is in.
 */

import { type Vec3, dot } from '../puzzle/vec';
import { FACES, FACE_COUNT } from './geometry';

export interface Part {
  readonly face: number;
}

export function faceOnRay(origin: Vec3, dir: Vec3): number | null {
  let enter = -Infinity;
  let exit = Infinity;
  let face = -1;
  for (let f = 0; f < FACE_COUNT; f++) {
    const along = dot(FACES[f].n, dir);
    const gap = 1 - dot(FACES[f].n, origin);
    if (Math.abs(along) < 1e-12) {
      if (gap < 0) return null;
      continue;
    }
    const t = gap / along;
    if (along < 0) {
      if (t > enter) {
        enter = t;
        face = f;
      }
    } else exit = Math.min(exit, t);
  }
  return face >= 0 && enter <= exit && exit > 0 ? face : null;
}
