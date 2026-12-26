/**
 * Which turn does a click make? In Auto mode, the vertex nearest the point and layers 1..to
 * (tip alone, two layers, or three layers). Or use explicit mode (2-layer, wide, 2-slice, 3-slice).
 */

import type { Vec3 } from '../puzzle/vec';
import { type Part, layerOf, vertexOfPoint } from './geometry';

export type LayerMode = 'auto' | 'corner' | 'wide' | 'slice2' | 'slice3';

export const LAYER_RANGE: Readonly<Record<Exclude<LayerMode, 'auto'>, { readonly from: number; readonly to: number }>> = {
  corner: { from: 1, to: 2 },
  wide: { from: 1, to: 3 },
  slice2: { from: 2, to: 2 },
  slice3: { from: 3, to: 3 },
};

export function partAt(point: Vec3, mode: LayerMode = 'auto'): Part {
  const v = vertexOfPoint(point);
  if (mode !== 'auto') return { v, ...LAYER_RANGE[mode] };
  return { v, from: 1, to: Math.min(3, layerOf(point, v)) };
}
