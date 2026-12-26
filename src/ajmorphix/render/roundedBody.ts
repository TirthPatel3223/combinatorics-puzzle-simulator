/**
 * The domed tetrahedron with its ridges and corners rounded, as one exact surface.
 *
 * Rounding the ridges with radius r gives every point within r of the "core" (the four balls shrunk by
 * r). Distance and normal follow from the closest point of the core, which lies on one ball, on the
 * circle where two meet, or at a corner where three meet. The mesh puts every vertex on that surface, so
 * the ridges are smooth from corner to corner, and the cuts are made in a body that is already round.
 */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { BODY_BALLS, type Ball } from '../body';
import { LOOK, MM } from '../config';

const ROUND = LOOK.outerEdgeBevelMm * MM;
const EPS = 1e-9;

const CORE: readonly Ball[] = BODY_BALLS.map((b) => ({ center: b.center, radius: b.radius - ROUND }));

interface Circle {
  readonly center: Vec3;
  readonly axis: Vec3;
  readonly radius: number;
}
const PAIRS: readonly Circle[] = CORE.flatMap((a, i) =>
  CORE.slice(i + 1).map((b) => {
    const d = sub(b.center, a.center);
    const l = length(d);
    const t = (l * l + a.radius ** 2 - b.radius ** 2) / (2 * l);
    const axis = scale(d, 1 / l);
    return { center: add(a.center, scale(axis, t)), axis, radius: Math.sqrt(a.radius ** 2 - t * t) };
  }),
);

const inCore = (q: Vec3): boolean => CORE.every((b) => length(sub(q, b.center)) <= b.radius + EPS);

/** The core's corners: where a pair's circle meets a third ball. */
const CORNERS: readonly Vec3[] = PAIRS.flatMap((c) => {
  const ref: Vec3 = Math.abs(c.axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, c.axis));
  const w = cross(c.axis, u);
  return CORE.flatMap((b) => {
    const v = sub(b.center, c.center);
    const x = dot(v, u);
    const y = dot(v, w);
    const h = Math.hypot(x, y);
    if (h < EPS) return [];
    const q = (dot(v, v) + c.radius ** 2 - b.radius ** 2) / (2 * c.radius * h);
    if (Math.abs(q) > 1) return [];
    return [1, -1].map((s) => {
      const t = Math.atan2(y, x) + s * Math.acos(q);
      return add(c.center, add(scale(u, c.radius * Math.cos(t)), scale(w, c.radius * Math.sin(t))));
    });
  });
}).filter(inCore);

/** The closest point of the core to a point outside it. */
function closest(p: Vec3): Vec3 {
  // On a single ball the first point that also lies in the others is the closest of all.
  for (const b of CORE) {
    const v = sub(p, b.center);
    const l = length(v);
    if (l < b.radius) continue;
    const q = add(b.center, scale(v, b.radius / l));
    if (inCore(q)) return q;
  }
  let best: Vec3 = CORNERS[0];
  let bestD = Infinity;
  const consider = (q: Vec3) => {
    const d = length(sub(p, q));
    if (d < bestD) {
      best = q;
      bestD = d;
    }
  };
  for (const c of PAIRS) {
    const v = sub(p, c.center);
    const flat = sub(v, scale(c.axis, dot(v, c.axis)));
    const q = add(c.center, scale(flat, c.radius / length(flat)));
    if (inCore(q)) consider(q);
  }
  CORNERS.forEach(consider);
  return best;
}

/** Signed distance to the rounded body's surface, negative inside. */
export function bodyDistance(p: Vec3): number {
  const depth = Math.max(...CORE.map((b) => length(sub(p, b.center)) - b.radius));
  return (depth <= 0 ? depth : length(sub(p, closest(p)))) - ROUND;
}

/** Outward unit normal of the rounded body. */
export function bodyNormal(p: Vec3): Vec3 {
  let deepest = CORE[0];
  let depth = -Infinity;
  for (const b of CORE) {
    const d = length(sub(p, b.center)) - b.radius;
    if (d > depth) {
      depth = d;
      deepest = b;
    }
  }
  return normalize(sub(p, depth <= 1e-7 ? deepest.center : closest(p)));
}

/** Where the ray from the centre along the unit direction `d` leaves the body. */
function surfacePoint(d: Vec3): Vec3 {
  let lo = 0;
  let hi = 2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bodyDistance(scale(d, mid)) < 0) lo = mid;
    else hi = mid;
  }
  return scale(d, (lo + hi) / 2);
}

/** Rows of triangles per face, and how strongly they crowd towards the ridges, where the surface bends most. */
const ROWS = 72;
const CROWD = 1.6;

export interface SurfaceMesh {
  readonly vertProperties: Float32Array;
  readonly triVerts: Uint32Array;
}

let cached: SurfaceMesh | null = null;

/** Closed mesh of the body: a triangular grid on each face of the tetrahedron, pushed out to the surface. */
export function roundedBodyMesh(): SurfaceMesh {
  if (cached) return cached;
  const corners: Vec3[] = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ];
  const verts: number[] = [];
  const ids = new Map<string, number>();
  const f = (i: number) => (i / ROWS) ** CROWD;
  // `n` counts grid steps towards each corner; points on a shared edge get the same key from both faces.
  const vertex = (n: readonly number[]): number => {
    const key = n.join();
    let id = ids.get(key);
    if (id === undefined) {
      const p = corners.reduce<Vec3>((acc, c, k) => add(acc, scale(c, f(n[k]))), [0, 0, 0]);
      ids.set(key, (id = verts.length / 3));
      verts.push(...surfacePoint(normalize(p)));
    }
    return id;
  };
  const tris: number[] = [];
  for (let skip = 0; skip < 4; skip++) {
    const [a, b, c] = [0, 1, 2, 3].filter((k) => k !== skip);
    const outward = dot(cross(sub(corners[b], corners[a]), sub(corners[c], corners[a])), corners[a]) > 0;
    const at = (i: number, j: number) => {
      const n = [0, 0, 0, 0];
      n[a] = ROWS - i - j;
      n[b] = i;
      n[c] = j;
      return vertex(n);
    };
    const tri = (x: number, y: number, z: number) => tris.push(x, ...(outward ? [y, z] : [z, y]));
    for (let i = 0; i < ROWS; i++) {
      for (let j = 0; i + j < ROWS; j++) {
        tri(at(i, j), at(i + 1, j), at(i, j + 1));
        if (i + j + 1 < ROWS) tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
  }
  cached = { vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) };
  return cached;
}
