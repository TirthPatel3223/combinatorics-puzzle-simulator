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
  | { readonly kind: 'puffed'; readonly n: readonly Vec3[]; readonly m: number; readonly ball: number }
  /**
   * An upright outline round the front axis, the same on the left as on the right: its distance from the axis at angles
   * from the top (0) to the bottom (180 degrees), with a smooth line through them. It may have a dent, as a heart has.
   */
  | { readonly kind: 'outline'; readonly knots: readonly (readonly [degrees: number, r: number])[] }
  /** The inside of one side of a wavy cube, across an axis; how far out it is over (u, v): f0 + f1 (u² + v²) + f2 u²v² + f3 (u⁴ + v⁴). */
  | { readonly kind: 'wavy'; readonly k: 0 | 1 | 2; readonly side: 1 | -1; readonly f: readonly [number, number, number, number] }
  /** A ball with a cap round the end of its axis, then rings of equal angles, and grooves between them. */
  | { readonly kind: 'ridged'; readonly c: Vec3; readonly a: Vec3; readonly r: number; readonly depth: number; readonly cap: number; readonly ring: number };

export const plane = (n: Vec3, d = 0): Surf => ({ kind: 'plane', n: normalize(n), d });
export const ball = (c: Vec3, r: number): Surf => ({ kind: 'ball', c, r });
export const cylinder = (q: Vec3, a: Vec3, r: number): Surf => ({ kind: 'cylinder', q, a: normalize(a), r });

export const wavy = (k: 0 | 1 | 2, side: 1 | -1, f: readonly [number, number, number, number]): Surf => ({ kind: 'wavy', k, side, f });
export const ridged = (c: Vec3, a: Vec3, r: number, depth: number, cap: number, ring: number): Surf => ({ kind: 'ridged', c, a: normalize(a), r, depth, cap, ring });

/** How far out a wavy side is over a point, and how fast that grows along the two directions in it. */
export function wave({ f }: Extract<Surf, { kind: 'wavy' }>, u: number, v: number): readonly [h: number, du: number, dv: number] {
  const [a, b] = [u * u, v * v];
  return [f[0] + f[1] * (a + b) + f[2] * a * b + f[3] * (a * a + b * b), 2 * u * (f[1] + f[2] * b + 2 * f[3] * a), 2 * v * (f[1] + f[2] * a + 2 * f[3] * b)];
}

/** The radius of a ridged ball at an angle from its axis, and how fast it grows there. */
export function ridge({ r, depth, cap, ring }: Extract<Surf, { kind: 'ridged' }>, angle: number): readonly [r: number, slope: number] {
  // From -1 at one groove over 0 on the ring to 1 at the next.
  const past = (angle - cap) / ring;
  const t = past < 0 ? angle / cap : 2 * (past - Math.floor(past)) - 1;
  return [r - depth * Math.abs(t) ** 2.4, (-2.4 * depth * Math.sign(t) * Math.abs(t) ** 1.4) / (past < 0 ? cap : ring / 2)];
}

export const outline = (knots: readonly (readonly [number, number])[]): Surf => ({ kind: 'outline', knots });

/** How far the dent and the tip of an outline are rounded, in radians. */
const SOFT = 0.02;
/** An outline's distance from its axis at an angle from the top to the right, and how fast that grows. */
export function reach({ knots }: Extract<Surf, { kind: 'outline' }>, angle: number): readonly [r: number, slope: number] {
  const up = Math.hypot(angle, SOFT);
  const down = Math.hypot(Math.PI - up, SOFT);
  const at = Math.PI - down;
  const grow = (angle / up) * ((Math.PI - up) / down);
  const D = Math.PI / 180;
  const slope = (i: number): number => {
    const step = (j: number) => (knots[j + 1][1] - knots[j][1]) / ((knots[j + 1][0] - knots[j][0]) * D);
    if (i === 0) return step(0);
    if (i === knots.length - 1) return step(i - 1);
    const [a, b] = [knots[i][0] - knots[i - 1][0], knots[i + 1][0] - knots[i][0]];
    return (b * step(i - 1) + a * step(i)) / (a + b);
  };
  let i = 0;
  while (i < knots.length - 2 && knots[i + 1][0] * D < at) i++;
  const [a, b] = [knots[i], knots[i + 1]];
  const w = (b[0] - a[0]) * D;
  const t = (at - a[0] * D) / w;
  const [p, q] = [slope(i) * w, slope(i + 1) * w];
  const c3 = 2 * a[1] - 2 * b[1] + p + q;
  const c2 = 3 * b[1] - 3 * a[1] - 2 * p - q;
  return [((c3 * t + c2) * t + p) * t + a[1], (((3 * c3 * t + 2 * c2) * t + p) / w) * grow];
}

/** The outline as a polygon, counter-clockwise seen from the front. */
export const polygonOf = (s: Extract<Surf, { kind: 'outline' }>, count: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => {
    const angle = Math.PI - (2 * Math.PI * i) / count;
    const [r] = reach(s, angle);
    return [r * Math.sin(angle), r * Math.cos(angle)];
  });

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
  if (s.kind === 'outline') {
    const [r, slope] = reach(s, Math.atan2(p[0], p[1]));
    return (Math.hypot(p[0], p[1]) - r) / Math.hypot(1, slope / r);
  }
  if (s.kind === 'wavy') {
    const [h, du, dv] = wave(s, p[(s.k + 1) % 3], p[(s.k + 2) % 3]);
    return (s.side * p[s.k] - h) / Math.hypot(1, du, dv);
  }
  if (s.kind === 'ridged') return length(sub(p, s.c)) - ridge(s, tilt(s, p))[0];
  return length(spoke(s, p)) - s.r;
}

/** The angle between a ridged ball's axis and a point. */
const tilt = (s: Extract<Surf, { kind: 'ridged' }>, p: Vec3): number => {
  const v = sub(p, s.c);
  return Math.atan2(length(cross(s.a, v)), dot(s.a, v));
};

export function normalAt(s: Surf, p: Vec3): Vec3 {
  if (s.kind === 'plane') return s.n;
  if (s.kind === 'puffed') return normalize(swell(s, p).g);
  if (s.kind === 'outline') {
    const angle = Math.atan2(p[0], p[1]);
    const [r, slope] = reach(s, angle);
    const [x, y] = [Math.sin(angle), Math.cos(angle)];
    return normalize([x - (y * slope) / r, y + (x * slope) / r, 0]);
  }
  if (s.kind === 'wavy') {
    const [, du, dv] = wave(s, p[(s.k + 1) % 3], p[(s.k + 2) % 3]);
    const n = [0, 0, 0];
    [n[s.k], n[(s.k + 1) % 3], n[(s.k + 2) % 3]] = [s.side, -du, -dv];
    return normalize(n as unknown as Vec3);
  }
  // A ridged ball counts as smooth here: its rings are drawn by ridged.ts.
  return normalize(s.kind === 'ball' || s.kind === 'ridged' ? sub(p, s.c) : spoke(s, p));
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
  if (s.kind !== 'ball') throw new Error('This body is painted');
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
