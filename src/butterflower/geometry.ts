/**
 * The 20 turning axes of the LanLan Butterflower Cube and its proper octahedral symmetries.
 *
 * Canonical puzzle frame (Western BOY: +x = R Red, +y = U White, +z = F Green, cube in [-1, 1]^3):
 *   - 12 Edge axes (E, indices 0..11): UF, UR, UB, UL, FR, FL, BR, BL, DF, DR, DB, DL
 *   -  8 Corner axes (C, indices 12..19): UFR, UFL, UBR, UBL, DFR, DFL, DBR, DBL
 */

import { generateGroup } from '../puzzle/group';
import { type Mat3, type Vec3, dot, normalize, scale, sub } from '../puzzle/vec';
import { CORNER_CENTER_DIST, CORNER_RADIUS, EDGE_CENTER_DIST, EDGE_RADIUS } from './config';

export type AxisKind = 'E' | 'C';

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

export const EDGE_AXIS_NAMES = [
  'UF', 'UR', 'UB', 'UL',
  'FR', 'FL', 'BR', 'BL',
  'DF', 'DR', 'DB', 'DL',
] as const;

export const CORNER_AXIS_NAMES = [
  'UFR', 'UFL', 'UBR', 'UBL',
  'DFR', 'DFL', 'DBR', 'DBL',
] as const;

export const AXIS_NAMES = [...EDGE_AXIS_NAMES, ...CORNER_AXIS_NAMES] as const;
export type AxisName = (typeof AXIS_NAMES)[number];
export const AXIS_COUNT = AXIS_NAMES.length; // 20

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);

export const AXES: readonly Vec3[] = [
  // 12 Edge axes (0..11)
  [0, S2, S2], [S2, S2, 0], [0, S2, -S2], [-S2, S2, 0],
  [S2, 0, S2], [-S2, 0, S2], [S2, 0, -S2], [-S2, 0, -S2],
  [0, -S2, S2], [S2, -S2, 0], [0, -S2, -S2], [-S2, -S2, 0],
  // 8 Corner axes (12..19)
  [S3, S3, S3], [-S3, S3, S3], [S3, S3, -S3], [-S3, S3, -S3],
  [S3, -S3, S3], [-S3, -S3, S3], [S3, -S3, -S3], [-S3, -S3, -S3],
];

export interface CutSphere {
  readonly center: Vec3;
  readonly radius: number;
  readonly kind: AxisKind;
  readonly centerDist: number;
}

export function axisKind(axis: number): AxisKind {
  return axis < 12 ? 'E' : 'C';
}

export const CUT_SPHERES: readonly CutSphere[] = AXES.map((a, i) => {
  const kind: AxisKind = i < 12 ? 'E' : 'C';
  const centerDist = kind === 'E' ? EDGE_CENTER_DIST : CORNER_CENTER_DIST;
  const radius = kind === 'E' ? EDGE_RADIUS : CORNER_RADIUS;
  return { center: scale(a, centerDist), radius, kind, centerDist };
});

/** Signed distance to cut sphere `axis` (< 0 inside the moving cap, > 0 outside). */
export function sphereSd(axis: number, x: number, y: number, z: number): number {
  const { center, radius } = CUT_SPHERES[axis];
  return Math.hypot(x - center[0], y - center[1], z - center[2]) - radius;
}

/** Exact corner turn increment (120 degrees in radians). */
export const CORNER_STEP = (2 * Math.PI) / 3;

const R90X: Mat3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const R90Y: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];

/** All 24 proper cube rotations (O subset of SO(3)) preserving both E and C axis sets. */
export const CUBE_ROTATIONS: readonly Mat3[] = generateGroup([R90X, R90Y]).elements;

const NEIGHBOUR_THRESHOLD = 0.35;

/**
 * Other axes whose cut sphere overlaps `axis` inside the cube:
 * - For an edge `E` (e.g. UF): 4 neighbouring edge axes (60°, dot=0.5) + 2 adjacent corners (35.26°, dot=sqrt(2/3)).
 * - For a corner `C` (e.g. UFR): 3 adjacent edge axes (35.26°, dot=sqrt(2/3)).
 */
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
