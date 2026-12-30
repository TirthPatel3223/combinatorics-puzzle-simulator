/** Convex solids given by their faces, and the cut surfaces: planes, balls and cones about an axis. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';

export interface Face {
  readonly n: Vec3;
  /** Distance of the face's plane from the middle. */
  readonly d: number;
  /** Corners, anticlockwise seen from outside. */
  readonly corners: readonly Vec3[];
  /** In-plane axes: u, w and n are a right-handed frame. */
  readonly u: Vec3;
  readonly w: Vec3;
  /** A hollow face: a ball scooped out of it, with its middle this far out on the face's axis. Pieces are found on the flat face. */
  readonly dish?: Dish;
}

export interface Dish {
  readonly c: number;
  readonly r: number;
}

export interface Solid {
  readonly faces: readonly Face[];
  /** Radius of the ball round the whole solid. */
  readonly radius: number;
  /** The puzzle is that ball, and the faces are its colour fields, drawn on it from the middle. */
  readonly ball?: boolean;
}

/** A ball of radius 1 with colour fields between the points of `hull` (planes through them): cuts are cones from its middle. */
export const ballOf = (planes: ReadonlyArray<{ readonly n: Vec3; readonly d: number }>): Solid => ({ ...solidOf(planes), ball: true });

/** The colour field a direction lies in. */
export function fieldAt(s: Solid, p: Vec3): number {
  let best = 0;
  let most = -Infinity;
  s.faces.forEach((f, i) => {
    const h = dot(f.n, p) / f.d;
    if (h > most) [best, most] = [i, h];
  });
  return best;
}

const BIG = 20;

/** The solid between planes n·x = d. */
export function solidOf(planes: ReadonlyArray<{ readonly n: Vec3; readonly d: number; readonly dish?: Dish }>): Solid {
  const faces = planes.map(({ n, d, dish }) => {
    const u = normalize(cross(Math.abs(n[1]) < 0.95 ? [0, 1, 0] : [0, 0, -1], n));
    const w = cross(n, u);
    const o = scale(n, d);
    let poly: Vec3[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(o, add(scale(u, a * BIG), scale(w, b * BIG))));
    for (const q of planes) {
      if (q.n === n) continue;
      const next: Vec3[] = [];
      poly.forEach((p, i) => {
        const r = poly[(i + 1) % poly.length];
        const [a, b] = [dot(p, q.n) - q.d, dot(r, q.n) - q.d];
        if (a <= 1e-9) next.push(p);
        if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) next.push(add(p, scale(sub(r, p), a / (a - b))));
      });
      poly = next;
    }
    const corners = poly.filter((p, i) => length(sub(p, poly[(i + 1) % poly.length])) > 1e-6);
    return { n, d, corners, u, w, dish };
  });
  return { faces, radius: Math.max(...faces.flatMap((f) => f.corners.map(length))) };
}

/** How far out a point is, as a share: 1 on the surface, less inside. */
export function depth(s: Solid, p: Vec3): number {
  if (s.ball) return length(p) / s.radius;
  let most = 0;
  for (const f of s.faces) most = Math.max(most, dot(f.n, p) / f.d);
  return most;
}

/** A cut: everything on the axis' side of a plane, within a ball centred on the axis, or within a cone about it. */
export type Surface =
  | { readonly kind: 'plane'; readonly h: number }
  | { readonly kind: 'ball'; readonly c: number; readonly r: number }
  | { readonly kind: 'cone'; readonly w: number; readonly t: number };

/** Signed distance to a cut about the unit axis a: negative in the part that turns. */
export function cutDistance(s: Surface, a: Vec3, p: Vec3): number {
  const along = p[0] * a[0] + p[1] * a[1] + p[2] * a[2];
  if (s.kind === 'plane') return s.h - along;
  const r2 = p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
  if (s.kind === 'ball') return Math.sqrt(Math.max(0, r2 - 2 * along * s.c + s.c * s.c)) - s.r;
  return Math.sqrt(Math.max(0, r2 - along * along)) * Math.cos(s.w) - (along - s.t) * Math.sin(s.w);
}

/** The direction in which that distance grows. */
export function cutNormal(s: Surface, a: Vec3, p: Vec3): Vec3 {
  if (s.kind === 'plane') return scale(a, -1);
  if (s.kind === 'ball') return normalize(sub(p, scale(a, s.c)));
  const along = dot(p, a);
  const out = sub(p, scale(a, along));
  const l = length(out) || 1;
  return sub(scale(out, Math.cos(s.w) / l), scale(a, Math.sin(s.w)));
}

/** The same cut moved outwards (into the part that stays) by g. */
export function grown(s: Surface, g: number): Surface {
  if (s.kind === 'plane') return { ...s, h: s.h - g };
  if (s.kind === 'ball') return { ...s, r: s.r + g };
  return { ...s, t: s.t - g / Math.sin(s.w) };
}
