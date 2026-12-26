/**
 * The 24 turning axes and cut cones of the VeryPuzzle Clover Octahedron Fragmentation.
 *
 * The solid is the octahedron |x| + |y| + |z| <= 1, U (+y) on top, F (+z) in front, R (+x) on the right.
 * Every edge has two axes, one near each end, and turning one moves everything inside a cone about it, a
 * "disc". The disc UF sits on the edge from U to F, near U; FU is the other one on that edge.
 *
 * Around each of the three equators the eight axes are 45° apart, so a disc overlaps two others there, and
 * the two discs at its own vertex on either side, 31.4° away.
 */

import { type Mat3, type Vec3, add, dot, normalize, scale } from '../puzzle/vec';
import { APEX, AXIS_TILT, CONE_ANGLE } from './config';

export const VERTEX_NAMES = ['U', 'D', 'R', 'L', 'F', 'B'] as const;
export const VERTICES: readonly Vec3[] = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];

/** The eight faces by the signs of x, y, z, named by their vertices. */
const SIGNS: readonly Vec3[] = [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]];
export const FACE_NORMAL: readonly Vec3[] = SIGNS.map(normalize);
export const FACE_NAMES: readonly string[] = SIGNS.map((s) => (s[1] > 0 ? 'U' : 'D') + (s[0] > 0 ? 'R' : 'L') + (s[2] > 0 ? 'F' : 'B'));
/** Distance from the centre to a face. */
export const FACE_DIST = 1 / Math.sqrt(3);

const PAIRS = VERTICES.flatMap((a, i) => VERTICES.flatMap((b, j) => (Math.abs(dot(a, b)) < 1e-9 ? [[i, j] as const] : [])));
/** Vertex near the disc, and the vertex its edge leads to. */
export const AXIS_ENDS: readonly (readonly [number, number])[] = PAIRS;
/** Unit vectors along the 24 axes. */
export const AXES: readonly Vec3[] = PAIRS.map(([i, j]) => add(scale(VERTICES[i], Math.cos(AXIS_TILT)), scale(VERTICES[j], Math.sin(AXIS_TILT))));
export const AXIS_COUNT = AXES.length; // 24
export const AXIS_NAMES: readonly string[] = PAIRS.map(([i, j]) => VERTEX_NAMES[i] + VERTEX_NAMES[j]);

/** Cosine between neighbours round an equator (45°) and between side neighbours at a vertex (31.4°). */
export const RING_COS = Math.SQRT1_2;
export const SIDE_COS = Math.cos(AXIS_TILT) ** 2;
const near = (c: number) => AXES.map((a) => AXES.flatMap((b, j) => (Math.abs(dot(a, b) - c) < 1e-9 ? [j] : [])));
export const RING_NEIGHBOURS: readonly (readonly number[])[] = near(RING_COS);
export const SIDE_NEIGHBOURS: readonly (readonly number[])[] = near(SIDE_COS);
/** The 4 discs overlapping each disc. */
export const NEIGHBOURS: readonly (readonly number[])[] = AXES.map((_, i) => [...RING_NEIGHBOURS[i], ...SIDE_NEIGHBOURS[i]]);

const COS = Math.cos(CONE_ANGLE);
const SIN = Math.sin(CONE_ANGLE);

/** Signed distance from a point to the cone about a unit axis: negative inside. `grow` widens the cone by that much. */
export function coneDistance(p: Vec3, axis: Vec3, grow = 0): number {
  const along = dot(p, axis);
  const h = along - APEX;
  const rho = Math.sqrt(Math.max(0, dot(p, p) - along * along));
  return rho * COS - h * SIN - grow;
}

/** Outward unit normal of the cone about an axis at a point on it. */
export function coneNormal(p: Vec3, axis: Vec3): Vec3 {
  const along = dot(p, axis);
  const out: Vec3 = [p[0] - along * axis[0], p[1] - along * axis[1], p[2] - along * axis[2]];
  const l = Math.hypot(...out) || 1;
  return [0, 1, 2].map((i) => (out[i] / l) * COS - axis[i] * SIN) as unknown as Vec3;
}

/** The 24 rotations of the octahedron. */
export const OCTA_ROTATIONS: readonly Mat3[] = (() => {
  const out: Mat3[] = [];
  for (const p of [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]]) {
    const even = (p[0] + 1) % 3 === p[1] ? 1 : -1;
    for (const s of SIGNS) {
      if (s[0] * s[1] * s[2] * even < 0) continue;
      const m = new Array<number>(9).fill(0);
      p.forEach((c, r) => (m[3 * r + c] = s[r]));
      out.push(m as unknown as Mat3);
    }
  }
  return out.sort((a, b) => b[0] + b[4] + b[8] - (a[0] + a[4] + a[8]));
})();

/** |x| + |y| + |z|: at most 1 inside the solid. */
export const bodyValue = (p: Vec3): number => Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]);
