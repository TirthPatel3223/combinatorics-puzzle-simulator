/**
 * Manqube's ghosts: a 3×3×3 or 4×4×4 tilted inside a prism, a double pyramid or a regular solid, every layer at an angle
 * of its own. A face of the regular solids and a side of the prism lie 1 from the middle. Where the numbers come from is
 * told in docs/solid-ghosts.md; tools/gridmods/ghostfit.py finds them.
 */

import { type Vec3, normalize } from '../puzzle/vec';
import type { GridModId } from './ids';
import { D, type Draft, type Views, Y, Z, askew, look, neg, rotated, settled } from './kit';
import type { Triple } from './spec';
import { plane } from './surface';

const PHI = (1 + Math.sqrt(5)) / 2;
/** The corners of the double pyramids' waist lie this far out. */
export const WAIST = 1.4;
const SIX_ROUND = [0, 60, 120, 180, 240, 300];
const SIGNS: readonly Vec3[] = [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z): Vec3 => [x, y, z])));
/** (0, ±a, ±b) and the same with the axes moved round. */
const golden = (a: number, b: number): Vec3[] => [1, -1].flatMap((s) => [1, -1].flatMap((t): Vec3[] => [[0, s * a, t * b], [s * a, t * b, 0], [t * b, 0, s * a]]));

type Side = readonly [n: Vec3, d: number];
const at1 = (list: readonly Vec3[]): Side[] => list.map((n) => [normalize(n), 1]);
export const SOLIDS = {
  /** `high` is half the height; for the octahedron, its height beside the regular one's. */
  prism: (high: number): Side[] => [...SIX_ROUND.map((a): Side => [look(a, 0), 1]), [Y, high], [neg(Y), high]],
  dipyramid: (high: number): Side[] => {
    const wide = WAIST * Math.cos(30 * D);
    const slope = Math.atan2(wide, high) / D;
    return [slope, -slope].flatMap((e) => SIX_ROUND.map((a): Side => [look(a, e), wide * Math.cos(slope * D)]));
  },
  /** With `high` below 1 the two tips above and below are pressed in: a square double pyramid. */
  octahedron: (high: number): Side[] => {
    const lean = Math.hypot(1, 1, 1 / high);
    return SIGNS.map(([x, y, z]): Side => [[x / lean, y / high / lean, z / lean], Math.sqrt(3) / lean]);
  },
  dodecahedron: () => at1(golden(PHI, 1)),
  icosahedron: () => at1([...SIGNS, ...golden(PHI, 1 / PHI)]),
} as const;

export interface SolidGhost {
  readonly solid: keyof typeof SOLIDS;
  readonly high?: number;
  /** The mechanism: its turn as a rotation vector, its middle seen from the body's, and the thickness of an inner layer. */
  readonly tilt: Triple;
  readonly middle: Triple;
  readonly u: number;
  /** The angles of the layers in degrees, from the lowest up. */
  readonly turns: readonly number[];
  readonly border: number;
  readonly plastic: string;
  readonly sticker: string;
  readonly views: Views;
  readonly about: string;
  readonly source: string;
}

export function solidGhost(g: SolidGhost): Draft {
  const { u } = g;
  const cut = g.turns.length === 3 ? [-u / 2, u / 2] : [-u, 0, u];
  // The fit counts turns about its second axis clockwise.
  const s = settled(rotated(g.tilt), [cut, cut, cut], 1, g.turns.map((t) => -t));
  const own = askew(s.axes, s.cuts, s.main, s.turns);
  const c = g.middle;
  return {
    ...own,
    meta: 'Manish Rathod · Manqube',
    about: `${g.about} In the solved shape the layers of one stack stand askew, so only they can turn until the small letters have lined them up. After that every layer always turns, and every turn changes the shape. One colour: solved by shape. The tilt, the cuts and the angles are fitted to the maker's photos.`,
    source: g.source,
    bodies: [{ faces: SOLIDS[g.solid](g.high ?? 1).map(([n, d]) => ({ s: plane(n, d - n[0] * c[0] - n[1] * c[1] - n[2] * c[2]), color: 0 })) }],
    colors: [g.sticker],
    look: { plastic: g.plastic, border: g.border, corner: 0.03, round: 0.024 },
    views: g.views,
    middle: neg(c),
    example: `${own.lead.join(' ')} [R, U]`,
  };
}

const MANQUBE = (page: string) => `Modelled on the photos of its maker, <a href="https://${page}" target="_blank" rel="noopener">Manqube</a>.`;
const PRISM_VIEWS: Views = { corner: { dir: look(20, 30), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(30, 0), up: Y } };
const pyramidViews = (high: number): Views => ({ corner: { dir: look(14, 20), up: Y }, face: { dir: SOLIDS.dipyramid(high)[0][0], up: Y }, edge: { dir: Z, up: Y } });
const octaViews = (high: number): Views => ({ corner: { dir: look(28, 24), up: Y }, face: { dir: normalize([1, 1 / high, 1]), up: Y }, edge: { dir: look(45, 0), up: Y } });
const DODECA_VIEWS: Views = { corner: { dir: look(12, 24), up: Y }, face: { dir: normalize([1, 0, PHI]), up: Y }, edge: { dir: Z, up: Y } };
const ICOSA_VIEWS: Views = { corner: { dir: look(12, 24), up: Y }, face: { dir: normalize([1 / PHI, 0, PHI]), up: Y }, edge: { dir: Z, up: Y } };

/** Fitted by tools/gridmods/ghostfit.py. Colours: plastic and stickers as in the photos. */
export const GHOST_SOLIDS = {
  'manqube-3x3-hexagonal-ghost': {
    solid: 'prism', high: 0.942, tilt: [-0.021, 1.1671, 2.9239], middle: [-0.0007, -0.0336, -0.0106], u: 0.4258, turns: [83.17, 22.3, 67.92], border: 0.052, plastic: '#1c3fc4', sticker: '#eeeeea', views: PRISM_VIEWS,
    about: 'A 3×3×3 tilted inside a six-sided prism.', source: MANQUBE('manqube.com/puzzles/3x3x3-hexagonal-ghost/'),
  },
  'manqube-3x3-hexagonal-bipyramid-ghost': {
    solid: 'dipyramid', high: 1.129, tilt: [0.0625, 2.8344, 1.1686], middle: [-0.0072, -0.0178, -0.0097], u: 0.4064, turns: [16.58, 60.68, 43.59], border: 0.04, plastic: '#17191c', sticker: '#cfd1d2', views: pyramidViews(1.129),
    about: 'A 3×3×3 tilted inside a six-sided double pyramid.', source: MANQUBE('thedesignerpuzzles.com/product/3x3x3-hexagonal-bipyramid-ghost-cube/'),
  },
  'manqube-4x4-octahedron-ghost': {
    solid: 'octahedron', tilt: [-0.8706, 1.1885, 2.3218], middle: [-0.0025, 0.002, -0.0032], u: 0.3231, turns: [56.68, 10.85, 41.38, 55.89], border: 0.043, plastic: '#eef0ec', sticker: '#d8202a', views: octaViews(1),
    about: 'A 4×4×4 tilted inside an octahedron.', source: MANQUBE('thedesignerpuzzles.com/product/4x4x4-octahedron-ghost-cube-manqube/'),
  },
  'manqube-4x4-dodecahedron-ghost': {
    solid: 'dodecahedron', tilt: [-0.0121, -2.6182, -1.7846], middle: [-0.0008, 0.0075, 0.0173], u: 0.3032, turns: [8.86, 48.12, 13.31, 88.26], border: 0.036, plastic: '#17191c', sticker: '#04b4d8', views: DODECA_VIEWS,
    about: 'A 4×4×4 tilted inside a dodecahedron.', source: MANQUBE('manqube.com/puzzles/4x4x4-dodecahedron-ghost-cube/'),
  },
  'manqube-4x4-icosahedron-ghost': {
    solid: 'icosahedron', tilt: [-0.0129, -2.7317, -1.5193], middle: [-0.0018, -0.0226, 0.0045], u: 0.3119, turns: [72.8, 22.59, 64.94, 17.39], border: 0.032, plastic: '#131414', sticker: '#22d62c', views: ICOSA_VIEWS,
    about: 'A 4×4×4 tilted inside an icosahedron.', source: MANQUBE('manqube.com/puzzles/4x4x4-icosahedron-ghost/'),
  },
  'manqube-4x4-hexagonal-bipyramid-ghost': {
    solid: 'dipyramid', high: 1.23, tilt: [-2.0611, 0.4947, 1.2262], middle: [-0.0224, -0.0163, -0.0146], u: 0.2827, turns: [46.88, 81.71, 22.2, 67.79], border: 0.032, plastic: '#2b2fc0', sticker: '#fb5a12', views: pyramidViews(1.23),
    about: 'A 4×4×4 tilted inside a six-sided double pyramid.', source: MANQUBE('manqube.com/puzzles/4x4x4-hexagonal-bipyramid-ghost/'),
  },
  'manqube-3x3-octahedron-ghost': {
    solid: 'octahedron', high: 0.836, tilt: [-0.6478, -1.7086, -1.3267], middle: [-0.0036, -0.0056, -0.0008], u: 0.4036, turns: [33.63, 85.55, 19.23], border: 0.032, plastic: '#1a30c8', sticker: '#eda514', views: octaViews(0.836),
    about: 'A 3×3×3 tilted inside an octahedron pressed in between two tips.', source: MANQUBE('manqube.com/puzzles/3x3x3-octahedron-ghost/'),
  },
} satisfies Partial<Record<GridModId, SolidGhost>>;

export const GHOSTS_IN_SOLIDS = Object.fromEntries(Object.entries(GHOST_SOLIDS).map(([id, g]) => [id, () => solidGhost(g)])) as Record<keyof typeof GHOST_SOLIDS, () => Draft>;
