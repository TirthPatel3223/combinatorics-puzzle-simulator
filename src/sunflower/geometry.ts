/**
 * The 24 turning axes of the LanLan Sunflower Cube and its proper octahedral symmetries.
 *
 * Canonical puzzle frame (Western BOY: +x = R Red, +y = U White, +z = F Green, cube in [-1, 1]^3):
 * Each of the 12 cube edges carries 2 axes at (±(√2 − 1), ±1, ±1) normalized, named `<Edge><Corner>`
 * (e.g., `UFR` = on edge UF toward R; `URF` = on edge UR toward F; `FRU` = on edge FR toward U).
 */

import { generateGroup } from '../puzzle/group';
import { type Mat3, type Vec3, dot, normalize, scale, sub } from '../puzzle/vec';
import { SPHERE_CENTER_DIST, SPHERE_RADIUS, TRIAKIS_A } from './config';

export const FACE_NAMES = ['F', 'B', 'U', 'D', 'R', 'L'] as const;
export type FaceName = (typeof FACE_NAMES)[number];

export const FACE_NORMAL: readonly Vec3[] = [
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
];

export const AXIS_NAMES = [
  'UFR', 'UFL', 'URF', 'URB', 'UBR', 'UBL', 'ULF', 'ULB',
  'FRU', 'FRD', 'FLU', 'FLD', 'BRU', 'BRD', 'BLU', 'BLD',
  'DFR', 'DFL', 'DRF', 'DRB', 'DBR', 'DBL', 'DLF', 'DLB',
] as const;

export type AxisName = (typeof AXIS_NAMES)[number];
export const AXIS_COUNT = AXIS_NAMES.length; // 24

const A = TRIAKIS_A;
const RAW_AXES: readonly Vec3[] = [
  [A, 1, 1], [-A, 1, 1], [1, 1, A], [1, 1, -A], [A, 1, -1], [-A, 1, -1], [-1, 1, A], [-1, 1, -A],
  [1, A, 1], [1, -A, 1], [-1, A, 1], [-1, -A, 1], [1, A, -1], [1, -A, -1], [-1, A, -1], [-1, -A, -1],
  [A, -1, 1], [-A, -1, 1], [1, -1, A], [1, -1, -A], [A, -1, -1], [-A, -1, -1], [-1, -1, A], [-1, -1, -A],
];

export const AXES: readonly Vec3[] = RAW_AXES.map((v) => normalize(v));

export interface CutSphere {
  readonly center: Vec3;
  readonly radius: number;
  readonly centerDist: number;
}

export const CUT_SPHERES: readonly CutSphere[] = AXES.map((a) => ({
  center: scale(a, SPHERE_CENTER_DIST),
  radius: SPHERE_RADIUS,
  centerDist: SPHERE_CENTER_DIST,
}));

/** Signed distance to cut sphere `axis` (< 0 inside the moving cap, > 0 outside). */
export function sphereSd(axis: number, x: number, y: number, z: number): number {
  const { center, radius } = CUT_SPHERES[axis];
  return Math.hypot(x - center[0], y - center[1], z - center[2]) - radius;
}

const R90X: Mat3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const R90Y: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];

/** All 24 proper cube rotations (O subset of SO(3)) acting transitively on the 24 axes. */
export const CUBE_ROTATIONS: readonly Mat3[] = generateGroup([R90X, R90Y]).elements;

/**
 * Other axes whose cut sphere overlaps `axis` inside the cube:
 * Each axis has exactly 3 equidistant neighbours at 32.650° (dot = 0.841983):
 * its edge-mate on the same cube edge, plus the 2 adjacent corner-side axes.
 * Non-neighbour axes have dot <= 0.460 and center distance >= 1.39 > 2 * SPHERE_RADIUS.
 */
const NEIGHBOUR_THRESHOLD = 0.70;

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
