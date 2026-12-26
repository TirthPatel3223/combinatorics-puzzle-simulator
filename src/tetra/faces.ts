import { type Vec3, add, dot, length, normalize, scale } from '../puzzle/vec';
import { FACE_NORMALS, V } from './directions';
import type { Region } from './round';

/**
 * Cuts drawn on a face. A groove on a flat face, turned round the axis of the part that moves, sweeps the whole
 * surface between that part and the rest. So the pattern on one face is all there is to measure.
 *
 * Spots on the front face are [x, v]: x to the right and v up from the middle of the face, in units of the frame.
 * Its corners are at 2 sqrt 2 = 2.83 from the middle, its sides at sqrt 2 = 1.41, and a side is 4.90 long.
 */
export type Spot = readonly [x: number, v: number];

const F = FACE_NORMALS[3];
const UP = normalize(add(V[0], scale(F, -dot(V[0], F))));
export const HEIGHT = 2 * Math.SQRT2;
export const INNER = Math.SQRT2;
export const SIDE = 2 * Math.sqrt(6);

export const onFace = ([x, v]: Spot): Vec3 => add(add(F, [x, 0, 0]), scale(UP, v));
/** The spot at `share` of the way along the side from corner L to corner R (0 = L), or along U to R. */
export const alongBase = (share: number): Spot => [SIDE * (share - 0.5), -INNER];
export const alongRight = (share: number): Spot => [(SIDE / 2) * share, HEIGHT - (HEIGHT + INNER) * share];
/** A spot turned about the middle of the face, clockwise, by thirds of a full turn. */
export const third = ([x, v]: Spot, times: number): Spot => {
  const a = (-2 * Math.PI * times) / 3;
  return [x * Math.cos(a) - v * Math.sin(a), x * Math.sin(a) + v * Math.cos(a)];
};

/** Spots along an arc from `a` to `b` that bulges by `bulge` to the left of the way (as a share of the chord). */
export function arc(a: Spot, b: Spot, bulge: number, steps = 24): Spot[] {
  if (Math.abs(bulge) < 1e-6) return Array.from({ length: steps + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps] as const);
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  // Tangent of a quarter of the arc's angle is twice the bulge.
  const quarter = Math.atan(2 * bulge);
  const c = Math.hypot(dx, dy);
  const r = c / (2 * Math.sin(2 * quarter));
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const h = r * Math.cos(2 * quarter);
  const [cx, cy] = [mx + (dy / c) * h, my - (dx / c) * h];
  const from = Math.atan2(a[1] - cy, a[0] - cx);
  const R = Math.abs(r);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = from - (4 * quarter * i) / steps;
    return [cx + R * Math.cos(t), cy + R * Math.sin(t)] as const;
  });
}

/** A line of spots moved to its left by `by(t)`, t from 0 to 1 along it. */
export const beside = (spots: readonly Spot[], by: (t: number) => number): Spot[] => spots.map((s, i) => {
  const [a, b] = [spots[Math.max(0, i - 1)], spots[Math.min(spots.length - 1, i + 1)]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = by(i / (spots.length - 1));
  return [s[0] - ((b[1] - a[1]) / l) * d, s[1] + ((b[0] - a[0]) / l) * d];
});

/**
 * The part that turns round `n`, above the groove through `spots` on the front face: from the line that halves
 * the face (or from the turned part's own mirror line) outwards to the edge of the puzzle.
 * `hub` is the height at which the cut meets the axis.
 */
export function swept(n: Vec3, spots: readonly Spot[], hub: number, drawn?: readonly Spot[]): Region {
  const outline = profile(n, spots, hub);
  return { type: 'spin', n: length(n) > 0 ? normalize(n) : n, outline, ...(drawn ? { drawn: profile(n, drawn, hub) } : {}) };
}

function profile(n: Vec3, spots: readonly Spot[], hub: number): [number, number][] {
  const line = spots.map((s): [number, number] => {
    const p = onFace(s);
    const z = dot(n, p);
    return [Math.sqrt(Math.max(0, dot(p, p) - z * z)), z];
  });
  const last = line[line.length - 1];
  // Beyond the puzzle's edge the cut may go on anyhow; straight away from the edge is safest.
  const away: [number, number] = [last[0] + 6, last[1] + 6 * Math.SQRT1_2];
  return [[0, hub], ...line, away, [away[0], 12], [0, 12]];
}
