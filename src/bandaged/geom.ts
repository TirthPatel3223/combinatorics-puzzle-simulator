/** Convex solids as lists of faces, cut by planes, and the rounded meshes made of them. No three.js here. */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../puzzle/vec';

/** What a face is: a colour of the outside (0, 1, …), a cut to another piece, or the seam to another part of its own piece. */
export const CUT = -1;
export const JOIN = -2;
/** A face inside a piece that reaches into the next cell, so that no line shows where the two lie in one plane. */
export const SEAM = -4;

export interface Face {
  /** Outward unit normal; the face lies in n·p = d, its corners anticlockwise from outside. */
  readonly n: Vec3;
  readonly d: number;
  readonly pts: readonly Vec3[];
  readonly tag: number;
}
export type Poly = readonly Face[];

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));
const EPS = 1e-7;

/** Two unit vectors that make a right-handed frame with n. */
export function frameOf(n: Vec3): [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(n[1]) > 0.9 ? [0, 0, -1] : [0, 1, 0], n));
  return [u, cross(n, u)];
}

/** The part of the solid where n·p <= d, with the new face tagged. Null when nothing is left. */
export function clip(poly: Poly, n: Vec3, d: number, tag = CUT): Poly | null {
  let cut = false;
  let kept = false;
  const out: Face[] = [];
  const rim: Vec3[] = [];
  for (const f of poly) {
    const h = f.pts.map((p) => dot(n, p) - d);
    if (h.some((x) => x < -EPS)) kept = true;
    if (h.every((x) => x <= EPS)) {
      out.push(f);
      f.pts.forEach((p, i) => Math.abs(h[i]) <= EPS && rim.push(p));
      continue;
    }
    cut = true;
    const pts: Vec3[] = [];
    f.pts.forEach((p, i) => {
      const j = (i + 1) % f.pts.length;
      if (h[i] <= EPS) pts.push(p);
      if (Math.abs(h[i]) <= EPS) rim.push(p);
      if ((h[i] < -EPS && h[j] > EPS) || (h[i] > EPS && h[j] < -EPS)) {
        const q = lerp(p, f.pts[j], h[i] / (h[i] - h[j]));
        pts.push(q);
        rim.push(q);
      }
    });
    if (pts.length >= 3 && area(pts, f.n) > 1e-9) out.push({ ...f, pts });
  }
  if (!kept) return null;
  if (!cut) return poly;
  const ring = around(rim, n);
  if (ring.length >= 3) out.push({ n, d, pts: ring, tag });
  return out.length >= 4 ? out : null;
}

/** Both sides of a plane. */
export function split(poly: Poly, n: Vec3, d: number, tag = CUT): [below: Poly | null, above: Poly | null] {
  return [clip(poly, n, d, tag), clip(poly, scale(n, -1), -d, tag)];
}

function area(pts: readonly Vec3[], n: Vec3): number {
  let s: Vec3 = [0, 0, 0];
  for (let i = 1; i + 1 < pts.length; i++) s = add(s, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])));
  return dot(s, n) / 2;
}

/** The distinct points in order round n. */
function around(points: readonly Vec3[], n: Vec3): Vec3[] {
  const own: Vec3[] = [];
  for (const p of points) if (!own.some((q) => Math.hypot(...sub(p, q)) < 1e-6)) own.push(p);
  if (own.length < 3) return own;
  const mid = scale(own.reduce(add), 1 / own.length);
  const [u, v] = frameOf(n);
  const turn = (p: Vec3) => Math.atan2(dot(sub(p, mid), v), dot(sub(p, mid), u));
  return own.sort((a, b) => turn(a) - turn(b));
}

const AXES: readonly Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** A box; tags in the order +x -x +y -y +z -z. */
export function box(lo: Vec3, hi: Vec3, tags: readonly number[] = [CUT, CUT, CUT, CUT, CUT, CUT]): Poly {
  return AXES.map((n, i) => {
    const a = i >> 1;
    const d = i % 2 ? -lo[a] : hi[a];
    const pts: Vec3[] = [];
    for (const s of [0, 1]) for (const t of [0, 1]) {
      const p: [number, number, number] = [0, 0, 0];
      p[a] = i % 2 ? lo[a] : hi[a];
      p[(a + 1) % 3] = s ? hi[(a + 1) % 3] : lo[(a + 1) % 3];
      p[(a + 2) % 3] = t ? hi[(a + 2) % 3] : lo[(a + 2) % 3];
      pts.push(p);
    }
    return { n, d, pts: around(pts, n), tag: tags[i] };
  });
}

/** The solid between planes [normal, distance, tag]. */
export function between(planes: readonly (readonly [Vec3, number, number])[], size = 50): Poly | null {
  let p: Poly | null = box([-size, -size, -size], [size, size, size]);
  for (const [n, d, tag] of planes) if (p) p = clip(p, normalize(n), d / Math.hypot(...n), tag);
  return p;
}

export const cornersOf = (poly: Poly): Vec3[] => {
  const seen = new Map<string, Vec3>();
  for (const f of poly) for (const p of f.pts) seen.set(p.map((x) => Math.round(x * 1e5)).join(), p);
  return [...seen.values()];
};

export const middleOf = (poly: Poly): Vec3 => {
  const c = cornersOf(poly);
  return scale(c.reduce(add), 1 / c.length);
};

/** Triangles under construction. Colours are numbers of a palette; -1 is the plastic. */
export class Mesher {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  vertex(p: Vec3, n: Vec3, c: number): number {
    this.positions.push(...p);
    this.normals.push(...n);
    this.colors.push(c);
    return this.colors.length - 1;
  }

  /** A convex polygon, wound anticlockwise from outside, with a normal per corner. */
  fan(pts: readonly Vec3[], n: Vec3 | readonly Vec3[], c: number): void {
    const each = Array.isArray(n[0]) ? (n as readonly Vec3[]) : null;
    const first = pts.map((p, i) => this.vertex(p, each ? each[i] : (n as Vec3), c))[0];
    for (let i = 1; i + 1 < pts.length; i++) this.indices.push(first, first + i, first + i + 1);
  }
}

const key = (p: Vec3) => p.map((x) => Math.round(x * 1e5) + 0).join();

export interface Rounding {
  /** How far cut faces stand back from the cut. */
  readonly gap: number;
  /** Radius of the edges. */
  readonly radius: number;
  /** Faces of the outside stand back by this (under raised tiles). */
  readonly sink?: number;
}

/** A convex solid with rounded edges. `paint` gives the colour of a face. */
export function roundedPoly(out: Mesher, poly: Poly, { gap, radius, sink = 0 }: Rounding, paint: (f: Face) => number): void {
  const back = (f: Face) => (f.tag === JOIN ? -gap : f.tag === CUT ? gap : sink);
  let core: Poly | null = null;
  let r = radius;
  for (let i = 0; i < 6 && !core; i++, r /= 2) {
    core = poly;
    for (const f of poly) core = core && clip(core, f.n, f.d - (f.tag === SEAM ? 0 : Math.max(back(f), -0.3 * r) + r), f.tag);
    if (core && core.some((f) => !poly.some((g) => g.n === f.n && Math.abs(g.d - f.d) > 1e-9 && g.tag === f.tag)) && r + gap < 1e-6) core = null;
    if (core) break;
  }
  if (!core) return;
  const faces = core.map((f): Side => ({ pts: f.pts, normal: () => f.n, color: paint(f) }));
  for (const f of faces) {
    const n = f.normal(f.pts[0]);
    out.fan(f.pts.map((p) => add(p, scale(n, r))), n, f.color);
  }
  roundRims(out, faces, r);
}

/** A side of a solid: its rim, anticlockwise from outside, and the way it looks at each point of it. */
export interface Side {
  readonly pts: readonly Vec3[];
  readonly normal: (p: Vec3) => Vec3;
  readonly color: number;
}

/** The rounded edges and corners between the sides of a convex solid, all of them moved out by r. Rims meet in the same points. */
export function roundRims(out: Mesher, sides: readonly Side[], r: number): void {
  const at = (p: Vec3, n: Vec3) => add(p, scale(n, r));
  const edges = new Map<string, { side: number; a: Vec3; b: Vec3 }>();
  const rings = new Map<string, { p: Vec3; next: Map<number, number> }>();
  sides.forEach((f, i) => {
    f.pts.forEach((a, k) => edges.set(`${key(a)}|${key(f.pts[(k + 1) % f.pts.length])}`, { side: i, a, b: f.pts[(k + 1) % f.pts.length] }));
  });
  for (const { side: i, a, b } of edges.values()) {
    const other = edges.get(`${key(b)}|${key(a)}`);
    if (!other) continue;
    const [na, nb] = [sides[i].normal(a), sides[i].normal(b)];
    const [ma, mb] = [normalize(add(na, sides[other.side].normal(a))), normalize(add(nb, sides[other.side].normal(b)))];
    // This side's half of the rounded edge.
    out.fan([at(a, na), at(a, ma), at(b, mb), at(b, nb)], [na, ma, mb, nb], sides[i].color);
    // Going round corner b anticlockwise seen from outside, the other side follows this one.
    const ring = rings.get(key(b)) ?? { p: b, next: new Map<number, number>() };
    ring.next.set(i, other.side);
    rings.set(key(b), ring);
  }
  for (const { p, next } of rings.values()) {
    const order = [[...next.keys()][0]];
    while (order.length < next.size) {
      const n = next.get(order[order.length - 1]);
      if (n === undefined || order.includes(n)) break;
      order.push(n);
    }
    if (order.length < 3) continue;
    const ns = order.map((i) => sides[i].normal(p));
    const top = normalize(ns.reduce(add));
    const mids = ns.map((n, i) => normalize(add(n, ns[(i + 1) % ns.length])));
    order.forEach((i, k) => {
      const pre = mids[(k + mids.length - 1) % mids.length];
      out.fan([at(p, top), at(p, pre), at(p, ns[k]), at(p, mids[k])], [top, pre, ns[k], mids[k]], sides[i].color);
    });
  }
}

export type P2 = readonly [number, number];

/** A convex polygon (anticlockwise) moved inwards by `by`, or null when nothing is left. */
export function insetConvex(poly: readonly P2[], inset: number | ((a: P2, b: P2) => number)): P2[] | null {
  let out: P2[] = poly.map((p) => [...p] as P2);
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-9) return;
    const n: P2 = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const by = typeof inset === 'number' ? inset : inset(a, b);
    const h = (p: P2) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] - by;
    const next: P2[] = [];
    out.forEach((p, k) => {
      const q = out[(k + 1) % out.length];
      const [hp, hq] = [h(p), h(q)];
      if (hp >= -1e-9) next.push(p);
      if ((hp > 1e-9 && hq < -1e-9) || (hp < -1e-9 && hq > 1e-9)) next.push([p[0] + ((q[0] - p[0]) * hp) / (hp - hq), p[1] + ((q[1] - p[1]) * hp) / (hp - hq)]);
    });
    out = next;
  });
  const own = out.filter((p, i) => Math.hypot(p[0] - out[(i + 1) % out.length]?.[0], p[1] - out[(i + 1) % out.length]?.[1]) > 1e-6);
  return own.length >= 3 ? own : null;
}

/** Rounding that suits the size of a sticker: a share of its width where it is narrowest, and no more than `most`. */
export interface CornerShare {
  readonly share: number;
  readonly most: number;
}

/** Width of a convex polygon (anticlockwise) where it is narrowest. */
const narrowest = (poly: readonly P2[]): number =>
  Math.min(...poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return l < 1e-9 ? Infinity : Math.max(...poly.map((p) => ((p[1] - a[1]) * (b[0] - a[0]) - (p[0] - a[0]) * (b[1] - a[1])) / l));
  }));

/** The same with its corners rounded. */
export function roundCorners(poly: readonly P2[], corner: number | CornerShare, steps = 5): P2[] {
  const radius = typeof corner === 'number' ? corner : Math.min(corner.most, corner.share * narrowest(poly));
  const n = poly.length;
  const out: P2[] = [];
  poly.forEach((p, i) => {
    const [a, b] = [poly[(i + n - 1) % n], poly[(i + 1) % n]];
    const [la, lb] = [Math.hypot(a[0] - p[0], a[1] - p[1]), Math.hypot(b[0] - p[0], b[1] - p[1])];
    const u: P2 = [(a[0] - p[0]) / la, (a[1] - p[1]) / la];
    const v: P2 = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2;
    if (half > 1.45) {
      out.push(p);
      return;
    }
    const cut = Math.min(radius / Math.tan(half), 0.48 * la, 0.48 * lb);
    const r = cut * Math.tan(half);
    const c: P2 = [u[0] + v[0], u[1] + v[1]];
    const k = r / Math.sin(half) / Math.hypot(...c);
    const o: P2 = [p[0] + c[0] * k, p[1] + c[1] * k];
    const from = Math.atan2(p[1] + u[1] * cut - o[1], p[0] + u[0] * cut - o[0]);
    let to = Math.atan2(p[1] + v[1] * cut - o[1], p[0] + v[0] * cut - o[0]);
    while (to < from) to += 2 * Math.PI;
    for (let s = 0; s <= steps; s++) {
      const t = from + ((to - from) * s) / steps;
      out.push([o[0] + r * Math.cos(t), o[1] + r * Math.sin(t)]);
    }
  });
  return out;
}

export interface Plane2 {
  readonly o: Vec3;
  readonly u: Vec3;
  readonly v: Vec3;
}
export const to3 = ({ o, u, v }: Plane2, [x, y]: P2, h = 0): Vec3 => add(add(o, add(scale(u, x), scale(v, y))), scale(cross(u, v), h));

/** A flat convex plate standing on the plane from height `from` to `to`, its upper rim bevelled. */
export function plate(out: Mesher, plane: Plane2, outline: readonly P2[], from: number, to: number, bevel: number, color: number, side = color): void {
  const n = cross(plane.u, plane.v);
  const top = insetConvex(outline, bevel);
  const same = top && top.length === outline.length ? top : outline;
  const m = outline.length;
  out.fan(same.map((q) => to3(plane, q, to)), n, color);
  const out2 = outline.map((_, i): Vec3 => {
    const [a, b] = [outline[(i + m - 1) % m], outline[(i + 1) % m]];
    const t: P2 = [b[0] - a[0], b[1] - a[1]];
    return normalize(add(scale(plane.u, t[1]), scale(plane.v, -t[0])));
  });
  const slope = out2.map((q) => normalize(add(q, scale(n, 0.8))));
  outline.forEach((p, i) => {
    const j = (i + 1) % m;
    out.fan([to3(plane, p, to - bevel), to3(plane, outline[j], to - bevel), to3(plane, same[j], to), to3(plane, same[i], to)], [slope[i], slope[j], slope[j], slope[i]], color);
    out.fan([to3(plane, p, from), to3(plane, outline[j], from), to3(plane, outline[j], to - bevel), to3(plane, p, to - bevel)], [out2[i], out2[j], out2[j], out2[i]], side);
  });
}

/** A round bar along a path. */
export function tube(out: Mesher, path: readonly Vec3[], radius: number, color: number, around = 16): void {
  const rings = path.map((p, i) => {
    const t = normalize(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    return { p, t };
  });
  let u = frameOf(rings[0].t)[0];
  const idx = rings.map(({ p, t }) => {
    u = normalize(sub(u, scale(t, dot(u, t))));
    const v = cross(t, u);
    return Array.from({ length: around }, (_, k) => {
      const a = (2 * Math.PI * k) / around;
      const n = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
      return out.vertex(add(p, scale(n, radius)), n, color);
    });
  });
  for (let i = 0; i + 1 < idx.length; i++) for (let k = 0; k < around; k++) {
    const l = (k + 1) % around;
    out.indices.push(idx[i][k], idx[i][l], idx[i + 1][l], idx[i][k], idx[i + 1][l], idx[i + 1][k]);
  }
}
