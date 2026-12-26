/** The surfaces that bound a puzzle and cut it: signed distance (negative inside) and outward normal. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';

export type Surf =
  /** The half-space n·p < d. */
  | { readonly kind: 'plane'; readonly n: Vec3; readonly d: number }
  | { readonly kind: 'ball'; readonly c: Vec3; readonly r: number }
  /** The inside of a cylinder round the line q + s·a. */
  | { readonly kind: 'cylinder'; readonly q: Vec3; readonly a: Vec3; readonly r: number }
  /**
   * A solid with rounded edges and tips: (sum of max(0, n·p)^m + (|p|/ball)^m) < 1, n being a face's normal over its
   * height. The smaller m, the rounder.
   */
  | { readonly kind: 'puffed'; readonly n: readonly Vec3[]; readonly m: number; readonly ball: number };

export const plane = (n: Vec3, d = 0): Surf => ({ kind: 'plane', n: normalize(n), d });
export const ball = (c: Vec3, r: number): Surf => ({ kind: 'ball', c, r });
export const cylinder = (q: Vec3, a: Vec3, r: number): Surf => ({ kind: 'cylinder', q, a: normalize(a), r });

export const puffed = (n: readonly Vec3[], m: number, ball = Infinity): Surf => ({ kind: 'puffed', n, m, ball });

/** How many times the solid must grow for its surface to pass through p, and which way that grows fastest. */
export function swell(s: Extract<Surf, { kind: 'puffed' }>, p: Vec3): { readonly f: number; readonly g: Vec3 } {
  const r = length(p) / s.ball;
  let sum = r ** s.m;
  let g: Vec3 = r > 0 ? scale(p, r ** (s.m - 2) / (s.ball * s.ball)) : [0, 0, 0];
  for (const n of s.n) {
    const h = dot(n, p);
    if (h <= 0) continue;
    sum += h ** s.m;
    g = add(g, scale(n, h ** (s.m - 1)));
  }
  const f = sum ** (1 / s.m);
  return { f, g: f > 0 ? scale(g, f ** (1 - s.m)) : [0, 0, 0] };
}

const spoke = (s: Extract<Surf, { kind: 'cylinder' }>, p: Vec3): Vec3 => {
  const v = sub(p, s.q);
  return sub(v, scale(s.a, dot(v, s.a)));
};

export function gap(s: Surf, p: Vec3): number {
  if (s.kind === 'plane') return dot(s.n, p) - s.d;
  if (s.kind === 'ball') return length(sub(p, s.c)) - s.r;
  if (s.kind === 'puffed') {
    const { f, g } = swell(s, p);
    return f > 0 ? (f - 1) / length(g) : -1;
  }
  return length(spoke(s, p)) - s.r;
}

export function normalAt(s: Surf, p: Vec3): Vec3 {
  if (s.kind === 'plane') return s.n;
  if (s.kind === 'puffed') return normalize(swell(s, p).g);
  return normalize(s.kind === 'ball' ? sub(p, s.c) : spoke(s, p));
}

/** Two unit vectors square to a and to each other, with u × w = a. */
export function frameOf(a: Vec3): readonly [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], a));
  return [u, cross(a, u)];
}

/** A flat map of a face: plane, unrolled cylinder, or a ball seen square to its middle. */
export interface Chart {
  readonly s: Surf;
  to(p: Vec3): readonly [number, number];
  /** The point over (x, y), raised by `lift` along the normal. */
  from(x: number, y: number, lift: number): Vec3;
}

export function chartOf(s: Surf, middle: Vec3): Chart {
  if (s.kind === 'plane') {
    const [u, w] = frameOf(s.n);
    const o = scale(s.n, s.d);
    return { s, to: (p) => [dot(p, u), dot(p, w)], from: (x, y, lift) => add(add(o, scale(s.n, lift)), add(scale(u, x), scale(w, y))) };
  }
  if (s.kind === 'cylinder') {
    // Unrolled from the side facing `middle`.
    const e = normalize(spoke(s, middle));
    const f = cross(s.a, e);
    return {
      s,
      to: (p) => {
        const v = sub(p, s.q);
        return [Math.atan2(dot(v, f), dot(v, e)) * s.r, dot(v, s.a)];
      },
      from: (x, y, lift) => {
        const t = x / s.r;
        return add(add(s.q, scale(s.a, y)), scale(add(scale(e, Math.cos(t)), scale(f, Math.sin(t))), s.r + lift));
      },
    };
  }
  if (s.kind === 'puffed') throw new Error('A puffed body is painted');
  const n = normalize(sub(middle, s.c));
  const [u, w] = frameOf(n);
  return {
    s,
    to: (p) => [dot(sub(p, s.c), u), dot(sub(p, s.c), w)],
    from: (x, y, lift) => {
      const h = Math.sqrt(Math.max(0, s.r * s.r - x * x - y * y));
      return add(s.c, scale(add(scale(n, h), add(scale(u, x), scale(w, y))), (s.r + lift) / s.r));
    },
  };
}
