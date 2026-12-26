/** Which turn does a click on a piece make? The face the clicked sticker lies on, in the selected layer mode. */

import type { Vec3 } from '../puzzle/vec';
import { type Part, faceOfPoint } from './geometry';

export type LayerMode = 'face' | 'wide' | 'slice';

export const LAYER_RANGE: Readonly<Record<LayerMode, { readonly from: number; readonly to: number }>> = {
  face: { from: 1, to: 1 },
  wide: { from: 1, to: 2 },
  slice: { from: 2, to: 2 },
};

/** The part under a point of the surface (puzzle frame). */
export const partAt = (point: Vec3, mode: LayerMode = 'face'): Part => ({
  face: faceOfPoint(point),
  ...LAYER_RANGE[mode],
});
