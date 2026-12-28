/** The surfaces that bound a puzzle and cut it: signed distance (negative inside) and outward normal. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';

export type Surf =
  /** The half-space n·p < d. */
  | { readonly kind: 'plane'; readonly n: Vec3; readonly d: number }
  | { readonly kind: 'ball'; readonly c: Vec3; readonly r: number }
  /** The inside of a cylinder round the line q + s·a. */
  | { readonly kind: 'cylinder'; readonly q: Vec3; readonly a: Vec3; readonly r: number }
  /** A rounded box, |x|^p + |z|^p across and |y|^q upwards, with half sizes r round c. */
  | { readonly kind: 'pillow'; readonly c: Vec3; readonly r: Vec3; readonly p: number; readonly q: number }
  /** Two half ellipsoids round the x axis that share a circle of radius r at c: `back` long towards -x, `front` long towards +x. */
  | { readonly kind: 'egg'; readonly c: Vec3; readonly r: number; readonly back: number; readonly front: number };

export const plane = (n: Vec3, d = 0): Surf => ({ kind: 'plane', n: normalize(n), d });
export const ball = (c: Vec3, r: number): Surf => ({ kind: 'ball', c, r });
export const cylinder = (q: Vec3, a: Vec3, r: number): Surf => ({ kind: 'cylinder', q, a: normalize(a), r });

export const pillow = (c: Vec3, r: Vec3, p: number, q: number): Pillow => ({ kind: 'pillow', c, r, p, q });
type Pillow = Extract<Surf, { kind: 'pillow' }>;
type Egg = Extract<Surf, { kind: 'egg' }>;
export const egg = (c: Vec3, r: number, back: number, front: number): Egg => ({ kind: 'egg', c, r, back, front });

/** 0 in the middle of a pillow, 1 on its surface, growing evenly along every ray; and its gradient. */
export function pillowAt({ c, r, p, q }: Pillow, at: Vec3): readonly [number, Vec3] {
  const v = sub(at, c);
  const [x, y, z] = [0, 1, 2].map((i) => Math.abs(v[i]) / r[i]);
  const flat = x ** p + z ** p;
  const sum = flat ** (q / p) + y ** q;
  if (sum < 1e-30) return [0, [0, 1, 0]];
  const k = sum ** (1 / q - 1);
  const f = flat > 1e-30 ? k * flat ** (q / p - 1) : 0;
  return [sum ** (1 / q), [(f * x ** (p - 1) * Math.sign(v[0])) / r[0], (k * y ** (q - 1) * Math.sign(v[1])) / r[1], (f * z ** (p - 1) * Math.sign(v[2])) / r[2]]];
}

function eggAt({ c, r, back, front }: Egg, at: Vec3): readonly [number, Vec3] {
  const v = sub(at, c);
  const l = v[0] < 0 ? back : front;
  const n = Math.hypot(v[0] / l, v[1] / r, v[2] / r);
  return n < 1e-15 ? [0, [0, 1, 0]] : [n, [v[0] / (l * l * n), v[1] / (r * r * n), v[2] / (r * r * n)]];
}
/** The same for either of the two. */
export const levelAt = (s: Pillow | Egg, at: Vec3): readonly [number, Vec3] => (s.kind === 'egg' ? eggAt(s, at) : pillowAt(s, at));

const spoke = (s: Extract<Surf, { kind: 'cylinder' }>, p: Vec3): Vec3 => {
  const v = sub(p, s.q);
  return sub(v, scale(s.a, dot(v, s.a)));
};

export function gap(s: Surf, p: Vec3): number {
  if (s.kind === 'plane') return dot(s.n, p) - s.d;
  if (s.kind === 'ball') return length(sub(p, s.c)) - s.r;
  if (s.kind === 'pillow' || s.kind === 'egg') {
    const [n, g] = levelAt(s, p);
    return (n - 1) / length(g);
  }
  return length(spoke(s, p)) - s.r;
}

export function normalAt(s: Surf, p: Vec3): Vec3 {
  if (s.kind === 'plane') return s.n;
  if (s.kind === 'pillow' || s.kind === 'egg') return normalize(levelAt(s, p)[1]);
  return normalize(s.kind === 'ball' ? sub(p, s.c) : spoke(s, p));
}

/** Moved outwards. */
export const grown = (s: Surf, by: number): Surf => (s.kind === 'plane' ? { ...s, d: s.d + by } : s.kind === 'egg' ? { ...s, r: s.r + by, back: s.back + by, front: s.front + by } : s.kind === 'pillow' ? { ...s, r: [s.r[0] + by, s.r[1] + by, s.r[2] + by] } : { ...s, r: s.r + by });

/** Two unit vectors square to a and to each other, with u × w = a. */
export function frameOf(a: Vec3): readonly [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], a));
  return [u, cross(a, u)];
}

/** How far a ray from p along the unit vector d runs inside the surface (infinite if it never leaves). */
export function reach(s: Surf, p: Vec3, d: Vec3): number {
  if (s.kind === 'plane') {
    const k = dot(s.n, d);
    return k > 1e-12 ? (s.d - dot(s.n, p)) / k : Infinity;
  }
  if (s.kind === 'pillow' || s.kind === 'egg') {
    let [lo, hi] = [0, 4 * (s.kind === 'egg' ? Math.max(s.r, s.back, s.front) : Math.max(...s.r))];
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2;
      if (levelAt(s, add(p, scale(d, mid)))[0] < 1) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  const [v, e] = s.kind === 'ball' ? [sub(p, s.c), d] : [spoke(s, p), sub(d, scale(s.a, dot(d, s.a)))];
  const a = dot(e, e);
  if (a < 1e-12) return Infinity;
  const b = dot(e, v);
  return (Math.sqrt(Math.max(0, b * b - a * (dot(v, v) - s.r * s.r))) - b) / a;
}

/** A flat map of a face that has stickers: plane, unrolled cylinder, or a ball seen square to its middle. */
export interface Chart {
  readonly s: Exclude<Surf, Pillow | Egg>;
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
  if (s.kind === 'pillow' || s.kind === 'egg') throw new Error('No stickers on a pillow or an egg');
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
