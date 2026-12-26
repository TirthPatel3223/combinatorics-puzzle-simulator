/**
 * Which turn does a click make? The vertex nearest the point: its tip when the point is on the tip,
 * otherwise its layer (an edge piece belongs to two layers; the nearer end wins).
 */

import { type Vec3, dot } from '../puzzle/vec';
import { TIP_CUT, VERTICES, vertexOfPoint } from './geometry';

export interface Part {
  readonly v: number;
  readonly tip: boolean;
}

/** The part under a point of the surface (puzzle frame). */
export function partAt(point: Vec3): Part {
  const v = vertexOfPoint(point);
  return { v, tip: dot(VERTICES[v].dir, point) > TIP_CUT };
}
