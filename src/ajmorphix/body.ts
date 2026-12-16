/**
 * The body of the AJ Clover Mastermorphix Plus: the intersection of four balls, one per face.
 * Face k's ball passes through the three vertices of that face and its dome rises BODY_BULGE above
 * the flat tetrahedron face.
 */

import { type Vec3, add, length, scale, sub } from '../puzzle/vec';
import { BODY_BULGE } from './config';
import { FACE_NORMAL } from './geometry';

export interface Ball {
  readonly center: Vec3;
  readonly radius: number;
}

/** Circumradius of a tetrahedron face (edge 2 sqrt 2). */
export const FACE_CIRCUMRADIUS = (2 * Math.SQRT2) / Math.sqrt(3);
/** Distance from the puzzle centre to a flat face. */
export const FACE_DISTANCE = 1 / Math.sqrt(3);

export function domeRadius(bulge: number = BODY_BULGE): number {
  return (FACE_CIRCUMRADIUS ** 2 + bulge ** 2) / (2 * bulge);
}

export function bodyBalls(bulge: number = BODY_BULGE): readonly Ball[] {
  const r = domeRadius(bulge);
  return FACE_NORMAL.map((n) => ({
    center: scale(n, FACE_DISTANCE + bulge - r),
    radius: r,
  }));
}

export const BODY_BALLS: readonly Ball[] = bodyBalls();

/** Signed distance-like value: <= 0 inside the body, > 0 outside. */
export function bodyValue(p: Vec3, balls: readonly Ball[] = BODY_BALLS): number {
  let worst = -Infinity;
  for (const b of balls) {
    const d = length(sub(p, b.center)) - b.radius;
    if (d > worst) worst = d;
  }
  return worst;
}

/** Face (0..3) whose dome a surface point lies nearest to. */
export function faceOfSurfacePoint(p: Vec3, balls: readonly Ball[] = BODY_BALLS): number {
  let best = 0;
  let bestV = -Infinity;
  balls.forEach((b, i) => {
    const d = length(sub(p, b.center)) - b.radius;
    if (d > bestV) {
      bestV = d;
      best = i;
    }
  });
  return best;
}

export { add };
