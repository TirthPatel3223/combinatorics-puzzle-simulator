/**
 * The 16 axes of the DaYan ShuangFeiYan Cube and its tetrahedral symmetries.
 *
 * Canonical puzzle frame (matching stock DaYan ShuangFeiYan corner & logo placement):
 *   +x = R (Red), +y = U (White), +z = F (Green), cube in [-1, 1]^3.
 *   4 Hexagonal axes (H, indices 0..3): alternating cube corners {(1,1,1), (1,-1,-1), (-1,1,-1), (-1,-1,1)} / sqrt(3).
 *   12 Pentagonal axes (P, indices 4..15): Td orbit of (-1, 1, 3) / sqrt(11), polar angle arctan(sqrt(2)/3) = 25.2394 deg.
 */

import { type Mat3, type Vec3, dot, normalize, scale, sub } from '../puzzle/vec';
import { HEX_CENTER_DIST, HEX_RADIUS, PENT_CENTER_DIST, PENT_RADIUS } from './config';

export type AxisKind = 'H' | 'P';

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
  'Ufr', 'Ubl', 'Dfl', 'Dbr',
  'Uf', 'Ub', 'Df', 'Db',
  'Fu', 'Fd', 'Bu', 'Bd',
  'Rf', 'Rb', 'Lf', 'Lb',
] as const;

export type AxisName = (typeof AXIS_NAMES)[number];
export const AXIS_COUNT = AXIS_NAMES.length; // 16

const S3 = 1 / Math.sqrt(3);
const S11 = 1 / Math.sqrt(11);

export const AXES: readonly Vec3[] = [
  // H (0..3)
  [S3, S3, S3],
  [-S3, S3, -S3],
  [-S3, -S3, S3],
  [S3, -S3, -S3],
  // P on U/D (4..7)
  [-S11, 3 * S11, S11],
  [S11, 3 * S11, -S11],
  [S11, -3 * S11, S11],
  [-S11, -3 * S11, -S11],
  // P on F/B (8..11)
  [-S11, S11, 3 * S11],
  [S11, -S11, 3 * S11],
  [S11, S11, -3 * S11],
  [-S11, -S11, -3 * S11],
  // P on R/L (12..15)
  [3 * S11, -S11, S11],
  [3 * S11, S11, -S11],
  [-3 * S11, S11, S11],
  [-3 * S11, -S11, -S11],
];

export interface CutSphere {
  readonly center: Vec3;
  readonly radius: number;
  readonly kind: AxisKind;
  readonly centerDist: number;
}

export function axisKind(axis: number): AxisKind {
  return axis < 4 ? 'H' : 'P';
}

export const CUT_SPHERES: readonly CutSphere[] = AXES.map((a, i) => {
  const kind: AxisKind = i < 4 ? 'H' : 'P';
  const centerDist = kind === 'H' ? HEX_CENTER_DIST : PENT_CENTER_DIST;
  const radius = kind === 'H' ? HEX_RADIUS : PENT_RADIUS;
  return { center: scale(a, centerDist), radius, kind, centerDist };
});

/** Signed distance to cut sphere `axis` (< 0 inside the moving cap, > 0 outside). */
export function sphereSd(axis: number, x: number, y: number, z: number): number {
  const { center, radius } = CUT_SPHERES[axis];
  return Math.hypot(x - center[0], y - center[1], z - center[2]) - radius;
}

/** Exact H stop angle increment (60 degrees in radians). */
export const HEX_STEP = Math.PI / 3;

/**
 * Exact P stop angles on a solved cube:
 * Notice the 5 neighbors of a P axis lie at azimuths 0, +phi1, 2*phi1, -2*phi1, -phi1
 * where 0 = P_opp, ±phi1 = H (dot = 3/sqrt(33)), ±2*phi1 = P (dot = 7/11? Let's compute!).
 * Aligning P_a onto P_b gives exact ±67.1146° (cos = 7/18? No, let's compute via dot product!).
 */
function buildTdRotations(): Mat3[] {
  const perms: readonly [number, number, number][] = [
    [0, 1, 2], [1, 2, 0], [2, 0, 1],
    [0, 2, 1], [2, 1, 0], [1, 0, 2],
  ];
  const out: Mat3[] = [];
  for (const p of perms) {
    for (let bits = 0; bits < 8; bits++) {
      const m: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let r = 0; r < 3; r++) m[r * 3 + p[r]] = (bits >> r) & 1 ? -1 : 1;
      const det =
        m[0] * (m[4] * m[8] - m[5] * m[7]) -
        m[1] * (m[3] * m[8] - m[5] * m[6]) +
        m[2] * (m[3] * m[7] - m[4] * m[6]);
      if (det <= 0) continue;
      // Preserve H corner set: m maps (1,1,1) to one of {(1,1,1), (1,-1,-1), (-1,1,-1), (-1,-1,1)}, i.e. product of column 0,1,2 image > 0
      const hx = m[0] + m[1] + m[2];
      const hy = m[3] + m[4] + m[5];
      const hz = m[6] + m[7] + m[8];
      if (hx * hy * hz > 0) out.push(m as unknown as Mat3);
    }
  }
  return out;
}

/** The 12 tetrahedral rotations (Td subset of SO(3)) preserving both H and P axis sets. */
export const TD_ROTATIONS: readonly Mat3[] = buildTdRotations();

const NEIGHBOUR_THRESHOLD = 0.35;

/** Other axes whose cut sphere overlaps `axis` inside the cube. */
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
