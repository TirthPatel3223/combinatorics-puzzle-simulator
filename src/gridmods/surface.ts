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
  /** Two flat faces at right angles, at the distances d and e (d as well, if not given), that run into each other over a round edge of radius r: one face with one colour. */
  | { readonly kind: 'bend'; readonly u: Vec3; readonly w: Vec3; readonly d: number; readonly r: number; readonly e?: number }
  | Scoop
  /**
   * An upright outline round the front axis, the same on the left as on the right: its distance from the axis at angles
   * from the top (0) to the bottom (180 degrees), with a smooth line through them. It may have a dent, as a heart has.
   */
  | { readonly kind: 'outline'; readonly knots: readonly (readonly [degrees: number, r: number])[] }
  /** The front and the back of a five-pointed star: |z| below a height that falls from a flat middle towards the rim. */
  | ({ readonly kind: 'roof' } & Roof)
  /** The inside of one side of a wavy cube, across an axis; how far out it is over (u, v): f0 + f1 (u² + v²) + f2 u²v² + f3 (u⁴ + v⁴). */
  | { readonly kind: 'wavy'; readonly k: 0 | 1 | 2; readonly side: 1 | -1; readonly f: readonly [number, number, number, number]; readonly at?: Height; readonly fold?: Height }
  /** A part of a face, negative inside: the distance to its border, for a face's `only` list. */
  | { readonly kind: 'region'; readonly f: (p: Vec3) => number }
  /** A ball with a cap round the end of its axis, then rings of equal angles, and grooves between them. */
  | { readonly kind: 'ridged'; readonly c: Vec3; readonly a: Vec3; readonly r: number; readonly depth: number; readonly cap: number; readonly ring: number };

/**
 * A twisted strip hollowed out along an edge of a cube with half its width 1 and its middle at `at`: the edge runs along a, between
 * the sides u and w = a × u. On each side the strip ends at an arc of radius r that leaves the edge at one of its two corners, on the
 * side w at the end a, on the side u at the other end. In between it is dented by `dent`.
 */
export interface Scoop {
  readonly kind: 'scoop';
  readonly a: Vec3;
  readonly u: Vec3;
  readonly w: Vec3;
  readonly at: Vec3;
  readonly r: number;
  readonly dent: number;
}
export const scoop = (a: Vec3, u: Vec3, at: Vec3, r: number, dent: number): Scoop => ({ kind: 'scoop', a, u, w: cross(a, u), at, r, dent });

/** How deep the arc on the side w is below the side u, at a place s along the edge, and how fast that grows. For the other side: at -s. */
export function dip(r: number, s: number): readonly [depth: number, slope: number] {
  const x = Math.min(0.95 * r, Math.max(0, 1 - s));
  const y = Math.sqrt(r * r - x * x);
  // Never quite 0, or the strip would have no width at the corner.
  return [Math.max(1e-3, r - y), -x / y];
}
const held = (x: number) => Math.min(1, Math.max(0, x));
/** Below 1 where the strip is hollowed out, and how fast that grows with the place along the edge and the depths below u and w. */
function hollow({ a, u, w, at, r, dent }: Scoop, p: Vec3): { f: number; ds: number; du: number; dw: number } {
  const q = sub(p, at);
  const s = dot(a, q);
  const [[da, sa], [db, sb]] = [dip(r, s), dip(r, -s)];
  const [x, y] = [(1 - dot(u, q)) / da, (1 - dot(w, q)) / db];
  const fx = 1 - (x > 0 && x < 1 ? dent * held(y) : 0);
  const fy = 1 - (y > 0 && y < 1 ? dent * held(x) : 0);
  return { f: x + y - dent * held(x) * held(y), ds: (-fx * x * sa) / da + (fy * y * sb) / db, du: fx / da, dw: fy / db };
}
/** The strip across the edge as fractions of the two depths: how far below u it is at a fraction y below w. */
export const across = (dent: number, y: number): number => (y > 1 ? (1 - y) / (1 - dent) : y < 0 ? 1 - y : (1 - y) / (1 - dent * y));

/**
 * A side of a body by a height of its own over (u, v), the two coordinates after its axis; f[0] is then only the most it
 * reaches. Stickers can be laid on it.
 */
export type Height = (u: number, v: number) => number;
export const relief = (k: 0 | 1 | 2, side: 1 | -1, top: number, at: Height, fold?: Height): Surf => ({ kind: 'wavy', k, side, f: [top, 0, 0, 0], at, fold });
export const region = (f: (p: Vec3) => number): Surf => ({ kind: 'region', f });

/** A star with a tip at the top, measured at its sharp corners. Every tip has a long slope and two steeper ones beside it. */
export interface Roof {
  /** Distance of a tip and of a notch from the middle, and the rim's height there. */
  readonly tip: number;
  readonly notch: number;
  readonly atTip: number;
  readonly atNotch: number;
  /** How fast a tip's long slope falls outwards. */
  readonly slope: number;
  /** Where on the way to a notch the steeper slopes begin. */
  readonly inner: number;
  /** Height of the flat middle. */
  readonly cap: number;
}

export const plane = (n: Vec3, d = 0): Surf => ({ kind: 'plane', n: normalize(n), d });
export const ball = (c: Vec3, r: number): Surf => ({ kind: 'ball', c, r });
export const cylinder = (q: Vec3, a: Vec3, r: number): Surf => ({ kind: 'cylinder', q, a: normalize(a), r });

export const bend = (u: Vec3, w: Vec3, d: number, r: number, e?: number): Surf => ({ kind: 'bend', u, w, d, r, ...(e === undefined ? {} : { e }) });

export const wavy = (k: 0 | 1 | 2, side: 1 | -1, f: readonly [number, number, number, number]): Surf => ({ kind: 'wavy', k, side, f });
export const ridged = (c: Vec3, a: Vec3, r: number, depth: number, cap: number, ring: number): Surf => ({ kind: 'ridged', c, a: normalize(a), r, depth, cap, ring });

/** How far out a wavy side is over a point, and how fast that grows along the two directions in it. */
export function wave({ f, at }: Extract<Surf, { kind: 'wavy' }>, u: number, v: number): readonly [h: number, du: number, dv: number] {
  if (at) {
    const e = 1e-5;
    return [at(u, v), (at(u + e, v) - at(u - e, v)) / (2 * e), (at(u, v + e) - at(u, v - e)) / (2 * e)];
  }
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

export const roof = (r: Roof): Surf => ({ kind: 'roof', ...r });

const FIFTH = Math.PI / 5;
/** The star's rim, seen from the front, its tips and notches rounded with these radii. */
export function starOutline({ tip, notch }: Pick<Roof, 'tip' | 'notch'>, tipRound: number, notchRound: number): Surf {
  const [nx, ny] = [notch * Math.cos(FIFTH), notch * Math.sin(FIFTH)];
  const l = Math.hypot(tip - nx, ny);
  const [ex, ey] = [ny / l, (tip - nx) / l]; // outward normal of the side beside the tip
  const line = ex * tip;
  const tipMid = tip - tipRound / ex;
  // The notch's ball lies outside, on the ray through the notch.
  const across = ex * Math.cos(FIFTH) + ey * Math.sin(FIFTH);
  const notchMid = (line + notchRound) / across;
  const at = (a: number): number => {
    const flat = line / (ex * Math.cos(a) + ey * Math.sin(a));
    // Where the balls touch the side.
    const t = Math.atan2(tipRound * ey, tipMid + tipRound * ex);
    const v = Math.atan2(notchMid * Math.sin(FIFTH) - notchRound * ey, notchMid * Math.cos(FIFTH) - notchRound * ex);
    if (a < t) return tipMid * Math.cos(a) + Math.sqrt(tipRound ** 2 - (tipMid * Math.sin(a)) ** 2);
    const b = FIFTH - a;
    return a > v ? notchMid * Math.cos(b) - Math.sqrt(notchRound ** 2 - (notchMid * Math.sin(b)) ** 2) : flat;
  };
  return outline(Array.from({ length: 181 }, (_, i) => {
    const a = ((i * Math.PI) / 180) % (2 * FIFTH);
    return [i, at(Math.min(a, 2 * FIFTH - a))] as const;
  }));
}

/** How far the edges between two slopes are blurred. */
const BLUR = 0.012;
/** The roof's height over a point. */
export function heightOf(s: Roof, x: number, y: number): number {
  const r = Math.hypot(x, y);
  // Folded onto half a tip: 0 along its middle, a tenth of a turn at the notch.
  const turn = Math.abs(Math.atan2(x, y));
  const part = turn - 2 * FIFTH * Math.round(turn / (2 * FIFTH));
  const a = FIFTH - Math.hypot(FIFTH - Math.abs(part), 0.02);
  const [px, py] = [r * Math.cos(a), Math.hypot(r * Math.sin(a), BLUR) - BLUR];
  const long = (u: number) => s.atTip + s.slope * (s.tip - u);
  const [vx, vy] = [s.notch * Math.cos(FIFTH), s.notch * Math.sin(FIFTH)];
  const [ix, iy] = [s.inner * Math.cos(FIFTH), s.inner * Math.sin(FIFTH)];
  // The plane through the tip, the notch and the inner point.
  const [a1, b1, c1] = [vx - s.tip, vy, s.atNotch - s.atTip];
  const [a2, b2, c2] = [ix - s.tip, iy, long(ix) - s.atTip];
  const det = a1 * b2 - a2 * b1;
  const steep = s.atTip + ((c1 * b2 - c2 * b1) / det) * (px - s.tip) + ((a1 * c2 - a2 * c1) / det) * py;
  const least = (p: number, q: number) => (p + q - Math.hypot(p - q, BLUR)) / 2;
  return least(least(long(px), steep), s.cap);
}
/** The height and its slope in x and y. */
export function roofAt(s: Roof, x: number, y: number): readonly [h: number, dx: number, dy: number] {
  const e = 1e-5;
  return [heightOf(s, x, y), (heightOf(s, x + e, y) - heightOf(s, x - e, y)) / (2 * e), (heightOf(s, x, y + e) - heightOf(s, x, y - e)) / (2 * e)];
}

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
  for (let end = knots.length - 2; i < end; ) {
    const mid = (i + end) >> 1;
    if (knots[mid + 1][0] * D < at) i = mid + 1;
    else end = mid;
  }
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
  if (s.kind === 'bend') {
    const [a, b] = [dot(s.u, p) - s.d + s.r, dot(s.w, p) - (s.e ?? s.d) + s.r];
    return (a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b)) - s.r;
  }
  if (s.kind === 'scoop') {
    const { f, ds, du, dw } = hollow(s, p);
    return (1 - f) / Math.hypot(ds, du, dw);
  }
  if (s.kind === 'outline') {
    const [r, slope] = reach(s, Math.atan2(p[0], p[1]));
    return (Math.hypot(p[0], p[1]) - r) / Math.hypot(1, slope / r);
  }
  if (s.kind === 'roof') {
    const [h, dx, dy] = roofAt(s, p[0], p[1]);
    return (Math.abs(p[2]) - h) / Math.hypot(1, dx, dy);
  }
  if (s.kind === 'wavy') {
    const [h, du, dv] = wave(s, p[(s.k + 1) % 3], p[(s.k + 2) % 3]);
    return (s.side * p[s.k] - h) / Math.hypot(1, du, dv);
  }
  if (s.kind === 'ridged') return length(sub(p, s.c)) - ridge(s, tilt(s, p))[0];
  if (s.kind === 'region') return s.f(p);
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
  if (s.kind === 'bend') {
    const [a, b] = [dot(s.u, p) - s.d + s.r, dot(s.w, p) - (s.e ?? s.d) + s.r];
    return a > 0 && b > 0 ? normalize(add(scale(s.u, a), scale(s.w, b))) : a > b ? s.u : s.w;
  }
  if (s.kind === 'scoop') {
    const { ds, du, dw } = hollow(s, p);
    return normalize(add(scale(s.a, -ds), add(scale(s.u, du), scale(s.w, dw))));
  }
  if (s.kind === 'outline') {
    const angle = Math.atan2(p[0], p[1]);
    const [r, slope] = reach(s, angle);
    const [x, y] = [Math.sin(angle), Math.cos(angle)];
    return normalize([x - (y * slope) / r, y + (x * slope) / r, 0]);
  }
  if (s.kind === 'roof') {
    const [, dx, dy] = roofAt(s, p[0], p[1]);
    return normalize([-dx, -dy, p[2] < 0 ? -1 : 1]);
  }
  if (s.kind === 'wavy') {
    const [, du, dv] = wave(s, p[(s.k + 1) % 3], p[(s.k + 2) % 3]);
    const n = [0, 0, 0];
    [n[s.k], n[(s.k + 1) % 3], n[(s.k + 2) % 3]] = [s.side, -du, -dv];
    return normalize(n as unknown as Vec3);
  }
  if (s.kind === 'region') {
    const e = 1e-5;
    const along = (k: number) => s.f(p.map((x, i) => (i === k ? x + e : x)) as unknown as Vec3) - s.f(p.map((x, i) => (i === k ? x - e : x)) as unknown as Vec3);
    return normalize([along(0), along(1), along(2)]);
  }
  // A ridged ball counts as smooth here: its rings are drawn by ridged.ts.
  return normalize(s.kind === 'ball' || s.kind === 'ridged' ? sub(p, s.c) : spoke(s, p));
}

/** Two unit vectors square to a and to each other, with u × w = a. */
export function frameOf(a: Vec3): readonly [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], a));
  return [u, cross(a, u)];
}

/** A flat map of a face: plane, unrolled cylinder or round edge, or a ball seen square to its middle. */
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
  if (s.kind === 'bend') {
    // Unrolled from the middle of the round edge.
    const e = cross(s.u, s.w);
    const half = (Math.PI / 4) * s.r;
    return {
      s,
      to: (p) => {
        const [a, b] = [dot(s.u, p) - s.d + s.r, dot(s.w, p) - (s.e ?? s.d) + s.r];
        return [a > 0 && b > 0 ? Math.atan2(b, a) * s.r - half : a > b ? b - half : half - a, dot(e, p)];
      },
      from: (x, y, lift) => {
        const t = Math.min(1, Math.max(0, (x + half) / (2 * half))) * (Math.PI / 2);
        const [flatU, flatW] = [Math.min(0, half - x), Math.min(0, x + half)];
        const [a, b] = [s.d - s.r + (s.r + lift) * Math.cos(t) + flatU, (s.e ?? s.d) - s.r + (s.r + lift) * Math.sin(t) + flatW];
        return add(add(scale(s.u, a), scale(s.w, b)), scale(e, y));
      },
    };
  }
  if (s.kind === 'scoop') {
    // Seen square to the side that this end of the strip is almost level with.
    const far = dot(s.a, sub(middle, s.at)) > 0;
    const [x, y, out] = far ? [s.w, s.a, s.u] : [s.a, s.u, s.w];
    return {
      s,
      to: (p) => [dot(x, sub(p, s.at)), dot(y, sub(p, s.at))],
      from: (i, j, lift) => {
        const along = far ? j : i;
        const [near, other] = [dip(s.r, far ? along : -along)[0], dip(s.r, far ? -along : along)[0]];
        const h = 1 - near * across(s.dent, (1 - (far ? i : j)) / other);
        const p = add(s.at, add(scale(out, h), add(scale(x, i), scale(y, j))));
        return lift ? add(p, scale(normalAt(s, p), lift)) : p;
      },
    };
  }
  if (s.kind === 'puffed') {
    // A dome seen square to the side that lies most towards `middle`.
    const n = normalize(s.n.reduce((a, b) => (dot(b, middle) > dot(a, middle) ? b : a)));
    const [u, w] = frameOf(n);
    const depth = 1 / swell(s, n).f;
    const over = (q: Vec3): Vec3 => {
      // Newton's way from the dome's depth: the swelling is convex and grows outwards, so it closes in from any start.
      for (let t = depth, i = 0; i < 40; i++) {
        const p = add(q, scale(n, t));
        const { f, g } = swell(s, p);
        const rise = dot(g, n);
        if (Math.abs(f - 1) < 1e-10) return p;
        if (rise <= 1e-9) break;
        t -= (f - 1) / rise;
      }
      // Beside the dome nothing lies over q; the nearest it has is on the way to the middle.
      return scale(q, 1 / swell(s, q).f);
    };
    return {
      s,
      to: (p) => [dot(p, u), dot(p, w)],
      from: (x, y, lift) => {
        const p = over(add(scale(u, x), scale(w, y)));
        return add(p, scale(normalAt(s, p), lift));
      },
    };
  }
  if (s.kind === 'wavy' && s.at) {
    // Seen square to the side; the two directions in this order so that x × y looks outwards.
    const [i, j] = s.side > 0 ? [(s.k + 1) % 3, (s.k + 2) % 3] : [(s.k + 2) % 3, (s.k + 1) % 3];
    return {
      s,
      to: (p) => [p[i], p[j]],
      from: (x, y, lift) => {
        const p = [0, 0, 0];
        [p[i], p[j]] = [x, y];
        p[s.k] = s.side * wave(s, p[(s.k + 1) % 3], p[(s.k + 2) % 3])[0];
        return add(p as unknown as Vec3, scale(normalAt(s, p as unknown as Vec3), lift));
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
