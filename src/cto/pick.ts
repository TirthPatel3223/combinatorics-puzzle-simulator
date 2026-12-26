/**
 * Which turn does a click make? The vertex nearest the point: its tip when the point is on the tip
 * (or when Tip mode is selected), otherwise the 2-layer corner turn (or 2nd-ring slice in Slice mode).
 */

import { type Vec3, dot } from '../puzzle/vec';
import { CUT_OUTER, type Part, VERTICES, vertexOfPoint } from './geometry';

export type LayerMode = 'auto' | 'corner' | 'tip' | 'slice';

export function partAt(point: Vec3, mode: LayerMode = 'auto'): Part {
  const v = vertexOfPoint(point);
  if (mode === 'tip') return { v, from: 1, to: 1 };
  if (mode === 'corner') return { v, from: 1, to: 2 };
  if (mode === 'slice') return { v, from: 2, to: 2 };
  const isTip = dot(VERTICES[v].dir, point) > CUT_OUTER;
  return isTip ? { v, from: 1, to: 1 } : { v, from: 1, to: 2 };
}
