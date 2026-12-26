/** Which turn does a click on a piece make? The face the clicked sticker lies on. */

import type { Vec3 } from '../puzzle/vec';
import { type Part, faceOfPoint } from './geometry';

/** The part under a point of the surface (puzzle frame). */
export const partAt = (point: Vec3): Part => ({ face: faceOfPoint(point), from: 1, to: 1 });
