/** Which turn does a click on a piece make? The face the clicked sticker lies on. */

import { type Vec3, normalize } from '../puzzle/vec';
import { faceOfPoint } from './geometry';

export interface Part {
  /** The face whose layer the click turns. */
  readonly face: number;
}

/** The face under a point of the surface (puzzle frame). */
export const partAt = (point: Vec3): Part => ({ face: faceOfPoint(normalize(point)) });
