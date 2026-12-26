/**
 * The surfaces that bound a puzzle and cut it: signed distance (negative inside) and outward normal. Every cut is a plane
 * or a surface of revolution about the axis its layer turns on, so that turning the layer never makes it collide.
 */

import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';

/** Height over the distance from the axis: a smooth curve through the points, straight beyond the first and the last. */
export type Profile = readonly (readonly [l: number, h: number])[];

export type Surf =
  /** The half-space n·p < d. */
  | { readonly kind: 'plane'; readonly n: Vec3; readonly d: number }
  | { readonly kind: 'ball'; readonly c: Vec3; readonly r: number }
  /** The inside of a cylinder round the line q + s·a. */
  | { readonly kind: 'cylinder'; readonly q: Vec3; readonly a: Vec3; readonly r: number }
  /** What lies below a turned surface: h < curve(l), with h and l measured along and from the axis a through q. */
  | { readonly kind: 'lathe'; readonly q: Vec3; readonly a: Vec3; readonly curve: Profile }
  /** Everything but a layer whose half section is an outline of points (l, h), closed along the axis; `off` thins the layer. */
  | { readonly kind: 'spin'; readonly a: Vec3; readonly outline: Profile; readonly off: number }
  /** The half-space n·p < d (n level) turned about the y axis by `rate` radians per unit of height and `start` at height 0. */
  | { readonly kind: 'twist'; readonly n: Vec3; readonly d: number }
  /**
   * A face of a tetrahedron with straight edges, puffed up from each of its corners like a cone: `rise` is how high it
   * stands over the middle of its corner, at distance 1 from it. `corners` are the tetrahedron's, `face` the one across.
   */
  | { readonly kind: 'dome'; readonly corners: readonly Vec3[]; readonly face: number; readonly rise: number }
  /** The inside of a square column along a through the centre: `half` its side, u square to a side, r the radius of its corners. */
  | { readonly kind: 'column'; readonly a: Vec3; readonly u: Vec3; readonly half: number; readonly r: number }
  /** What lies below two planes at once, the edge between them rounded to radius r. */
  | { readonly kind: 'wedge'; readonly n: Vec3; readonly m: Vec3; readonly d: number; readonly r: number };

export type Lathe = Extract<Surf, { kind: 'lathe' }>;
type Spin = Extract<Surf, { kind: 'spin' }>;
type Twist = Extract<Surf, { kind: 'twist' }>;
type Wedge = Extract<Surf, { kind: 'wedge' }>;
export type Dome = Extract<Surf, { kind: 'dome' }>;

const O: Vec3 = [0, 0, 0];
export const plane = (n: Vec3, d = 0): Surf => ({ kind: 'plane', n: normalize(n), d });
export const ball = (c: Vec3, r: number): Surf => ({ kind: 'ball', c, r });
export const cylinder = (q: Vec3, a: Vec3, r: number): Surf => ({ kind: 'cylinder', q, a: normalize(a), r });
export const lathe = (a: Vec3, curve: Profile, q: Vec3 = O): Surf => ({ kind: 'lathe', q, a: normalize(a), curve });
/** Everything but the cone of half-angle w about a with its tip at q: the layer is the inside of the cone. */
export const cone = (a: Vec3, w: number, q: Vec3 = O): Surf => lathe(a, [[0, 0], [1, 1 / Math.tan(w)]], q);
export const spin = (a: Vec3, outline: Profile): Surf => ({ kind: 'spin', a: normalize(a), outline, off: 0 });
export const dome = (corners: readonly Vec3[], face: number, rise: number): Surf => ({ kind: 'dome', corners, face, rise });
export const column = (a: Vec3, u: Vec3, half: number, r: number): Surf => ({ kind: 'column', a: normalize(a), u: normalize(u), half, r });
export const wedge = (n: Vec3, m: Vec3, d: number, r: number): Surf => ({ kind: 'wedge', n: normalize(n), m: normalize(m), d, r });

/** The curve's height and slope at l. */
export function curveAt(c: Profile, l: number): readonly [number, number] {
  const n = c.length;
  const slope = (i: number) => (c[i + 1][1] - c[i][1]) / (c[i + 1][0] - c[i][0]);
  if (n === 2 || l <= c[0][0]) return [c[0][1] + (l - c[0][0]) * slope(0), slope(0)];
  if (l >= c[n - 1][0]) return [c[n - 1][1] + (l - c[n - 1][0]) * slope(n - 2), slope(n - 2)];
  let i = 0;
  while (l > c[i + 1][0]) i++;
  const m0 = i ? (slope(i - 1) + slope(i)) / 2 : slope(0);
  const m1 = i < n - 2 ? (slope(i) + slope(i + 1)) / 2 : slope(n - 2);
  const w = c[i + 1][0] - c[i][0];
  const t = (l - c[i][0]) / w;
  const [a, b] = [c[i][1], c[i + 1][1]];
  return [
    (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * w * m0 + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * w * m1,
    ((6 * t * t - 6 * t) * (a - b)) / w + (3 * t * t - 4 * t + 1) * m0 + (3 * t * t - 2 * t) * m1,
  ];
}

/** Height along an axis, distance from it, and the direction away from it. */
export function polar(q: Vec3, a: Vec3, p: Vec3): { h: number; l: number; e: Vec3 } {
  const v = sub(p, q);
  const h = dot(v, a);
  const r = sub(v, scale(a, h));
  const l = length(r);
  return { h, l, e: l > 1e-12 ? scale(r, 1 / l) : frameOf(a)[0] };
}

/**
 * Distance into the layer's half section (negative outside), and the direction in which it grows. The outline runs from
 * the axis outwards and back to it above, so the layer lies on its left; its last stretch, along the axis, is no border.
 */
function into({ outline: o }: Spin, l: number, h: number): readonly [number, number, number] {
  let grid = grids.get(o);
  if (!grid) grids.set(o, (grid = gridOf(o)));
  const [i, j] = [Math.floor(l / CELL), Math.floor((h + REACH) / CELL)];
  const inGrid = i >= 0 && i < COLS && j >= 0 && j < ROWS;
  let best = Infinity;
  let g: readonly [number, number] = [0, 1];
  for (const k of inGrid ? (grid.near[j * COLS + i] ??= nearest(o, (i + 0.5) * CELL, (j + 0.5) * CELL - REACH)) : grid.all) {
    if (k === o.length - 1) continue;
    const [a, b] = [o[k], o[k + 1]];
    const [dl, dh] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((l - a[0]) * dl + (h - a[1]) * dh) / (dl * dl + dh * dh)));
    const [x, y] = [l - a[0] - t * dl, h - a[1] - t * dh];
    const d = x * x + y * y;
    if (d >= best) continue;
    best = d;
    const side = Math.hypot(dl, dh);
    g = d > 1e-12 ? [x / Math.sqrt(d), y / Math.sqrt(d)] : [-dh / side, dl / side];
  }
  best = Math.sqrt(best);
  let isIn = false;
  for (const k of inGrid ? grid.across[j] : grid.all) {
    const [a, b] = [o[k], o[(k + 1) % o.length]];
    if (a[1] > h !== b[1] > h && l < a[0] + ((h - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) isIn = !isIn;
  }
  const sign = isIn || best <= 1e-6 ? 1 : -1;
  return [isIn ? best : -best, g[0] * sign, g[1] * sign];
}

/** For each cell of a grid over the half section, the stretches of the outline that can be nearest to a point in it, and for each row those it may cross. */
interface OutlineGrid {
  readonly near: (readonly number[] | undefined)[];
  readonly across: readonly (readonly number[])[];
  readonly all: readonly number[];
}
const [CELL, REACH] = [0.05, 2.5];
const [COLS, ROWS] = [Math.round(REACH / CELL), Math.round((2 * REACH) / CELL)];
const grids = new WeakMap<object, OutlineGrid>();
function gridOf(o: Spin['outline']): OutlineGrid {
  const all = o.map((_, k) => k);
  const across = Array.from({ length: ROWS }, (_, j) => {
    const [low, high] = [j * CELL - REACH - 1e-9, (j + 1) * CELL - REACH + 1e-9];
    return all.filter((k) => Math.min(o[k][1], o[(k + 1) % o.length][1]) <= high && Math.max(o[k][1], o[(k + 1) % o.length][1]) >= low);
  });
  return { near: new Array(COLS * ROWS), across, all };
}
function nearest(o: Spin['outline'], l: number, h: number): readonly number[] {
  const far = o.slice(0, -1).map((a, k) => {
    const b = o[k + 1];
    const [dl, dh] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((l - a[0]) * dl + (h - a[1]) * dh) / (dl * dl + dh * dh)));
    return Math.hypot(l - a[0] - t * dl, h - a[1] - t * dh);
  });
  // No point of the cell is further from its middle than half a diagonal.
  const most = Math.min(...far) + CELL * Math.SQRT2 + 1e-9;
  return far.flatMap((d, k) => (d <= most ? [k] : []));
}

/**
 * A side of a cube wrung by a quarter turn, whose ridges are straight: its level normal at height y, how that changes with
 * y, how far out it is there, and how that changes.
 */
const twisted = (s: Twist, y: number): readonly [m: Vec3, dm: Vec3, h: number, dh: number] => {
  const t = Math.PI / 4 - Math.atan(y);
  const [c, k] = [Math.cos(t), Math.sin(t)];
  const w = -1 / (1 + y * y);
  const h = Math.sqrt((1 + y * y) / 2);
  return [[s.n[0] * c + s.n[2] * k, 0, s.n[2] * c - s.n[0] * k], [(s.n[2] * c - s.n[0] * k) * w, 0, -(s.n[0] * c + s.n[2] * k) * w], h, y / (2 * h)];
};

/** Half the angle of a face's corner, as a slope. */
const HALF = Math.tan(Math.PI / 6);
/** The radius of a dome's cross section at distance 1 from its corner, and the slope of its edge there. */
export const domeArc = (rise: number) => {
  const r = (HALF * HALF + rise * rise) / (2 * rise);
  return { r, most: HALF };
};

/** How high a dome stands over the point of its flat face under p. The three cones run into each other softly. */
export function domeHeight({ corners, face, rise }: Dome, p: Vec3): number {
  const { r } = domeArc(rise);
  const top = corners[face];
  const size = length(top);
  const up = dot(p, top) / (size * size);
  // The point of the flat face under p, from the middle of the face.
  const q = sub(p, scale(top, up));
  let sum = 0;
  let low = Infinity;
  for (let c = 0; c < 4; c++) {
    if (c === face) continue;
    // A corner seen from the middle of the face.
    const [x, y, z] = [corners[c][0] + top[0] / 3, corners[c][1] + top[1] / 3, corners[c][2] + top[2] / 3];
    const far = Math.hypot(x, y, z);
    const s = far - (q[0] * x + q[1] * y + q[2] * z) / far;
    const l2 = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2;
    if (s <= 0) return -Math.sqrt(l2);
    const u = Math.sqrt(Math.max(0, l2 - s * s)) / s;
    const h = u < 0.97 * r ? s * (Math.sqrt(r * r - u * u) - r + rise) : s * (0.243 * r - r + rise - 4 * (u - 0.97 * r));
    low = Math.min(low, h);
    if (low > 1e-9) sum += h ** -5;
  }
  return low <= 1e-9 ? low : sum ** -0.2;
}

/** The face of the tetrahedron a point is under. */
const sectorOf = (corners: readonly Vec3[], p: Vec3): number => corners.reduce((b, v, i) => (dot(v, p) < dot(corners[b], p) ? i : b), 0);

/** Square to a dome, not made a unit, with 1 along the face's own normal; and how far p is above it along that normal. */
function domeAt(s: Dome, p: Vec3): { g: Vec3; h: number } {
  const n = scale(normalize(s.corners[s.face]), -1);
  const [u, w] = frameOf(n);
  const E = 1e-4;
  const h = domeHeight(s, p);
  const slope = (d: Vec3) => (domeHeight(s, add(p, scale(d, E))) - h) / E;
  return { g: sub(n, add(scale(u, slope(u)), scale(w, slope(w)))), h: dot(n, p) - length(s.corners[s.face]) / 3 - h };
}

/** Seen along the rounded edge: the middle of its circle and the two directions square to the faces, or null off the rounding. */
function ridge(s: Wedge, p: Vec3): { c: Vec3; v: Vec3; on: boolean } {
  // The middle lies on the bisector, r under both faces.
  const k = dot(s.n, s.m);
  const c = scale(add(s.n, s.m), (s.d - s.r) / (1 + k));
  const e = normalize(cross(s.n, s.m));
  const w = sub(p, c);
  const v = sub(w, scale(e, dot(w, e)));
  const [a, b] = [dot(v, s.n), dot(v, s.m)];
  // Between the two normals: a combination of both with positive weights.
  return { c, v, on: a - k * b > 0 && b - k * a > 0 };
}

/** Seen along a square column: how far p is from its rounded sides, and the direction away from them. */
function beside({ a, u, half, r }: Extract<Surf, { kind: 'column' }>, p: Vec3): { d: number; n: Vec3 } {
  const w = cross(a, u);
  const [x, y] = [dot(p, u), dot(p, w)];
  const [dx, dy] = [Math.abs(x) - half + r, Math.abs(y) - half + r];
  const [sx, sy] = [x < 0 ? -1 : 1, y < 0 ? -1 : 1];
  if (dx > 0 && dy > 0) {
    const l = Math.hypot(dx, dy);
    return { d: l - r, n: add(scale(u, (sx * dx) / l), scale(w, (sy * dy) / l)) };
  }
  return dx > dy ? { d: dx - r, n: scale(u, sx) } : { d: dy - r, n: scale(w, sy) };
}

export function gap(s: Surf, p: Vec3): number {
  switch (s.kind) {
    case 'column':
      return beside(s, p).d;
    case 'plane':
      return dot(s.n, p) - s.d;
    case 'ball':
      return length(sub(p, s.c)) - s.r;
    case 'cylinder':
      return polar(s.q, s.a, p).l - s.r;
    case 'lathe': {
      const { h, l } = polar(s.q, s.a, p);
      const [f, g] = curveAt(s.curve, l);
      return (h - f) / Math.sqrt(1 + g * g);
    }
    case 'spin': {
      const { h, l } = polar(O, s.a, p);
      return into(s, l, h)[0] - s.off;
    }
    case 'twist': {
      const [m, dm, h, dh] = twisted(s, p[1]);
      return (dot(m, p) - h - s.d) / Math.sqrt(1 + (dot(dm, p) - dh) ** 2);
    }
    case 'dome': {
      // The domes stand steeply over the edges, so each face only bounds what is under it.
      const own = sectorOf(s.corners, p);
      if (own !== s.face) return (dot(sub(s.corners[own], s.corners[s.face]), p) / length(s.corners[own])) * 0.6;
      const { g, h } = domeAt(s, p);
      return h / length(g);
    }
    case 'wedge': {
      const { v, on } = ridge(s, p);
      return on ? length(v) - s.r : Math.max(dot(s.n, p), dot(s.m, p)) - s.d;
    }
  }
}

/** The same for a surface that goes on past the part that bounds the body. */
export function openGap(s: Surf, p: Vec3): number {
  if (s.kind !== 'dome') return gap(s, p);
  const { g, h } = domeAt(s, p);
  return h / length(g);
}

export function normalAt(s: Surf, p: Vec3): Vec3 {
  switch (s.kind) {
    case 'column':
      return beside(s, p).n;
    case 'plane':
      return s.n;
    case 'ball':
      return normalize(sub(p, s.c));
    case 'cylinder':
      return polar(s.q, s.a, p).e;
    case 'lathe': {
      const { l, e } = polar(s.q, s.a, p);
      const g = curveAt(s.curve, l)[1];
      return normalize(sub(s.a, scale(e, g)));
    }
    case 'spin': {
      const { h, l, e } = polar(O, s.a, p);
      const [, gl, gh] = into(s, l, h);
      return normalize(add(scale(e, gl), scale(s.a, gh)));
    }
    case 'twist': {
      const [m, dm, , dh] = twisted(s, p[1]);
      return normalize([m[0], dot(dm, p) - dh, m[2]]);
    }
    case 'dome':
      return normalize(domeAt(s, p).g);
    case 'wedge': {
      const { v, on } = ridge(s, p);
      return on ? normalize(v) : dot(s.n, p) > dot(s.m, p) ? s.n : s.m;
    }
  }
}

/** Distance along a face to a surface that crosses it, from its distance through space. */
export const along = (r: Surf, p: Vec3, n: Vec3): number => gap(r, p) / Math.sqrt(Math.max(1e-3, 1 - dot(normalAt(r, p), n) ** 2));

/** Moved outwards. */
export function grown(s: Surf, by: number): Surf {
  switch (s.kind) {
    case 'plane':
    case 'twist':
      return { ...s, d: s.d + by };
    case 'wedge':
      return { ...s, d: s.d + by, r: s.r + by };
    case 'column':
      return { ...s, half: s.half + by, r: Math.max(0, s.r + by) };
    case 'dome':
      throw new Error('A dome only bounds bodies');
    case 'spin':
      return { ...s, off: s.off + by };
    case 'lathe':
      return { ...s, curve: s.curve.length === 2 ? s.curve.map(([l, h]) => [l, h + by * Math.hypot(1, curveAt(s.curve, l)[1])] as const) : s.curve.map(([l, h]) => {
        const g = curveAt(s.curve, l)[1];
        const m = Math.hypot(1, g);
        return [l - (by * g) / m, h + by / m] as const;
      }) };
    default:
      return { ...s, r: s.r + by };
  }
}

/** Turned about the origin. Twisted faces only bound bodies and are never turned. */
export function moved(s: Surf, m: Mat3): Surf {
  const f = (v: Vec3) => mat3Vec(m, v);
  switch (s.kind) {
    case 'plane':
      return { ...s, n: f(s.n) };
    case 'ball':
      return { ...s, c: f(s.c) };
    case 'cylinder':
    case 'lathe':
      return { ...s, q: f(s.q), a: f(s.a) };
    case 'spin':
      return { ...s, a: f(s.a) };
    case 'column':
      return { ...s, a: f(s.a), u: f(s.u) };
    case 'wedge':
      return { ...s, n: f(s.n), m: f(s.m) };
    case 'twist':
    case 'dome':
      throw new Error('Twisted and domed faces cannot be turned');
  }
}

/** Two unit vectors square to a and to each other, with u × w = a. */
export function frameOf(a: Vec3): readonly [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], a));
  return [u, cross(a, u)];
}

/** A flat map of a face, true to scale near the point it is made for. */
export interface Chart {
  readonly s: Surf;
  to(p: Vec3): readonly [number, number];
  /** The point over (x, y), raised by `lift` along the normal. */
  from(x: number, y: number, lift: number): Vec3;
}

export function chartOf(s: Surf, middle: Vec3): Chart {
  switch (s.kind) {
    case 'plane': {
      const [u, w] = frameOf(s.n);
      const o = scale(s.n, s.d);
      return { s, to: (p) => [dot(p, u), dot(p, w)], from: (x, y, lift) => add(add(o, scale(s.n, lift)), add(scale(u, x), scale(w, y))) };
    }
    case 'cylinder': {
      const { e } = polar(s.q, s.a, middle);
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
    case 'ball': {
      // Distances and directions from the middle are true.
      const n = normalize(sub(middle, s.c));
      const [u, w] = frameOf(n);
      return {
        s,
        to: (p) => {
          const v = normalize(sub(p, s.c));
          const [x, y] = [dot(v, u), dot(v, w)];
          const l = Math.hypot(x, y);
          const k = l > 1e-9 ? (Math.atan2(l, dot(v, n)) * s.r) / l : s.r;
          return [x * k, y * k];
        },
        from: (x, y, lift) => {
          const l = Math.hypot(x, y);
          const t = l / s.r;
          const out = l > 1e-9 ? scale(add(scale(u, x), scale(w, y)), Math.sin(t) / l) : O;
          return add(s.c, scale(add(scale(n, Math.cos(t)), out), s.r + lift));
        },
      };
    }
    case 'lathe': {
      // A cone unrolled: only straight profiles bound a body.
      const g = curveAt(s.curve, 1)[1];
      const tip = add(s.q, scale(s.a, curveAt(s.curve, 0)[0]));
      const m = Math.hypot(1, g);
      const { e } = polar(tip, s.a, middle);
      const f = cross(s.a, e);
      return {
        s,
        to: (p) => {
          const v = sub(p, tip);
          const t = Math.atan2(dot(v, f), dot(v, e)) / m;
          const r = Math.hypot(dot(v, f), dot(v, e)) * m;
          return [r * Math.sin(t), r * Math.cos(t)];
        },
        from: (x, y, lift) => {
          const l = Math.hypot(x, y) / m;
          const t = Math.atan2(x, y) * m;
          const out = add(scale(e, Math.cos(t)), scale(f, Math.sin(t)));
          return add(add(tip, add(scale(out, l), scale(s.a, l * g))), scale(normalize(sub(s.a, scale(out, g))), lift));
        },
      };
    }
    case 'spin':
    case 'column':
      throw new Error('This surface only cuts');
    case 'dome': {
      // Seen from in front of the face.
      const n = scale(normalize(s.corners[s.face]), -1);
      const [u, w] = frameOf(n);
      const o = scale(s.corners[s.face], -1 / 3);
      const flat = sub(middle, scale(n, dot(sub(middle, o), n)));
      if (length(sub(flat, o)) > 0.5) {
        // A corner's cone unrolled across: y runs along its middle.
        const tip = s.corners.reduce((a, b) => (b !== s.corners[s.face] && length(sub(b, flat)) < length(sub(a, flat)) ? b : a), s.corners[s.face]);
        const m = normalize(sub(o, tip));
        const side = cross(m, n);
        const { r } = domeArc(s.rise);
        return {
          s,
          to: (p) => {
            const v = sub(p, tip);
            const y = Math.max(1e-3, dot(v, m));
            return [Math.asin(Math.max(-1, Math.min(1, dot(v, side) / y / r))) * r * y, y];
          },
          from: (x, y, lift) => {
            const long = Math.max(1e-3, y);
            const t = Math.max(-1.55, Math.min(1.55, x / (r * long)));
            const q = add(tip, add(scale(m, long), scale(side, r * Math.sin(t) * long)));
            const p = add(q, scale(n, domeHeight(s, q)));
            return lift ? add(p, scale(normalAt(s, p), lift)) : p;
          },
        };
      }
      return {
        s,
        to: (p) => [dot(p, u), dot(p, w)],
        from: (x, y, lift) => {
          const q = add(o, add(scale(u, x), scale(w, y)));
          const p = add(q, scale(n, domeHeight(s, q)));
          return lift ? add(p, scale(normalAt(s, p), lift)) : p;
        },
      };
    }
    case 'twist':
      return {
        s,
        to: (p) => {
          const [m] = twisted(s, p[1]);
          return [p[0] * m[2] - p[2] * m[0], p[1]];
        },
        from: (x, y, lift) => {
          const [m, , h] = twisted(s, y);
          const p: Vec3 = [m[0] * (h + s.d) + m[2] * x, y, m[2] * (h + s.d) - m[0] * x];
          return add(p, scale(normalAt(s, p), lift));
        },
      };
    case 'wedge': {
      // Unrolled across the rounded edge; x runs along it.
      const e = normalize(cross(s.n, s.m));
      const { c } = ridge(s, O);
      const turn = Math.acos(dot(s.n, s.m));
      const mid = normalize(add(s.n, s.m));
      const side = cross(mid, e);
      const bend = (turn / 2) * s.r;
      return {
        s,
        to: (p) => {
          const { v, on } = ridge(s, p);
          const x = dot(p, e);
          if (on) return [x, Math.atan2(dot(v, side), dot(v, mid)) * s.r];
          const m = dot(s.n, p) > dot(s.m, p) ? s.n : s.m;
          const sign = Math.sign(dot(m, side));
          return [x, sign * (bend + Math.abs(dot(v, scale(cross(e, m), sign))))];
        },
        from: (x, y, lift) => {
          const over = Math.abs(y) - bend;
          const t = Math.sign(y) * Math.min(Math.abs(y), bend) / s.r;
          const n = add(scale(mid, Math.cos(t)), scale(side, Math.sin(t)));
          const p = add(add(c, scale(e, x)), scale(n, s.r + lift));
          return over > 0 ? add(p, scale(cross(n, e), Math.sign(y) * over)) : p;
        },
      };
    }
  }
}
