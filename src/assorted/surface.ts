/** The surfaces that bound a puzzle and cut it: signed distance (negative inside) and outward normal. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';

export type P2 = readonly [number, number];

export type Surf =
  /** The half-space n·p < d. */
  | { readonly kind: 'plane'; readonly n: Vec3; readonly d: number }
  | { readonly kind: 'ball'; readonly c: Vec3; readonly r: number }
  /** The inside of a cylinder round the line q + s·a. */
  | { readonly kind: 'cylinder'; readonly q: Vec3; readonly a: Vec3; readonly r: number }
  /** Below a profile turned round the axis `a` through the centre: points (distance from the axis, height), from the axis outwards. `by` moves it outwards. */
  | { readonly kind: 'lathe'; readonly a: Vec3; readonly line: readonly P2[]; readonly by: number }
  /** The side of a square tower twisted by a quarter turn from 1 above its middle to 1 below: at every height the line between its two straight edges. `x` and `z` point where the side's right and front would, `up` is the height of its middle. `by` moves it outwards. */
  | { readonly kind: 'twist'; readonly x: Vec3; readonly z: Vec3; readonly up: number; readonly by: number }
  /** Two faces of a cube, square to `u` and `w` and 1 from the centre, that run into each other over a quarter of a cylinder with the radius `r`. */
  | { readonly kind: 'bend'; readonly u: Vec3; readonly w: Vec3; readonly r: number; readonly by: number }
  /**
   * A snail's shell round the upright axis, wound clockwise seen from above from its mouth at the direction `from` (degrees from
   * the front, anticlockwise). A half-plane through the axis cuts it in an ellipse that starts at the axis; it ends at 1/2 beside
   * the mouth and twice as far out after a full turn, and is `tall` times as high as it is wide. `by` moves it outwards.
   */
  | { readonly kind: 'coil'; readonly from: number; readonly tall: number; readonly by: number }
  /** Where all of its parts hold, or any of them: a part holds beyond its surface (1) or before it (-1). */
  | { readonly kind: 'join'; readonly all: boolean; readonly parts: readonly Part[] };
export type Part = readonly [s: Surf, side: 1 | -1];

export const plane = (n: Vec3, d = 0): Surf => ({ kind: 'plane', n: normalize(n), d });
export const ball = (c: Vec3, r: number): Surf => ({ kind: 'ball', c, r });
export const cylinder = (q: Vec3, a: Vec3, r: number): Surf => ({ kind: 'cylinder', q, a: normalize(a), r });

export const twist = (x: Vec3, z: Vec3, up = 0): Surf => ({ kind: 'twist', x, z, up, by: 0 });
/** What a twisted side is zero on, and which way it grows. */
function twisted(s: Extract<Surf, { kind: 'twist' }>, p: Vec3): { readonly f: number; readonly n: Vec3 } {
  const [x, y, z] = [dot(p, s.x), p[1] - s.up, dot(p, s.z)];
  return { f: (1 - y) * x + (1 + y) * z - 1 - y * y, n: add(add(scale(s.x, 1 - y), scale(s.z, 1 + y)), [0, z - x - 2 * y, 0]) };
}

export const bend = (u: Vec3, w: Vec3, r: number): Surf => ({ kind: 'bend', u, w, r, by: 0 });
/** The outline of a bend across its axis: how far along u and w, and whether that is on its round part. */
const bent = (s: Extract<Surf, { kind: 'bend' }>, p: Vec3): { readonly a: number; readonly b: number; readonly isRound: boolean } => {
  const [a, b] = [dot(p, s.u) - 1 + s.r, dot(p, s.w) - 1 + s.r];
  return { a, b, isRound: a > 0 && b > 0 };
};

export const coil = (from: number, tall: number): Surf => ({ kind: 'coil', from, tall, by: 0 });
type Coil = Extract<Surf, { kind: 'coil' }>;
/** How far from the axis a coil ends, `t` degrees round from its mouth. */
export const coilRadius = (t: number): number => 2 ** (t / 360 - 1);
/** Degrees round from a coil's mouth, clockwise from above, in [0, 360). */
export function coilTurn(s: Coil, p: Vec3): number {
  const t = (s.from - (Math.atan2(p[0], p[2]) * 180) / Math.PI) % 360;
  return t < 0 ? t + 360 : t;
}
function coiled(s: Coil, p: Vec3): { readonly d: number; readonly n: Vec3 } {
  const rho = Math.max(1e-9, Math.hypot(p[0], p[2]));
  const r = coilRadius(coilTurn(s, p)) / 2;
  const [x, y] = [rho - r, p[1] / s.tall];
  const h = Math.max(1e-9, Math.hypot(x, y));
  // Its slope outwards, upwards, and round the axis (anticlockwise, as it gets narrower that way).
  const out = x / h;
  const up = y / (s.tall * h);
  const round = ((r * Math.LN2) / (2 * Math.PI) / rho) * (out + 1);
  const l = Math.hypot(out, up, round);
  const [sin, cos] = [p[0] / rho, p[2] / rho];
  return { d: (h - r) / l, n: [(out * sin + round * cos) / l, up / l, (out * cos - round * sin) / l] };
}

export const allOf = (...parts: Part[]): Surf => ({ kind: 'join', all: true, parts });
export const anyOf = (...parts: Part[]): Surf => ({ kind: 'join', all: false, parts });
/** Straight cone round an axis through the centre: inside is nearer the axis than `half` degrees. */
export const cone = (a: Vec3, half: number): Surf => ({ kind: 'lathe', a: normalize(scale(a, -1)), line: [[0, 0], [1, -1 / Math.tan((half * Math.PI) / 180)]], by: 0 });

/** The parts of a surface that are no joins themselves. */
export const leavesOf = (s: Surf): Surf[] => (s.kind === 'join' ? s.parts.flatMap(([p]) => leavesOf(p)) : [s]);

/** A profile through the given points, its corners cut twice so that it runs smoothly. */
export function lathe(a: Vec3, through: readonly P2[]): Surf {
  let line: P2[] = [...through];
  for (let k = 0; k < 3; k++) {
    const next: P2[] = [line[0]];
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i], line[i + 1]];
      const at = (t: number): P2 => [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
      if (i > 0) next.push(at(0.25));
      if (i + 2 < line.length) next.push(at(0.75));
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return { kind: 'lathe', a: normalize(a), line, by: 0 };
}

/** The profile of a swept surface with what moves it outwards. */
export function profileOf({ line, by }: Extract<Surf, { kind: 'lathe' }>): P2[] {
  if (!by) return [...line];
  return line.map((p, i): P2 => {
    const [q, r] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
    return [i ? p[0] - (by * (r[1] - q[1])) / l : 0, p[1] + (by * (r[0] - q[0])) / l];
  });
}

const spoke = (s: Extract<Surf, { kind: 'cylinder' }>, p: Vec3): Vec3 => {
  const v = sub(p, s.q);
  return sub(v, scale(s.a, dot(v, s.a)));
};

/** Whether the offset (dx, dy) from the corner a, b, c of a profile leads beyond it: the side the normals of both its stretches point to. The profile may curl back. */
function beyond(a: P2, b: P2, c: P2, dx: number, dy: number): boolean {
  const k = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const l = Math.hypot(c[0] - b[0], c[1] - b[1]);
  return dy * ((b[0] - a[0]) / k + (c[0] - b[0]) / l) - dx * ((b[1] - a[1]) / k + (c[1] - b[1]) / l) >= 0;
}

/** Signed distance to a profile in its own half-plane, and the direction it grows in. */
function nearLine(line: readonly P2[], x: number, y: number): { d: number; n: P2 } {
  let best = Infinity;
  let at = { d: 0, n: [0, 1] as P2 };
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]];
    const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
    const l2 = ex * ex + ey * ey;
    const raw = ((x - p[0]) * ex + (y - p[1]) * ey) / l2;
    // The last stretch runs on for ever.
    const t = i + 2 === line.length ? Math.max(0, raw) : Math.min(1, Math.max(0, raw));
    const [dx, dy] = [x - p[0] - t * ex, y - p[1] - t * ey];
    const d = dx * dx + dy * dy;
    if (d >= best - 1e-15) continue;
    best = d;
    const l = Math.sqrt(l2);
    const [nx, ny] = [-ey / l, ex / l];
    const off = Math.sqrt(d);
    // Nearest to a corner of the profile, one stretch alone does not tell the side.
    const corner = off > 1e-9 ? (t === 0 ? i : t === 1 ? i + 1 : 0) : 0;
    const side = (corner > 0 && corner + 1 < line.length ? beyond(line[corner - 1], line[corner], line[corner + 1], dx, dy) : dx * nx + dy * ny >= 0) ? 1 : -1;
    at = { d: side * off, n: off > 1e-6 ? [(side * dx) / off, (side * dy) / off] : [nx, ny] };
  }
  return at;
}

/** The distance of `nearLine`, without the direction: asked for millions of times by a scramble. */
function besideLine(line: readonly P2[], x: number, y: number): number {
  let best = Infinity;
  let out = 0;
  const last = line.length - 2;
  for (let i = 0; i <= last; i++) {
    const p = line[i];
    const q = line[i + 1];
    const ex = q[0] - p[0];
    const ey = q[1] - p[1];
    const px = x - p[0];
    const py = y - p[1];
    const l2 = ex * ex + ey * ey;
    let t = (px * ex + py * ey) / l2;
    if (!(t > 0)) t = 0;
    else if (t > 1 && i < last) t = 1;
    const dx = px - t * ex;
    const dy = py - t * ey;
    const d = dx * dx + dy * dy;
    if (d >= best - 1e-15) continue;
    best = d;
    // Nearest to a corner of the profile, one stretch alone does not tell the side.
    const corner = d > 1e-18 ? (t === 0 ? i : t === 1 ? i + 1 : 0) : 0;
    out = (corner > 0 && corner <= last ? beyond(line[corner - 1], line[corner], line[corner + 1], dx, dy) : dy * ex - dx * ey >= 0) ? Math.sqrt(d) : -Math.sqrt(d);
  }
  return out;
}

export function gap(s: Surf, p: Vec3): number {
  // Asked for millions of times by a scramble: written out for the commonest kinds.
  if (s.kind === 'plane') return s.n[0] * p[0] + s.n[1] * p[1] + s.n[2] * p[2] - s.d;
  if (s.kind === 'ball') {
    const x = p[0] - s.c[0];
    const y = p[1] - s.c[1];
    const z = p[2] - s.c[2];
    return Math.sqrt(x * x + y * y + z * z) - s.r;
  }
  if (s.kind === 'cylinder') return length(spoke(s, p)) - s.r;
  if (s.kind === 'join') {
    let out = s.all ? -Infinity : Infinity;
    for (const [q, side] of s.parts) out = s.all ? Math.max(out, -side * gap(q, p)) : Math.min(out, -side * gap(q, p));
    return out;
  }
  if (s.kind === 'coil') return coiled(s, p).d - s.by;
  if (s.kind === 'twist') {
    const { f, n } = twisted(s, p);
    return f / length(n) - s.by;
  }
  if (s.kind === 'bend') {
    const { a, b, isRound } = bent(s, p);
    return (isRound ? Math.hypot(a, b) : Math.max(a, b)) - s.r - s.by;
  }
  const h = dot(p, s.a);
  return besideLine(s.line, Math.sqrt(Math.max(0, dot(p, p) - h * h)), h) - s.by;
}

export function normalAt(s: Surf, p: Vec3): Vec3 {
  if (s.kind === 'plane') return s.n;
  if (s.kind === 'ball') return normalize(sub(p, s.c));
  if (s.kind === 'cylinder') return normalize(spoke(s, p));
  if (s.kind === 'join') {
    const [q, side] = s.parts.reduce((a, b) => ((s.all ? 1 : -1) * (-b[1] * gap(b[0], p) + a[1] * gap(a[0], p)) > 0 ? b : a));
    return scale(normalAt(q, p), -side);
  }
  if (s.kind === 'twist') return normalize(twisted(s, p).n);
  if (s.kind === 'bend') {
    const { a, b, isRound } = bent(s, p);
    return isRound ? normalize(add(scale(s.u, a), scale(s.w, b))) : a > b ? s.u : s.w;
  }
  if (s.kind === 'coil') return coiled(s, p).n;
  const h = dot(p, s.a);
  const out = sub(p, scale(s.a, h));
  const rho = length(out);
  const { n } = nearLine(s.line, rho, h);
  return rho < 1e-9 ? s.a : normalize(add(scale(out, n[0] / rho), scale(s.a, n[1])));
}

/** Moved outwards. */
export function grown(s: Surf, by: number): Surf {
  if (s.kind === 'plane') return { ...s, d: s.d + by };
  if (s.kind === 'join') return { ...s, parts: s.parts.map(([q, side]) => [grown(q, -side * by), side] as const) };
  return s.kind === 'lathe' || s.kind === 'twist' || s.kind === 'bend' || s.kind === 'coil' ? { ...s, by: s.by + by } : { ...s, r: s.r + by };
}

/** Two unit vectors square to a and to each other, with u × w = a. */
export function frameOf(a: Vec3): readonly [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], a));
  return [u, cross(a, u)];
}

/** How far a ray from p along the unit vector d runs inside a surface of a body (infinite if it never leaves). */
export function reach(s: Surf, p: Vec3, d: Vec3): number {
  if (s.kind === 'plane') {
    const k = dot(s.n, d);
    return k > 1e-12 ? (s.d - dot(s.n, p)) / k : Infinity;
  }
  if (s.kind === 'twist') {
    // Only asked from the centre: a quadratic along the ray.
    const [x, y, z] = [dot(d, s.x), -s.up, dot(d, s.z)];
    const a = d[1] * (z - x - d[1]);
    const b = (1 - y) * x + (1 + y) * z - 2 * y * d[1];
    const c = 1 + y * y;
    const disc = b * b + 4 * a * c;
    if (disc < 0) return Infinity;
    // The nearer of the crossings ahead: 2c / (b + root) or 2c / (b - root).
    const ahead = [b + Math.sqrt(disc), b - Math.sqrt(disc)].filter((q) => q > 1e-12).map((q) => (2 * c) / q);
    return ahead.length ? Math.min(...ahead) : Infinity;
  }
  if (s.kind === 'bend') {
    const flat = Math.min(...[s.u, s.w].map((n) => (dot(d, n) > 1e-12 ? 1 / dot(d, n) : Infinity)));
    const q = scale(d, flat);
    if (flat === Infinity || !bent(s, q).isRound) return flat;
    // Only asked from the centre: across the axis a ray to a circle round (1 - r, 1 - r).
    const [x, y, c] = [dot(d, s.u), dot(d, s.w), 1 - s.r];
    const [a, b] = [x * x + y * y, (x + y) * c];
    return (b + Math.sqrt(b * b - a * (2 * c * c - s.r * s.r))) / a;
  }
  if (s.kind === 'coil') {
    // Only asked from the centre.
    const rho = Math.hypot(d[0], d[2]);
    return (coilRadius(coilTurn(s, d)) * rho) / (rho * rho + (d[1] / s.tall) ** 2);
  }
  if (s.kind === 'lathe' || s.kind === 'join') throw new Error('A body has no turned faces');
  const [v, e] = s.kind === 'ball' ? [sub(p, s.c), d] : [spoke(s, p), sub(d, scale(s.a, dot(d, s.a)))];
  const a = dot(e, e);
  if (a < 1e-12) return Infinity;
  const b = dot(e, v);
  return (Math.sqrt(Math.max(0, b * b - a * (dot(v, v) - s.r * s.r))) - b) / a;
}

/** A flat map of a face: plane, unrolled cylinder, or a ball or a twisted side seen square to its middle. */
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
    const [u, w] = frameOf(s.a);
    const at = (p: Vec3) => Math.atan2(dot(sub(p, s.q), w), dot(sub(p, s.q), u));
    const zero = at(middle);
    return {
      s,
      to: (p) => {
        const t = at(p) - zero;
        return [s.r * (t - 2 * Math.PI * Math.round(t / (2 * Math.PI))), dot(sub(p, s.q), s.a)];
      },
      from: (x, y, lift) => {
        const t = zero + x / s.r;
        return add(s.q, add(scale(s.a, y), scale(add(scale(u, Math.cos(t)), scale(w, Math.sin(t))), s.r + lift)));
      },
    };
  }
  if (s.kind === 'twist') {
    // Seen square to the sticker's middle, put onto the side first.
    let o = middle;
    for (let i = 0; i < 4; i++) o = sub(o, scale(normalAt(s, o), gap(s, o)));
    const n = normalAt(s, o);
    const [u, w] = frameOf(n);
    // How the side bends along n: its equation is a quadratic there.
    const [nx, ny, nz] = [dot(n, s.x), n[1], dot(n, s.z)];
    const a = ny * (nz - nx - ny);
    return {
      s,
      to: (p) => [dot(sub(p, o), u), dot(sub(p, o), w)],
      from: (x, y, lift) => {
        const q = add(o, add(scale(u, x), scale(w, y)));
        const { f, n: g } = twisted(s, q);
        const b = dot(g, n);
        // The crossing nearer to the plane; past the bend's end the plane itself.
        const disc = b * b - 4 * a * f;
        const p = disc < 0 ? q : add(q, scale(n, (-2 * f) / (b + Math.sign(b) * Math.sqrt(disc))));
        return add(p, scale(normalAt(s, p), lift));
      },
    };
  }
  if (s.kind !== 'ball') throw new Error('Stickers lie on planes, cylinders, balls and twisted sides');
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

/** What two surfaces of revolution must share to fall together: how far along its own axis, and the rest of its shape. */
export interface Track {
  readonly a: Vec3;
  readonly shape: string;
}
/** The axes about which a cut could be laid on another one; a plane has both of its directions. */
export function tracksOf(s: Surf): Track[] {
  const n = (x: number) => String(Math.round(x * 1e5) || 0);
  if (s.kind === 'plane') return [{ a: s.n, shape: `p${n(s.d)}` }, { a: scale(s.n, -1), shape: `p${n(-s.d)}` }];
  if (s.kind === 'ball') return length(s.c) < 1e-6 ? [] : [{ a: normalize(s.c), shape: `b${n(length(s.c))},${n(s.r)}` }];
  if (s.kind === 'lathe') return [{ a: s.a, shape: `l${s.line.map((p) => p.map(n).join()).join(';')}` }];
  return s.kind === 'join' ? leavesOf(s).flatMap(tracksOf) : [];
}
