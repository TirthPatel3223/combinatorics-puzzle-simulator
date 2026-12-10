/**
 * Geometry of the Andromeda Cube.
 *
 * 24 turning axes point at the face centres of a pentagonal icositetrahedron (the vertices of a snub
 * cube): all 24 rotations of the cube applied to (1, 1/t, t), t = the tribonacci constant. Each axis
 * cuts with a sphere centred on it. There is no mirror symmetry, so the mirror-image axis set would
 * be a different (wrong) puzzle.
 */

import { type Mat3, type Vec3, dot, mat3Vec, normalize } from '../puzzle/vec';
import { CUT_CENTER, type CubeFaceId } from './config';

export const TRIBONACCI = 1.8392867552141612;

/** World frame: x = R, y = U, z = F. */
export const FACE_NORMAL: Readonly<Record<CubeFaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

/** The 24 rotations of the cube: signed permutation matrices with determinant +1, identity first. */
export const CUBE_ROTATIONS: readonly Mat3[] = (() => {
  const out: Mat3[] = [];
  const perms = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [2, 1, 0],
    [1, 0, 2],
  ];
  perms.forEach((perm, pi) => {
    const parity = pi < 3 ? 1 : -1;
    for (let signs = 0; signs < 8; signs++) {
      const s = [signs & 1 ? -1 : 1, signs & 2 ? -1 : 1, signs & 4 ? -1 : 1];
      if (parity * s[0] * s[1] * s[2] !== 1) continue;
      const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let row = 0; row < 3; row++) m[3 * row + perm[row]] = s[row];
      out.push(m as unknown as Mat3);
    }
  });
  return out;
})();

/**
 * Axis name, as solvers write it: the face the axis points to (capital), then the quadrant of that
 * face, naming u/d before f/b before l/r. E.g. "Ufr" is on the U face, front right.
 */
function nameOf(a: Vec3): string {
  const [x, y, z] = a;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);
  const ud = y > 0 ? 'u' : 'd';
  const fb = z > 0 ? 'f' : 'b';
  const lr = x > 0 ? 'r' : 'l';
  if (ay > ax && ay > az) return (y > 0 ? 'U' : 'D') + fb + lr;
  if (az > ax && az > ay) return (z > 0 ? 'F' : 'B') + ud + lr;
  return (x > 0 ? 'R' : 'L') + ud + fb;
}

export const AXIS_NAMES = [
  'Ufl', 'Ufr', 'Ubl', 'Ubr',
  'Ful', 'Fur', 'Fdl', 'Fdr',
  'Ruf', 'Rub', 'Rdf', 'Rdb',
  'Luf', 'Lub', 'Ldf', 'Ldb',
  'Bul', 'Bur', 'Bdl', 'Bdr',
  'Dfl', 'Dfr', 'Dbl', 'Dbr',
] as const;

export type AxisName = (typeof AXIS_NAMES)[number];

export const AXIS_COUNT = AXIS_NAMES.length;

/** Unit direction of every axis, in the order of AXIS_NAMES. */
export const AXES: readonly Vec3[] = (() => {
  const base = normalize([1, 1 / TRIBONACCI, TRIBONACCI]);
  const byName = new Map<string, Vec3>();
  for (const r of CUBE_ROTATIONS) {
    const a = mat3Vec(r, base);
    byName.set(nameOf(a), a);
  }
  return AXIS_NAMES.map((n) => {
    const a = byName.get(n);
    if (!a) throw new Error(`no axis named ${n}`);
    return a;
  });
})();

export const axisIndex = (name: AxisName): number => AXIS_NAMES.indexOf(name);

/** Index of the axis equal to direction d, or -1. */
export function findAxis(d: Vec3, eps = 1e-7): number {
  for (let i = 0; i < AXIS_COUNT; i++) {
    const a = AXES[i];
    if (Math.abs(a[0] - d[0]) < eps && Math.abs(a[1] - d[1]) < eps && Math.abs(a[2] - d[2]) < eps) return i;
  }
  return -1;
}

/** Centre of the cut sphere of axis i. */
export const sphereCenter = (i: number): Vec3 => [
  CUT_CENTER * AXES[i][0],
  CUT_CENTER * AXES[i][1],
  CUT_CENTER * AXES[i][2],
];

/** Cosine of the angle between neighbouring axes (about 43.69 degrees). */
export const NEIGHBOUR_COS = (() => {
  let best = -1;
  for (let i = 1; i < AXIS_COUNT; i++) best = Math.max(best, dot(AXES[0], AXES[i]));
  return best;
})();

/** For each axis, the 5 axes whose cut spheres overlap its own inside the cube. */
export const NEIGHBOURS: readonly (readonly number[])[] = AXES.map((a) =>
  AXES.map((_, j) => j).filter((j) => Math.abs(dot(a, AXES[j]) - NEIGHBOUR_COS) < 1e-9),
);
