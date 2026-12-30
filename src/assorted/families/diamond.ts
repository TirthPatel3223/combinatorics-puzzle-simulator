/**
 * Ji's Diamond-in-Diamond Octahedron: a 3x3x3 under an octahedron whose six tips reach down to the middles of the edges.
 * Where the numbers come from: docs/solid-ghosts.md.
 */

import { type Vec3, normalize } from '../../puzzle/vec';
import { BLACK, CORNERS, CUBE_GROUP, type Draft, FACES, type Family, S3, STICKERS, Y, aim, at, cutsOf, layers } from '../kit';
import type { Cut } from '../spec';
import { type P2, type Surf, plane } from '../surface';

/** The sides are 1 from the middle, so the tips are this far out. */
export const HIGH = S3;
/** Shares of that: where a tip ends and where a layer does. On a side the tips meet in the middles of the edges, and what is left is a triangle cut into four alike. */
export const DIAMOND_SIZES = { tip: 1 / 2, layer: 1 / 4 };

/** The first four seen on the upper half, anticlockwise from the front right; then those below them. Blue, white and pink are in no photo: guesses. */
const COLORS: Record<(typeof CORNERS)[number], string> = {
  UFR: '#8f82cf', UFL: '#e0602c', UBL: '#2f74c8', UBR: '#7fb84a',
  DFR: '#b8303a', DFL: '#e58ab8', DBL: '#f2f0ea', DBR: '#f3cf78',
};

/** The room a layer needs above its cut when it turns: its widest places are the corners of the triangles in the sides. */
export function sweep(n: Vec3, { tip, layer } = DIAMOND_SIZES, by = 0): Surf {
  const steps = 10;
  const rim = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const y = layer + ((tip - layer) * i) / steps;
    return [HIGH * Math.hypot(tip, 1 - tip - y) - by, HIGH * y];
  });
  return { kind: 'lathe', a: n, line: [[0, HIGH * layer], ...rim, [HIGH * tip - by, 9]], by: 0 };
}

export function diamondOctahedron(sizes = DIAMOND_SIZES): Draft {
  const { tip, layer } = sizes;
  const under = (n: Vec3): Surf => plane(n, layer * HIGH);
  const beyond = (n: Vec3): Surf => plane(n, tip * HIGH);
  const axes = FACES.map((f) => f.n);
  const square = (n: Vec3) => axes.filter((m) => m.every((x, i) => !(x && n[i])));
  return {
    name: 'Ji Dia-in-Dia Octahedron', kind: 'Octahedron', meta: 'Ji',
    about: 'A 3×3×3 as an octahedron. The centres are its six tips and reach down to the middles of its edges; the edges and corners are the small triangles between them, a diamond inside the diamond. A turn never changes the shape. The tips show four colours each, so they must point the right way too. Three of the eight colours are not to be seen in the photos and are guesses.',
    body: CORNERS.map((c, i) => ({ s: plane(at(c), 1), color: i })),
    colors: CORNERS.map((c) => COLORS[c]),
    cuts: [
      ...cutsOf(...axes.map(beyond)),
      ...axes.map((n): Cut => ({ s: under(n), within: axes.map((_, i) => [i, -1] as const) })),
      // The tips are hollowed where the neighbouring layers pass behind them.
      ...axes.map((n): Cut => ({ s: sweep(n, sizes, 0.012), where: (p) => square(n).some((m) => p[0] * m[0] + p[1] * m[1] + p[2] * m[2] > tip * HIGH), behind: true })),
    ],
    grips: layers(under).map((g) => ({ ...g, middle: true })),
    // The stems that the tips stand on.
    hidden: (c) => c.filter((x) => Math.abs(x) > 0.05).length === 1,
    group: CUBE_GROUP,
    views: { corner: { dir: aim(28, 24), up: Y }, face: { dir: normalize([1, 1, 1]), up: Y }, edge: { dir: aim(45), up: Y } },
    look: { ...STICKERS, plastic: BLACK, border: 0.026, corner: 0.024, round: 0.012, ridge: 0.016 },
    scramble: 25,
    example: "R U R' U'",
  };
}

export const DIAMOND: Family = { 'ji-dia-in-dia-octahedron': () => diamondOctahedron() };
