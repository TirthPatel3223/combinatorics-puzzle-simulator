/** Which turn does a click on a piece make? The face the clicked point lies on. */

import { type Vec3, dot, normalize } from '../puzzle/vec';
import { FACES, faceOfPoint } from './geometry';

export interface Part {
  /** The face whose layer the click turns. */
  readonly face: number;
}

/**
 * The face under a point of the surface (puzzle frame), or null for a point deep inside: through a hole
 * one sees the hollow's far wall, which is no face to turn.
 */
export function partAt(point: Vec3): Part | null {
  const face = faceOfPoint(normalize(point));
  return dot(FACES[face].n, point) > 0.9 ? { face } : null;
}
