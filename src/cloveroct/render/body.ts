/**
 * The octahedron with its ridges and vertices rounded, as one exact surface.
 *
 * Rounding with radius r gives every point within r of the "core", the octahedron shrunk by r. Distance and
 * normal follow from the closest point of the core: on a face, an edge or a vertex. The mesh is the hull of
 * points on that surface, so the ridges stay smooth across the cuts made in it afterwards.
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { LOOK, MM } from '../config';
import { FACE_DIST, FACE_NORMAL, VERTICES } from '../geometry';

const ROUND = LOOK.ridgeMm * MM;
const DEPTH = FACE_DIST - ROUND;
const EPS = 1e-9;

const CORNERS: readonly Vec3[] = VERTICES.map((v) => scale(v, DEPTH / FACE_DIST));
const EDGES = CORNERS.flatMap((a, i) => CORNERS.flatMap((b, j) => (j > i && Math.abs(dot(a, b)) < EPS ? [{ from: a, along: sub(b, a) }] : [])));

const inCore = (q: Vec3): boolean => FACE_NORMAL.every((n) => dot(n, q) <= DEPTH + EPS);

/** The closest point of the core to a point outside it. */
function closest(p: Vec3): Vec3 {
  for (const n of FACE_NORMAL) {
    const h = dot(n, p) - DEPTH;
    if (h <= 0) continue;
    const q = sub(p, scale(n, h));
    if (inCore(q)) return q;
  }
  let best = CORNERS[0];
  let bestD = Infinity;
  for (const { from, along } of EDGES) {
    const t = Math.min(1, Math.max(0, dot(sub(p, from), along) / dot(along, along)));
    const q = add(from, scale(along, t));
    const d = length(sub(p, q));
    if (d < bestD) {
      best = q;
      bestD = d;
    }
  }
  return best;
}

const depthOf = (p: Vec3) => Math.max(...FACE_NORMAL.map((n) => dot(n, p))) - DEPTH;

/** Signed distance to the rounded body's surface, negative inside. */
export function bodyDistance(p: Vec3): number {
  const h = depthOf(p);
  return (h <= 0 ? h : length(sub(p, closest(p)))) - ROUND;
}

/** Outward unit normal of the rounded body. */
export function bodyNormal(p: Vec3): Vec3 {
  if (depthOf(p) > 1e-7) return normalize(sub(p, closest(p)));
  return FACE_NORMAL.reduce((a, b) => (dot(b, p) > dot(a, p) ? b : a));
}

const STEPS = 12;

/** The rounded octahedron (the caller deletes it). */
export function roundedOctahedron(wasm: ManifoldToplevel): Manifold {
  const points: Vec3[] = [];
  VERTICES.forEach((v, i) => {
    // The ball at a vertex shows between the normals of its four faces: a square patch of directions.
    const [u, w] = VERTICES.filter((x) => Math.abs(dot(x, v)) < EPS && x[0] + x[1] + x[2] > 0);
    for (let j = 0; j <= STEPS; j++) {
      for (let k = 0; k <= STEPS; k++) {
        const d = normalize(add(v, add(scale(u, (2 * j) / STEPS - 1), scale(w, (2 * k) / STEPS - 1))));
        points.push(add(CORNERS[i], scale(d, ROUND)));
      }
    }
  });
  return wasm.Manifold.hull(points.map((p) => [p[0], p[1], p[2]]));
}

/** The frame (u, w, normal) of a face; its sticker plane is spanned by u and w from the face's middle. */
export function faceFrame(face: number): { u: Vec3; w: Vec3; n: Vec3 } {
  const n = FACE_NORMAL[face];
  const u = normalize(cross([0, 1, 0], n));
  return { u, w: cross(n, u), n };
}
