/**
 * The frames of the flat puzzles, read off the shop's photos after the fitted cameras had straightened them. Radii of a circle,
 * x to the right, y up, from the middle of the puzzle.
 */
import { ELIAC_GAP } from './eliac';
import type { GeraniumId } from './geranium';
import { type P2, turned } from './flat';
import { GERANIUMS } from './petals.data';

export interface Frame {
  readonly outline: readonly P2[];
  readonly screws: readonly P2[];
  /** Radius of a screw's head, and whether it is a brass cone instead of a steel one. */
  readonly head: number;
  readonly brass?: boolean;
}

/** A smooth closed line through some points. */
function smooth(points: readonly P2[], steps = 8): P2[] {
  const n = points.length;
  return points.flatMap((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    return Array.from({ length: steps }, (_, s): P2 => {
      const t = s / steps;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      return [f(0), f(1)];
    });
  });
}
const polar = (r: number, degrees: number): P2 => turned([r, 0], degrees);
/** A profile from one ear to halfway between two, mirrored and repeated. */
function eared(profile: readonly (readonly [degrees: number, r: number])[], folds: number, first: number): P2[] {
  const half = 180 / folds;
  const one = [...profile, ...[...profile].reverse().flatMap(([d, r]) => (d === half || d === 0 ? [] : [[2 * half - d, r] as const]))];
  return smooth(Array.from({ length: folds }, (_, k) => one.map(([d, r]) => polar(r, first + 2 * half * k + d))).flat(), 4);
}
/** The outline of circles of radius `r`, the notches between them rounded by `fillet`. */
export function scallops(centres: readonly P2[], r: number, fillet: number): P2[] {
  const big = r + fillet;
  // Grown by the fillet, then shrunk back: the points of the grown outline, pushed inwards along its normals.
  return rim(centres, big, 0.02).map(({ p, n }): P2 => [p[0] - fillet * n[0], p[1] - fillet * n[1]]).flatMap((p, i, all) => {
    const q = all[(i + 1) % all.length];
    const gap = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (gap < 0.08) return [p];
    // A notch: the circle of the fillet, seen from inside.
    const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const h = Math.sqrt(Math.max(0, fillet * fillet - (gap * gap) / 4));
    const side: P2 = [(q[1] - p[1]) / gap, -(q[0] - p[0]) / gap];
    const c: P2 = [m[0] + side[0] * h, m[1] + side[1] * h];
    const a = Math.atan2(p[1] - c[1], p[0] - c[0]);
    let way = Math.atan2(q[1] - c[1], q[0] - c[0]) - a;
    if (way > Math.PI) way -= 2 * Math.PI;
    if (way < -Math.PI) way += 2 * Math.PI;
    const k = Math.ceil(gap / 0.04);
    return Array.from({ length: k }, (_, s): P2 => [c[0] + fillet * Math.cos(a + (way * s) / k), c[1] + fillet * Math.sin(a + (way * s) / k)]);
  });
}

/** The outer outline of some circles, anticlockwise, with its normals. */
export function rim(centres: readonly P2[], r: number, step = 0.05): { p: P2; n: P2 }[] {
  // Start at the point farthest to the right and always go on along the circle that is outermost.
  let on = centres.reduce((a, c, i) => (c[0] > centres[a][0] ? i : a), 0);
  let angle = 0;
  const out: { p: P2; n: P2 }[] = [];
  const at = (i: number, a: number): P2 => [centres[i][0] + r * Math.cos(a), centres[i][1] + r * Math.sin(a)];
  const start = on;
  for (let guard = 0; guard < 4 * centres.length; guard++) {
    // The next circle this one runs into.
    let next = { by: 2 * Math.PI, i: -1, a: 0 };
    centres.forEach((c, i) => {
      if (i === on) return;
      const [dx, dy] = [c[0] - centres[on][0], c[1] - centres[on][1]];
      const d = Math.hypot(dx, dy);
      if (d >= 2 * r - 1e-9 || d < 1e-9) return;
      const enter = Math.atan2(dy, dx) - Math.acos(d / (2 * r));
      let by = (enter - angle) % (2 * Math.PI);
      if (by < 1e-9) by += 2 * Math.PI;
      if (by < next.by - 1e-9) {
        const p = at(on, angle + by);
        next = { by, i, a: Math.atan2(p[1] - c[1], p[0] - c[0]) };
      }
    });
    const home = on === start && guard > 0 && angle < 0 ? -angle : Infinity;
    const far = Math.min(next.by, home, 2 * Math.PI);
    const k = Math.max(1, Math.round((far * r) / step));
    for (let s = 0; s < k; s++) {
      const a = angle + (far * s) / k;
      out.push({ p: at(on, a), n: [Math.cos(a), Math.sin(a)] });
    }
    if (far === home || next.i < 0) break;
    on = next.i;
    angle = Math.atan2(Math.sin(next.a), Math.cos(next.a));
    if (on === start && Math.abs(angle) < 1e-9) break;
  }
  return out;
}

/** Both puzzles with five circles round one point lie in the same frame, turned a little on the Plus. */
const SQUARE = [[0, 2.91], [3, 2.86], [5, 2.75], [7, 2.6], [10, 2.38], [14, 2.22], [19, 2.145], [27, 2.12], [45, 2.11]] as const;
const WIDE = [[0, 3.52], [2, 3.45], [3.5, 3.31], [5.5, 3.08], [8, 2.92], [12, 2.81], [18, 2.72], [27, 2.63], [45, 2.57]] as const;
const FIVE = [[0, 3.34], [2, 3.325], [6, 3.255], [12, 3.18], [20, 3.15], [28, 3.15], [36, 3.17]] as const;


const mini: readonly P2[] = [[-1.47, 0], [-1.41, 0.56], [-1.13, 1.13], [-0.69, 1.47], [-0.12, 1.53], [0.62, 1.42], [1.38, 1.32], [2.12, 1.24], [2.62, 1], [2.9, 0.56], [2.95, -0.06], [2.9, -0.62], [2.69, -1.06], [2.25, -1.25], [1.5, -1.16], [0.62, -1.2], [-0.19, -1.22], [-0.88, -1.22], [-1.28, -0.94], [-1.44, -0.5]];

/** The right half of the butterfly, from the fork of the feelers to the notch below; its middle line is at 0. */
const wing: readonly P2[] = [[0.12, 1.22], [0.26, 1.46], [0.35, 1.53], [0.43, 1.46], [0.39, 1.28], [0.25, 1.05], [0.17, 0.8], [0.15, 0.55], [0.19, 0.38], [0.36, 0.33], [0.55, 0.4], [1.21, 0.83], [1.93, 1.21], [2.64, 1.48], [3.36, 1.6], [3.83, 1.63], [4.12, 1.55], [4.29, 1.36], [4.25, 1.05], [4.05, 0.76], [3.95, 0.55], [3.9, 0.24], [3.79, -0.14], [3.55, -0.57], [3.17, -0.95], [2.74, -1.24], [2.43, -1.4], [2.42, -1.55], [2.53, -1.78], [2.55, -2.02], [2.48, -2.2], [2.53, -2.57], [2.52, -3.05], [2.38, -3.52], [2.12, -3.88], [1.74, -4.02], [1.31, -3.98], [0.98, -3.74], [0.64, -3.45], [0.31, -3.29]];
const wingScrews: readonly P2[] = [[3, 1.2], [3.22, 1.03], [3.43, 0.84], [1.06, 0.49], [0.11, 0.45], [2.31, -1.21], [1.94, -1.86], [2.14, -2.12], [2.27, -2.51], [2.19, -3.15], [1.63, -3.75]];

const four = (r: number, first: number): P2[] => [0, 90, 180, 270].map((a) => polar(r, first + a));
const quarter: readonly P2[] = [[0.5, 1.26], [1, 1.16], [1.3, 1.07], [1.43, 0.98], [1.5, 0.85], [1.58, 0.5]];
const ELIAC: readonly P2[] = [[1.63, 0], ...[...quarter].reverse(), [0, 1.305], ...quarter.map(([x, y]): P2 => [-x, y]), [-1.63, 0], ...[...quarter].reverse().map(([x, y]): P2 => [-x, -y]), [0, -1.3], ...quarter.map(([x, y]): P2 => [x, -y])];

/** A frame, with the middle of its puzzle in the lengths of petals.data.ts. */
export function frameOf(id: GeraniumId | 'eliac-puzzle', middle: P2): Frame {
  const back = ([x, y]: P2): P2 => [x - middle[0], y - middle[1]];
  const discs: readonly P2[] = id === 'eliac-puzzle' ? [] : GERANIUMS[id].discs;
  const steel = 0.075;
  switch (id) {
    case 'mini-geranium':
      return { outline: smooth([...mini].reverse()).map(back), screws: ([[0.68, 1.19], [-0.95, -0.88], [2.38, -0.77]] as const).map(back), head: 0.145, brass: true };
    case 'pocket-geranium': {
      const [half, r] = [1.105, 1.41];
      const end = (s: number) => Array.from({ length: 33 }, (_, i): P2 => [s * half + r * Math.cos((s > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * i) / 32), r * Math.sin((s > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * i) / 32)]);
      return { outline: [...end(1), ...end(-1)], screws: [[1.6, 1.17], [-1.6, 1.17], [-1.6, -1.17], [1.6, -1.17]], head: steel };
    }
    case 'geranium-puzzle':
      return { outline: eared(SQUARE, 4, 45).map(back), screws: four(2.45, 45).map(back), head: steel };
    case 'geranium-plus':
      return { outline: eared(SQUARE, 4, 63.4).map(back), screws: four(2.44, 63.4).map(back), head: steel };
    case 'geranium-v':
      return { outline: eared(WIDE, 4, 63).map(back), screws: four(3.06, 63).map(back), head: steel };
    case 'super-geranium':
    case 'super-geranium-plus':
      return { outline: eared(FIVE, 5, 70).map(back), screws: [0, 1, 2, 3, 4].flatMap((k) => [polar(3.07, 70 + 72 * k), polar(3, 34 + 72 * k)]).map(back), head: 0.06 };
    case 'geranium-w': {
      const ring = discs.filter((p) => Math.hypot(...p) > 1);
      return { outline: scallops(ring, 1.45, 0.15).map(back), screws: ring.flatMap(([x, y]) => [polar(3.53, (Math.atan2(y, x) * 180) / Math.PI), polar(3.22, (Math.atan2(y, x) * 180) / Math.PI + 18)]).map(back), head: 0.05 };
    }
    case 'olympic-geranium':
      return {
        outline: scallops(discs, 1.32, 0.2).map(back), head: 0.055,
        screws: ([[0, 1.2], [-1.04, 0.57], [-0.99, -0.64], [0, -1.14], [1.12, 0.39], [1.12, -1.96], [2.26, 1.2], [3.38, 0.39], [2.26, -1.15], [3.4, -1.96], [4.5, 1.2], [5.55, 0.57], [5.5, -0.64], [4.53, -1.13]] as const).map(back),
      };
    case 'butterfly-geranium': {
      const axis = (Math.min(...discs.map((p) => p[0])) + Math.max(...discs.map((p) => p[0]))) / 2;
      const put = (s: number) => ([x, y]: P2): P2 => back([axis + s * x, y]);
      return { outline: smooth([put(1)([0, 1.09]), ...wing.map(put(1)), put(1)([0, -3.24]), ...[...wing].reverse().map(put(-1))].reverse(), 6), screws: [...wingScrews.flatMap((p) => [put(1)(p), put(-1)(p)]), put(1)([0, -3.1])], head: 0.055 };
    }
    case 'eliac-puzzle':
      return { outline: smooth(ELIAC).map(([x, y]) => back([x + ELIAC_GAP / 2, y])), screws: ([[1.315, 0.82], [-1.315, 0.82], [-1.315, -0.82], [1.315, -0.82]] as const).map(([x, y]) => back([x + ELIAC_GAP / 2, y])), head: 0.075 };
  }
}
