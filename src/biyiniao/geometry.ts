/**
 * The 12 pentagonal axes of the DaYan BiYiNiao Cube and its tetrahedral symmetries.
 *
 * Canonical puzzle frame (matching DaYan ShuangFeiYan without the 4 hexagonal corner cuts):
 *   +x = R (Red), +y = U (White), +z = F (Green), cube in [-1, 1]^3.
 *   12 Pentagonal axes (indices 0..11): Td orbit of (-1, 1, 3) / sqrt(11), polar angle 25.2394 deg.
 *   The 4 alternating corners {(1,1,1), (-1,1,-1), (-1,-1,1), (1,-1,-1)} are fixed.
 */

import { type Vec3, dot, normalize, scale, sub } from '../puzzle/vec';
import {
  AXES as SFY_AXES,
  AXIS_NAMES as SFY_AXIS_NAMES,
  type CutSphere,
  FACE_NAMES,
  FACE_NORMAL,
  type FaceName,
  TD_ROTATIONS,
} from '../shuangfeiyan/geometry';
import { PENT_CENTER_DIST, PENT_RADIUS } from './config';

export { FACE_NAMES, FACE_NORMAL, TD_ROTATIONS, type CutSphere, type FaceName };

export const AXIS_NAMES = SFY_AXIS_NAMES.slice(4) as unknown as readonly [
  'Uf', 'Ub', 'Df', 'Db',
  'Fu', 'Fd', 'Bu', 'Bd',
  'Rf', 'Rb', 'Lf', 'Lb',
];

export type AxisName = (typeof AXIS_NAMES)[number];
export const AXIS_COUNT = AXIS_NAMES.length; // 12

export const AXES: readonly Vec3[] = SFY_AXES.slice(4);

export const CUT_SPHERES: readonly CutSphere[] = AXES.map((a) => ({
  center: scale(a, PENT_CENTER_DIST),
  radius: PENT_RADIUS,
  kind: 'P',
  centerDist: PENT_CENTER_DIST,
}));

/** Signed distance to cut sphere `axis` (< 0 inside the moving cap, > 0 outside). */
export function sphereSd(axis: number, x: number, y: number, z: number): number {
  const { center, radius } = CUT_SPHERES[axis];
  return Math.hypot(x - center[0], y - center[1], z - center[2]) - radius;
}

const NEIGHBOUR_THRESHOLD = 0.35;

/** Other P axes whose cut sphere overlaps `axis` inside the cube (3 neighbours per axis). */
export const NEIGHBOURS: readonly (readonly number[])[] = AXES.map((a, i) =>
  AXES.map((b, j) => (i !== j && dot(a, b) > NEIGHBOUR_THRESHOLD ? j : -1)).filter((j) => j >= 0),
);

export function findAxis(v: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < AXIS_COUNT; i++) {
    const d = dot(v, AXES[i]);
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  }
  return best;
}

/** Index of axis whose unit vector matches v within tol, or -1. */
export function exactAxis(v: Vec3, tol = 1e-6): number {
  const n = normalize(v);
  for (let i = 0; i < AXIS_COUNT; i++) {
    const d = sub(n, AXES[i]);
    if (dot(d, d) < tol * tol) return i;
  }
  return -1;
}
