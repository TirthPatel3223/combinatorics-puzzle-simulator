/** The shape of the body, as a distance from the middle in every direction. Angles run clockwise from twelve o'clock. */

import type { ClockSpec, Vec2 } from './spec';

const TAU = 2 * Math.PI;
export const RAYS = 720;
export type Profile = readonly number[];

const polar = ([x, y]: Vec2): [r: number, a: number] => [Math.hypot(x, y), Math.atan2(x, y)];

/** Where a ray from the origin crosses a circle, nearest and farthest, or null. */
function crossings(angle: number, centre: Vec2, r: number): [number, number] | null {
  const [d, a] = polar(centre);
  const side = d * Math.sin(angle - a);
  if (Math.abs(side) >= r) return null;
  const mid = d * Math.cos(angle - a);
  const half = Math.sqrt(r * r - side * side);
  return mid + half > 0 ? [mid - half, mid + half] : null;
}

/** Tips and how far each side bulges, walked round clockwise as points. */
function rounded(tips: readonly Vec2[], r: number, bulge: boolean): Vec2[] {
  const t = [...tips].sort((p, q) => polar(p)[1] - polar(q)[1]);
  const n = t.length;
  const out: Vec2[] = [];
  const arc = ([cx, cy]: Vec2, radius: number, from: number, to: number) => {
    while (to < from - 1e-9) to += TAU;
    const steps = Math.max(1, Math.ceil((to - from) / 0.03));
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      out.push([cx + radius * Math.sin(a), cy + radius * Math.cos(a)]);
    }
  };
  // The direction a side faces: a quarter turn anticlockwise from the way it runs.
  const facing = (p: Vec2, q: Vec2) => Math.atan2(q[0] - p[0], q[1] - p[1]) - Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const [before, here, after] = [t[(i + n - 1) % n], t[i], t[(i + 1) % n]];
    // A bulging side is an arc about the opposite tip, so it starts and ends turned by half its angle.
    const lean = bulge ? Math.PI / 6 : 0;
    const start = facing(before, here) + lean;
    let end = facing(here, after) - lean;
    while (end < start) end += TAU;
    arc(here, r, start, end);
    if (bulge) arc(before, r + Math.hypot(after[0] - before[0], after[1] - before[1]), end, end + 2 * lean);
  }
  return out;
}

/** A convex outline round the origin, by rays. */
function byRays(points: readonly Vec2[]): number[] {
  const p = points.map(polar);
  return Array.from({ length: RAYS }, (_, k) => {
    const a = (k / RAYS) * TAU;
    const [ux, uy] = [Math.sin(a), Math.cos(a)];
    let best = 0;
    for (let i = 0; i < p.length; i++) {
      const [px, py] = points[i];
      const [qx, qy] = points[(i + 1) % p.length];
      const [ex, ey] = [qx - px, qy - py];
      const det = ux * ey - uy * ex;
      if (Math.abs(det) < 1e-12) continue;
      const s = (px * ey - py * ex) / det;
      const t = (px * uy - py * ux) / det;
      if (s > 0 && t > -1e-6 && t < 1 + 1e-6) best = Math.max(best, s);
    }
    return best;
  });
}

/** The outline of the plates, grown by `extra`. */
export function outlineOf({ outline, dials, wheels }: ClockSpec, extra = 0): Profile {
  if (outline.kind !== 'disc') return byRays(rounded(wheels.map((w) => dials[w]), outline.r + extra, outline.kind === 'reuleaux'));
  const raw = Array.from({ length: RAYS }, (_, k) => {
    const a = (k / RAYS) * TAU;
    return outline.lobes.reduce((r, lobe, i) => Math.max(r, crossings(a, dials[wheels[i]], lobe + extra)?.[1] ?? 0), outline.r + extra);
  });
  // The lobes run into the disc with a small fillet.
  const soft = 4;
  return raw.map((_, k) => {
    let sum = 0;
    for (let j = -soft; j <= soft; j++) sum += raw[(k + j + RAYS) % RAYS];
    return sum / (2 * soft + 1);
  });
}

/** True for the rays on which the wall is missing, because a wheel looks out there. */
export function windowsOf({ dials, wheels, gearR }: ClockSpec): readonly boolean[] {
  return Array.from({ length: RAYS }, (_, k) => wheels.some((w) => crossings((k / RAYS) * TAU, dials[w], gearR + 0.05)));
}

/** The wall between the plates: the outline, cut back in front of the wheels. */
export function wallOf(spec: ClockSpec): Profile {
  const { dials, wheels, gearR } = spec;
  return outlineOf(spec).map((r, k) => wheels.reduce((m, w) => {
    const c = crossings((k / RAYS) * TAU, dials[w], gearR + 0.05);
    return c ? Math.min(m, Math.max(0.1, c[0])) : m;
  }, r));
}

export const toPoints = (profile: Profile): Vec2[] => profile.map((r, k) => [r * Math.sin((k / RAYS) * TAU), r * Math.cos((k / RAYS) * TAU)]);

/** A gear seen from above, clockwise. */
export function gearPoints(r: number, teeth: number): Vec2[] {
  const depth = teeth > 16 ? 0.055 : 0.1;
  const out: Vec2[] = [];
  // Root, flank, tip, flank: shares of one tooth.
  const shape: [number, number][] = teeth > 16 ? [[0, 0], [0.22, 0], [0.4, 1], [0.6, 1], [0.78, 0]] : [[0, 0], [0.12, 0.25], [0.24, 0.8], [0.36, 1], [0.64, 1], [0.76, 0.8], [0.88, 0.25]];
  for (let k = 0; k < teeth; k++)
    for (const [s, h] of shape) {
      const a = ((k + s - 0.5) / teeth) * TAU;
      const q = r - depth * (1 - h);
      out.push([q * Math.sin(a), q * Math.cos(a)]);
    }
  return out;
}
