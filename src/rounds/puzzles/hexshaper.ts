/**
 * VeryPuzzle's Hex Shaper: three circles in a triangle, each cut by the six circles that stand round it like its neighbours, so all
 * turn by 60°. The body is a little inflated, and so are the pieces: away from home they stand too high on one side and too low on
 * the other. Lengths are radii of a circle; spacing, dome and body were fitted to both of the shop's photos at once.
 */
import { length, sub } from '../../puzzle/vec';
import type { Grip, Spec } from '../spec';
import { type P2, type Tile, type Wall, around, lay } from './flat';

/** Between the middles of two circles: fitted 1.4000. */
export const APART = 1.4;
/** The top falls away from the middle by this times the distance squared: fitted 0.038. */
const DOME = 0.038;
/** The two shells of the body meet this far below the top. */
const HALF = 0.3;
export const dome = ([x, y]: P2): number => HALF - DOME * (x * x + y * y);
/** The corners of the body: this far out, 20° to either side of the three circles. */
export const BODY: readonly P2[] = [90, 210, 330].flatMap((a) => [-20, 20].map((d): P2 => [2.34 * Math.cos(((a + d) * Math.PI) / 180), 2.34 * Math.sin(((a + d) * Math.PI) / 180)]));

const D = Math.PI / 180;
const NAMES = ['A', 'B', 'C'] as const;
export const CENTRES: readonly P2[] = [90, 210, 330].map((a): P2 => [(APART / Math.sqrt(3)) * Math.cos(a * D), (APART / Math.sqrt(3)) * Math.sin(a * D)]);
const inCircle = (p: P2, c: P2) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 1;

/** Where two circles meet, on the side of a point. */
function meet(a: P2, b: P2, by: P2): P2 {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.hypot(dx, dy);
  const h = Math.sqrt(1 - (d * d) / 4) / d;
  const both = [1, -1].map((s): P2 => [(a[0] + b[0]) / 2 - s * h * dy, (a[1] + b[1]) / 2 + s * h * dx]);
  const off = (p: P2) => Math.hypot(p[0] - by[0], p[1] - by[1]);
  return off(both[0]) < off(both[1]) ? both[0] : both[1];
}

/** Colours: a circle has its own, the lens of two circles that of the pair, the piece in all three is yellow. */
const PAIRS: Readonly<Record<string, number>> = { '0': 0, '1': 1, '2': 2, '01': 3, '02': 4, '12': 5, '012': 6 };

/** Three middles, and round them quads and triangles by turns; the circles share seven pieces. */
export const HEX_TILES: readonly Tile[] = (() => {
  const out: Tile[] = [];
  CENTRES.forEach((own, i) => {
    const c = Array.from({ length: 6 }, (_, k): P2 => [own[0] + APART * Math.cos(60 * k * D), own[1] + APART * Math.sin(60 * k * D)]);
    const rim: Wall = { c: own, side: -1 };
    const at = (r: number, a: number): P2 => [own[0] + r * Math.cos(a * D), own[1] + r * Math.sin(a * D)];
    const put = (kind: string, walls: Wall[], corners: P2[], middle: P2) => {
      if (out.some((t) => Math.hypot(t.middle[0] - middle[0], t.middle[1] - middle[1]) < 0.02)) return;
      const color = PAIRS[CENTRES.flatMap((q, j) => (inCircle(middle, q) ? [j] : [])).join('')];
      out.push({ kind, center: lay(middle), middle, walls, corners, color, outline: around(middle, walls, corners, 4).map((p) => lay(p)) });
    };
    put('middle', c.map((q): Wall => ({ c: q, side: 1 })), c.map((q, k) => meet(q, c[(k + 1) % 6], own)), own);
    c.forEach((q, k) => {
      const [next, last] = [c[(k + 1) % 6], c[(k + 5) % 6]];
      const a = 60 * k;
      put('quad', [rim, { c: q, side: -1 }, { c: next, side: 1 }, { c: last, side: 1 }], [meet(q, next, own), meet(q, last, own), meet(own, next, at(1, a)), meet(own, last, at(1, a))], at(APART / 2, a));
      const tip = at(APART / Math.sqrt(3), a + 30);
      put('triangle', [rim, { c: q, side: -1 }, { c: next, side: -1 }], [meet(q, next, own), meet(own, q, at(1, a + 60)), meet(own, next, at(1, a))], tip);
    });
    void i;
  });
  return out;
})();

const grips: readonly Grip[] = CENTRES.map((c, i) => {
  const at = lay(c);
  return { name: NAMES[i], label: ['upper', 'left', 'right'][i] + ' circle', group: 'Circles', axis: [0, 1, 0], at, degrees: 60, holds: (p) => Math.hypot(p[0] - at[0], p[2] - at[2]) < 1, label3: [at[0] * 1.3, 0.55, at[2] * 1.3] };
});

export const hexShaper: Omit<Spec, 'id'> = {
  kind: 'Flat puzzle', name: 'Hex Shaper', meta: 'VeryPuzzle',
  about: 'Three circles that cross in one point of each pair and turn by 60°. The body is slightly inflated, so every piece has its own slope: turn a circle and its pieces stand proud on one side and sink in on the other. The underside is the same.',
  colors: ['#e02419', '#2536d6', '#22b52e', '#9a35b8', '#f0961a', '#39b8ea', '#f7e53a'], plastic: '#1b1c1e', parts: HEX_TILES, grips, radius: 2.3,
  views: {
    corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
    face: { dir: [0, 1, 0], up: [0, 0, -1] },
    edge: { dir: [0, 0.3, 1], up: [0, 1, 0] },
  },
  // Pieces of one shape differ in their slopes: like ones are only those that lie on the dome as they should.
  solved: (s) => HEX_TILES.every((t, i) => {
    const { m, t: shift } = s.pose(i);
    return HEX_TILES.some((home) => home.color === t.color && home.kind === t.kind && length(sub(home.center, s.center(i))) < 1e-3) && t.outline!.every(([x, , z]) => {
      const now: P2 = [m[0] * x + m[2] * z + shift[0], -(m[6] * x + m[8] * z + shift[2])];
      return Math.abs(dome(now) - dome([x, -z])) < 1e-6;
    });
  }),
  click: (_part, now, point) => {
    const own = grips.filter((g) => g.holds(now));
    const off = (g: Grip) => Math.hypot(point[0] - g.at[0], point[2] - g.at[2]);
    return own.reduce((a, b) => (off(b) < off(a) ? b : a)).name;
  },
  scramble: (random) => {
    let last = -1;
    return Array.from({ length: 36 }, () => {
      last = (last + 1 + Math.floor(random() * (last < 0 ? 3 : 2))) % 3;
      return NAMES[last] + ['', '2', '3', "2'", "'"][Math.floor(random() * 5)];
    });
  },
  example: "A B' A' B C2",
};
