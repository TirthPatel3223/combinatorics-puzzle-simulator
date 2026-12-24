/**
 * The dodecahedron with its ridges and corners rounded, as one exact surface.
 *
 * Rounding with radius r gives every point within r of the "core", the dodecahedron shrunk by r.
 * Distance and normal follow from the closest point of the core: on a face, an edge or a corner. The mesh
 * is the hull of points on that surface, so the ridges stay smooth across the cuts made in it afterwards.
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { LOOK, MM } from '../config';
import { AXES, AXIS_FACES, EDGE_NEIGHBOURS, FACE_NORMAL } from '../geometry';

const ROUND = LOOK.ridgeMm * MM;
const DEPTH = 1 - ROUND;
const EPS = 1e-9;

const CORNERS: readonly Vec3[] = AXES.map((a, i) => scale(a, DEPTH / dot(a, FACE_NORMAL[AXIS_FACES[i][0]])));
const EDGES = AXES.flatMap((_, i) =>
  EDGE_NEIGHBOURS[i].flatMap((j) => (j > i ? [{ from: CORNERS[i], along: sub(CORNERS[j], CORNERS[i]) }] : [])),
);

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

const STEPS = 8;

/** The rounded dodecahedron (the caller deletes it). */
export function roundedDodecahedron(wasm: ManifoldToplevel): Manifold {
  const points: Vec3[] = [];
  CORNERS.forEach((c, i) => {
    // The ball at a corner shows between the directions of its three faces.
    const [a, b, d] = AXIS_FACES[i].map((f) => FACE_NORMAL[f]);
    for (let j = 0; j <= STEPS; j++) {
      for (let k = 0; j + k <= STEPS; k++) {
        const v = normalize(add(add(scale(a, STEPS - j - k), scale(b, j)), scale(d, k)));
        points.push(add(c, scale(v, ROUND)));
      }
    }
  });
  return wasm.Manifold.hull(points.map((p) => [p[0], p[1], p[2]]));
}

/** The frame (u, w, normal) of a face; its sticker plane is spanned by u and w from the face's middle. */
export function faceFrame(face: number): { u: Vec3; w: Vec3; n: Vec3 } {
  const n = FACE_NORMAL[face];
  const u = normalize(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], n));
  return { u, w: cross(n, u), n };
}
