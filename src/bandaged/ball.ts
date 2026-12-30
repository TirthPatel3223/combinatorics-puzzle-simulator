/** A cubie of a ball: a box cut out of a sphere round the centre of the puzzle, with rounded edges. */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { type Mesher, type Rounding, type Side, box, frameOf, roundRims } from './geom';

/** Longest piece of a rim, as an angle about its own centre. */
const STEP = 0.09;
/** Rings between the middle of the curved side and its rim. */
const RINGS = 6;

const same = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b)) < 1e-9;

/** A convex polygon in the plane n·p = d, clipped by the ball. `round` lists the rim pieces that follow the ball. */
function inBall(pts: readonly Vec3[], n: Vec3, d: number, radius: number): { pts: Vec3[]; round: [Vec3, Vec3][] } | null {
  const r2 = radius * radius - d * d;
  if (r2 <= 1e-9) return null;
  const mid = scale(n, d);
  const [u, v] = frameOf(n);
  const r = Math.sqrt(r2);
  const on = (a: number): Vec3 => add(mid, add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a))));
  const angle = (p: Vec3) => Math.atan2(dot(sub(p, mid), v), dot(sub(p, mid), u));
  /** What is left of each side: from, to. */
  const kept: [Vec3, Vec3][] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const [e, f] = [sub(b, a), sub(a, mid)];
    const [A, B, C] = [dot(e, e), dot(e, f), dot(f, f) - r2];
    const root = B * B - A * C;
    if (root <= 0) return;
    const [s, t] = [Math.max(0, (-B - Math.sqrt(root)) / A), Math.min(1, (-B + Math.sqrt(root)) / A)];
    if (t - s > 1e-9) kept.push([s === 0 ? a : add(a, scale(e, s)), t === 1 ? b : add(a, scale(e, t))]);
  });
  if (!kept.length) return null;
  const out: Vec3[] = [];
  const round: [Vec3, Vec3][] = [];
  kept.forEach(([a, b], i) => {
    out.push(a);
    const next = kept[(i + 1) % kept.length][0];
    if (same(b, next)) return;
    out.push(b);
    const from = angle(b);
    let to = angle(next);
    while (to <= from) to += 2 * Math.PI;
    const m = Math.max(1, Math.ceil((to - from) / STEP));
    let last = b;
    for (let k = 1; k <= m; k++) {
      const p = k === m ? next : on(from + ((to - from) * k) / m);
      round.push([last, p]);
      if (k < m) out.push(p);
      last = p;
    }
  });
  return { pts: out, round };
}

/** The sides of the part of a box inside a ball, its curved side last. Null when nothing is left. */
function sidesOf(lo: Vec3, hi: Vec3, ball: number, color: number): Side[] | null {
  if (lo.some((x, i) => x >= hi[i])) return null;
  const sides: Side[] = [];
  const rim: [Vec3, Vec3][] = [];
  for (const f of box(lo, hi)) {
    const cut = inBall(f.pts, f.n, f.d, ball);
    if (!cut) continue;
    sides.push({ pts: cut.pts, normal: () => f.n, color });
    rim.push(...cut.round.map(([a, b]): [Vec3, Vec3] => [b, a]));
  }
  // The pieces of the rim one after another.
  const loop: Vec3[] = [];
  for (let at = rim[0]; at && loop.length < rim.length; at = rim.find(([a]) => same(a, at[1]))!) loop.push(at[0]);
  if (loop.length < 3 || loop.length !== rim.length) return null;
  return [...sides, { pts: loop, normal: (p) => normalize(p), color }];
}

/** The part of a box inside a ball of the given radius about the origin. One side of it is curved. A tiny part has finer edges. */
export function roundedBallCell(out: Mesher, lo: Vec3, hi: Vec3, ball: number, { gap, radius }: Rounding, color = -1): void {
  const shrunk = (r: number) => sidesOf(lo.map((x) => x + gap + r) as unknown as Vec3, hi.map((x) => x - gap - r) as unknown as Vec3, ball - r, color);
  let r = radius;
  let sides = shrunk(r);
  for (let i = 0; i < 6 && !sides; i++) sides = shrunk((r /= 2));
  if (!sides) throw new Error('This box does not cut one piece out of the ball');
  for (const f of sides.slice(0, -1)) {
    const n = f.normal(f.pts[0]);
    out.fan(f.pts.map((p) => add(p, scale(n, r))), n, color);
  }
  const loop = sides[sides.length - 1].pts;
  const top = normalize(loop.reduce(add));
  const ring = (k: number) => loop.map((p) => normalize(add(scale(top, 1 - k / RINGS), scale(normalize(p), k / RINGS))));
  const put = (n: Vec3) => out.vertex(scale(n, ball), n, color);
  const first = put(top);
  let before: number[] = [];
  for (let k = 1; k <= RINGS; k++) {
    const now = ring(k).map(put);
    now.forEach((a, i) => {
      const j = (i + 1) % now.length;
      if (k === 1) out.indices.push(first, a, now[j]);
      else out.indices.push(before[i], a, now[j], before[i], now[j], before[j]);
    });
    before = now;
  }
  roundRims(out, sides, r);
}

/** Volume enclosed by some triangles; right only when they close up and all look outwards. */
export function volumeOf(positions: ArrayLike<number>, indices: ArrayLike<number>): number {
  const at = (i: number): Vec3 => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
  let v = 0;
  for (let t = 0; t < indices.length; t += 3) v += dot(at(indices[t]), cross(at(indices[t + 1]), at(indices[t + 2]))) / 6;
  return v;
}
