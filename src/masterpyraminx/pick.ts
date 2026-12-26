/**
 * Which turn does a click make? The vertex nearest the point, and every layer from that vertex down to
 * the one under the point: the tip alone on a tip sticker, two layers on the next row, else three.
 */

import type { Vec3 } from '../puzzle/vec';
import { type Part, layerOf, vertexOfPoint } from './geometry';

/** The part under a point of the surface (puzzle frame). */
export function partAt(point: Vec3): Part {
  const v = vertexOfPoint(point);
  // on the surface the nearest vertex's face slab is out of reach, so this is 1, 2 or 3
  return { v, from: 1, to: Math.min(3, layerOf(point, v)) };
}
