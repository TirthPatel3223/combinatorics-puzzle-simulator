/** Convex solids as lists of flat faces, cut by planes. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';

export interface Plane {
  readonly n: Vec3;
  readonly d: number;
}

export interface Facet<T> extends Plane {
  readonly tag: T;
  /** Counter-clockwise seen from outside. */
  readonly pts: readonly Vec3[];
}

export type Solid<T> = readonly Facet<T>[];

const EPS = 1e-9;

export function box<T>(half: number, tag: T): Solid<T> {
  const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return axes.flatMap((n, i) => {
    const u = axes[(i + 1) % 3];
    const w = axes[(i + 2) % 3];
    return [1, -1].map((s): Facet<T> => {
      const at = (a: number, b: number): Vec3 => add(scale(n, s * half), add(scale(u, a * half), scale(w, s * b * half)));
      return { n: scale(n, s), d: half, tag, pts: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)] };
    });
  });
}

/** A polygon's part with n·p <= d. */
export function clipPolygon(pts: readonly Vec3[], { n, d }: Plane): Vec3[] {
  const out: Vec3[] = [];
  const h = pts.map((p) => dot(n, p) - d);
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    if (h[i] <= EPS) out.push(pts[i]);
    if ((h[i] > EPS && h[j] < -EPS) || (h[i] < -EPS && h[j] > EPS)) out.push(add(pts[i], scale(sub(pts[j], pts[i]), h[i] / (h[i] - h[j]))));
  }
  return tidy(out);
}

const tidy = (pts: Vec3[]): Vec3[] => {
  const out = pts.filter((p, i) => length(sub(p, pts[(i + 1) % pts.length])) > 1e-7);
  return out.length < 3 ? [] : out;
};

/** The solid's part with n·p <= d; an empty list if nothing is left. */
export function clip<T>(solid: Solid<T>, plane: Plane, tag: T): Solid<T> {
  let above = false;
  let below = false;
  for (const f of solid) {
    for (const p of f.pts) {
      const h = dot(plane.n, p) - plane.d;
      if (h > EPS) above = true;
      else if (h < -EPS) below = true;
    }
  }
  if (!below) return [];
  if (!above) return solid;
  const rim: Vec3[] = [];
  const out: Facet<T>[] = [];
  for (const f of solid) {
    const pts = clipPolygon(f.pts, plane);
    if (pts.length < 3) continue;
    out.push({ ...f, pts });
    for (const p of pts) if (Math.abs(dot(plane.n, p) - plane.d) < 1e-7 && !rim.some((q) => length(sub(p, q)) < 1e-7)) rim.push(p);
  }
  if (rim.length > 2) {
    const c = middleOf(rim);
    const u = normalize(sub(rim[0], c));
    const w = cross(plane.n, u);
    const angle = (p: Vec3) => Math.atan2(dot(sub(p, c), w), dot(sub(p, c), u));
    out.push({ ...plane, tag, pts: rim.sort((a, b) => angle(a) - angle(b)) });
  }
  return out;
}

export const middleOf = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce((a, p) => add(a, p), [0, 0, 0] as Vec3), 1 / pts.length);

/** The different corners of a solid. */
export function cornersOf(solid: Solid<unknown>): Vec3[] {
  const out: Vec3[] = [];
  for (const f of solid) for (const p of f.pts) if (!out.some((q) => length(sub(p, q)) < 1e-6)) out.push(p);
  return out;
}

export function areaOf(pts: readonly Vec3[]): number {
  let a: Vec3 = [0, 0, 0];
  for (let i = 1; i + 1 < pts.length; i++) a = add(a, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])));
  return length(a) / 2;
}

export const volumeOf = (solid: Solid<unknown>): number => solid.reduce((v, f) => v + (f.d * areaOf(f.pts)) / 3, 0);
