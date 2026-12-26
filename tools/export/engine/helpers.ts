/** Small geometry helpers shared by adapters (no app-specific code). */
import { type Mat3, type Vec3, add, cross, length, mat3Vec, normalize, scale, sub } from '../../../src/puzzle/vec';

/** Area centroid of a planar polygon (vertices in order). Falls back to the vertex mean for degenerate ones. */
export function polygonCentroid(pts: readonly Vec3[]): Vec3 {
  let area = 0;
  let acc: Vec3 = [0, 0, 0];
  for (let t = 1; t + 1 < pts.length; t++) {
    const a = length(cross(sub(pts[t], pts[0]), sub(pts[t + 1], pts[0]))) / 2;
    area += a;
    acc = add(acc, scale(add(add(pts[0], pts[t]), pts[t + 1]), a / 3));
  }
  if (area < 1e-12) return scale(pts.reduce((s, p) => add(s, p), [0, 0, 0] as Vec3), 1 / pts.length);
  return scale(acc, 1 / area);
}

/** Unit normal of a planar polygon (counter-clockwise seen from outside gives the outward normal). */
export function polygonNormal(pts: readonly Vec3[]): Vec3 {
  let n: Vec3 = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) n = add(n, cross(pts[i], pts[(i + 1) % pts.length]));
  return normalize(n);
}

/** A rigid motion x -> R x + t applied to a point; with t omitted, a rotation about the origin. */
export const move = (r: Mat3, p: Vec3, t: Vec3 = [0, 0, 0]): Vec3 => add(mat3Vec(r, p), t);

/** A direction under a rotation. */
export const turn = (r: Mat3, v: Vec3): Vec3 => mat3Vec(r, v);
