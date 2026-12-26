import type { Vec3 } from '../../puzzle/vec';

/**
 * Line-and-arc sketches for the Gear Ball's parts.
 *
 * A sketch is a closed, counter-clockwise list of corners (x, y, rounding radius) and one `bulge` per edge
 * (tan of a quarter of the arc angle: 0 = straight, positive = bowed outwards). Corners are rounded with exact tangent
 * arcs, so every outline is smooth by construction: nothing is traced from pixels. `tools/gear-ball/sketch.py` is the
 * same construction in Python, used to fit the numbers to photographs.
 */

export type Corner = readonly [x: number, y: number, r: number];

export interface Sketch {
  readonly corners: readonly Corner[];
  readonly bulges: readonly number[];
}

/** A point of a sampled outline; `r` = radius of curvature where the outline is convex, Infinity elsewhere. */
export interface OutlinePoint {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

type P2 = [number, number];
type Edge = { arc: false; p: P2; t: P2 } | { arc: true; c: P2; r: number; s: 1 | -1 };

function edgeOf(a: P2, b: P2, bulge: number): Edge {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy);
  const t: P2 = [dx / l, dy / l];
  if (Math.abs(bulge) < 1e-4) return { arc: false, p: a, t };
  const h = (l * (1 - bulge * bulge)) / (4 * bulge);
  const c: P2 = [(a[0] + b[0]) / 2 - t[1] * h, (a[1] + b[1]) / 2 + t[0] * h];
  return { arc: true, c, r: Math.hypot(a[0] - c[0], a[1] - c[1]), s: bulge > 0 ? 1 : -1 };
}

/** The edge moved by `s` to the left of its travel direction. */
function offsetEdge(e: Edge, s: number): Edge {
  return e.arc ? { ...e, r: e.r - e.s * s } : { ...e, p: [e.p[0] - s * e.t[1], e.p[1] + s * e.t[0]] };
}

function tangentAt(e: Edge, p: P2): P2 {
  return e.arc ? [(-e.s * (p[1] - e.c[1])) / e.r, (e.s * (p[0] - e.c[0])) / e.r] : e.t;
}

function meet(e: Edge, f: Edge, near: P2): P2 {
  let options: P2[];
  if (!e.arc && !f.arc) {
    const det = e.t[0] * -f.t[1] + f.t[0] * e.t[1];
    const wx = f.p[0] - e.p[0];
    const wy = f.p[1] - e.p[1];
    const s = (wx * -f.t[1] + f.t[0] * wy) / det;
    return [e.p[0] + s * e.t[0], e.p[1] + s * e.t[1]];
  }
  if (e.arc && f.arc) {
    const wx = f.c[0] - e.c[0];
    const wy = f.c[1] - e.c[1];
    const d = Math.hypot(wx, wy);
    const x = (d * d + e.r * e.r - f.r * f.r) / (2 * d);
    const y = Math.sqrt(Math.max(e.r * e.r - x * x, 0));
    options = [1, -1].map((k): P2 => [e.c[0] + (x * wx - k * y * wy) / d, e.c[1] + (x * wy + k * y * wx) / d]);
  } else {
    const line = (e.arc ? f : e) as Extract<Edge, { arc: false }>;
    const arc = (e.arc ? e : f) as Extract<Edge, { arc: true }>;
    const wx = line.p[0] - arc.c[0];
    const wy = line.p[1] - arc.c[1];
    const b = wx * line.t[0] + wy * line.t[1];
    const q = Math.sqrt(Math.max(b * b - (wx * wx + wy * wy - arc.r * arc.r), 0));
    options = [1, -1].map((k): P2 => [line.p[0] + (k * q - b) * line.t[0], line.p[1] + (k * q - b) * line.t[1]]);
  }
  const dist = (p: P2): number => Math.hypot(p[0] - near[0], p[1] - near[1]);
  return dist(options[0]) <= dist(options[1]) ? options[0] : options[1];
}

function foot(e: Edge, p: P2): P2 {
  if (!e.arc) {
    const s = (p[0] - e.p[0]) * e.t[0] + (p[1] - e.p[1]) * e.t[1];
    return [e.p[0] + s * e.t[0], e.p[1] + s * e.t[1]];
  }
  const d = Math.hypot(p[0] - e.c[0], p[1] - e.c[1]);
  return [e.c[0] + ((p[0] - e.c[0]) / d) * e.r, e.c[1] + ((p[1] - e.c[1]) / d) * e.r];
}

const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Sample a sketch: arcs every `arcDeg` degrees or finer, edges in steps of at most `step`. */
export function sampleSketch({ corners, bulges }: Sketch, step = 0.014, arcDeg = 11): OutlinePoint[] {
  const n = corners.length;
  if (bulges.length !== n) throw new Error('a sketch needs one bulge per corner');
  const P = corners.map(([x, y]): P2 => [x, y]);
  const E = P.map((p, i) => edgeOf(p, P[(i + 1) % n], bulges[i]));
  const round = P.map((p, i) => {
    const a = E[(i + n - 1) % n];
    const b = E[i];
    const ta = tangentAt(a, p);
    const tb = tangentAt(b, p);
    const turn = Math.sign(ta[0] * tb[1] - ta[1] * tb[0]) || 1;
    const r = corners[i][2];
    const c = meet(offsetEdge(a, turn * r), offsetEdge(b, turn * r), p);
    return { c, r, turn, from: foot(a, c), to: foot(b, c) };
  });
  const out: OutlinePoint[] = [];
  const arc = (c: P2, r: number, from: P2, to: P2, convex: boolean, minSegments: number): void => {
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    const da = wrap(Math.atan2(to[1] - c[1], to[0] - c[0]) - a0);
    const k = Math.max(minSegments, Math.ceil(Math.abs(da) / ((arcDeg * Math.PI) / 180)), Math.ceil((Math.abs(da) * r) / step));
    for (let j = 0; j < k; j++) {
      const a = a0 + (da * j) / k;
      out.push({ x: c[0] + r * Math.cos(a), y: c[1] + r * Math.sin(a), r: convex ? r : Infinity });
    }
  };
  for (let i = 0; i < n; i++) {
    const q = round[i];
    arc(q.c, q.r, q.from, q.to, q.turn > 0, 4);
    const next = round[(i + 1) % n].from;
    const e = E[i];
    if (e.arc) arc(e.c, e.r, q.to, next, false, 2);
    else {
      const k = Math.max(1, Math.ceil(Math.hypot(next[0] - q.to[0], next[1] - q.to[1]) / step));
      for (let j = 0; j < k; j++) {
        out.push({ x: q.to[0] + ((next[0] - q.to[0]) * j) / k, y: q.to[1] + ((next[1] - q.to[1]) * j) / k, r: Infinity });
      }
    }
  }
  return out;
}

/** Bulge of the arc about the origin from p to q (both on the same circle), bowed away from the origin. */
export function hubBulge(p: P2, q: P2): number {
  return Math.tan(Math.abs(wrap(Math.atan2(q[1], q[0]) - Math.atan2(p[1], p[0]))) / 4);
}

/** A tangent plane of the unit sphere: the point (x, y) stands for the direction x·ex + y·ey + n. */
export interface Chart {
  readonly ex: Vec3;
  readonly ey: Vec3;
  readonly n: Vec3;
}

/** Outline as unit directions; `r` becomes an angular radius of curvature (Infinity where the outline is not convex). */
export interface DirLoop {
  readonly dirs: Vec3[];
  readonly convexRadius: number[];
}

export function toDirections(chart: Chart, pts: readonly OutlinePoint[]): DirLoop {
  const { ex, ey, n } = chart;
  const dirs: Vec3[] = [];
  const convexRadius: number[] = [];
  for (const p of pts) {
    const l = Math.sqrt(1 + p.x * p.x + p.y * p.y);
    dirs.push([
      (p.x * ex[0] + p.y * ey[0] + n[0]) / l,
      (p.x * ex[1] + p.y * ey[1] + n[1]) / l,
      (p.x * ex[2] + p.y * ey[2] + n[2]) / l,
    ]);
    convexRadius.push(p.r / l);
  }
  return { dirs, convexRadius };
}
