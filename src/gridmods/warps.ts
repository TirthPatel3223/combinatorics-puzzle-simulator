/**
 * Ten 3×3s: a plain one, three with shifted layers, a slanted one, a wavy one, one made of ridged balls and three with
 * pieces left out. Every number comes from corners and grooves marked on photos: docs/gridmods-3x3-warps.md tells how,
 * tools/gridmods/warps.py measures them.
 */

import { type Vec3, dot, length, normalize, scale } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, D, type Draft, SIDES, STRAIGHT, TALL_VIEWS, Y, Z, bare, boxBody, cells, cube, foil, gripsOf, look, neg, plain, shared, sticker } from './kit';
import type { Body, Face } from './spec';
import { ball, plane, ridged, wavy } from './surface';

const U = 1 / 3;
const THREE = cube(3, 2 * U);
const ANY = 'Any turn is always possible.';

/** A 3×3 whose cuts lie higher than the middle of the cube. */
const raised = (up: number, u: number): Pick<Draft, 'axes' | 'cuts' | 'blocks' | 'grips' | 'middle'> => ({ ...plain(STRAIGHT, cube(3, 2 * u)), middle: [0, -up, 0] });

export function irregular(up = 0.197, u = U): Draft {
  return {
    ...raised(up, u),
    meta: "Calvin's Puzzle",
    about: `A mirror cube whose layers differ in thickness only from top to bottom: the top looks like an ordinary 3×3. All stickers are the same silver foil, so it is solved by shape. ${ANY}`,
    bodies: [{ faces: boxBody([1, 1, 1], undefined, [0, up, 0]) }],
    colors: [COLOR.foil],
    look: { ...foil(0.05, 0.025, 0.04), crossing: 0.12 },
    example: '[R, F]',
  };
}

export function asymmetric(up = 0.2415, u = 0.34): Draft {
  return {
    ...raised(up, u),
    meta: 'MFJS · MoFang JiaoShi',
    about: `A stickerless 3×3 in six colours with a thin top, a thicker middle and a thick bottom layer. Side turns change the shape. ${ANY}`,
    bodies: [{ faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5], [0, up, 0]) }],
    colors: ['#f58a00', '#e02a2a', '#f3f1e4', '#f2d21c', '#0a9fd4', '#4cb82e'],
    look: { ...bare(0.03), crossing: 0.09 },
    example: '[R, F]',
  };
}

/**
 * The rainbow stickers: on each side the colour changes along lines at 45°, a sixth of its diagonal apart, so that every
 * sticker is divided. All the colours start at the two red corners: right-top-front and left-bottom-back.
 */
export function inequilateral(up = 0.2175, u = U): Draft {
  const TOP = [0, 1, 2, 3, 4, 5];
  const BOTTOM = [0, 1, 2, 5, 4, 3];
  const faces = SIDES.flatMap((n, i): Face[] => {
    const plus = i % 2 === 0;
    const s = plane(n, 1 - dot(n, [0, up, 0]));
    // Along the side's diagonal, seen from the middle of the cube.
    const along = [0, 1, 2].map((k) => (k === i >> 1 ? 0 : plus ? 1 : -1)) as unknown as Vec3;
    const line = (step: number, sign: 1 | -1) => plane(scale(along, sign), (sign * ((step * 2) / 3 - dot(along, [0, up, 0]))) / Math.SQRT2);
    return (plus ? TOP : BOTTOM).map((color, band): Face => ({
      s,
      color,
      split: true,
      only: [...(band > 0 ? [line(3 - band, 1)] : []), ...(band < 5 ? [line(2 - band, -1)] : [])],
    }));
  });
  return {
    ...raised(up, u),
    meta: 'YJ · MoYu',
    about: `A mirror cube in rainbow stickers: every sticker is divided along a slanted line, and red, orange, yellow, green, blue and purple run in bands from two opposite red corners. The layers differ in thickness from top to bottom, so side turns change the shape. ${ANY} The bottom is worked out from a photo of the scrambled cube.`,
    bodies: [{ faces }],
    colors: ['#d3202a', '#f77f1b', '#f7dc12', '#35b83a', '#0f6fd0', '#7a3cc0'],
    look: { ...sticker(0.052, 0.02, 0.04), crossing: 0.12 },
    example: '[R, F]',
  };
}

export function squished(s = 0.2177, u = 0.341): Draft {
  const n = [normalize([1, s, s]), normalize([s, 1, s]), normalize([s, s, 1])];
  return {
    ...plain(STRAIGHT, cube(3, 2 * u)),
    meta: 'DianSheng',
    about: `A plain 3×3 inside a cube that was pressed along one of its long diagonals: every side is a slanted rhombus and stands a little askew to the cuts. Turns change the shape, and the pieces of one colour all differ. ${ANY}`,
    bodies: [{ faces: n.flatMap((v, i): Face[] => [{ s: plane(v, 1), color: 2 * i }, { s: plane(neg(v), 1), color: 2 * i + 1 }]) }],
    colors: ['#2561d8', '#2fae49', '#eeeeec', '#f1d428', '#df2430', '#f2801f'],
    look: { ...bare(0.026), crossing: 0.055 },
    views: { corner: { dir: look(42, 24), up: Y }, face: { dir: n[2], up: Y }, edge: { dir: look(-45, 0), up: Y } },
    example: '[R, U]',
  };
}

/** Where a wavy cube's corners and the middles of its edges are, from its centre. */
export function wave3(f: readonly [number, number, number, number] = [1.023, -0.09, -0.289, 0.023]): Draft {
  const [corner, edge] = [0.805 * Math.sqrt(3), 0.96 * Math.SQRT2];
  const signs = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Vec3 => [x, y, z])));
  return {
    ...plain(STRAIGHT, THREE),
    meta: 'ZCube',
    about: `A stickerless 3×3 in a cloud-shaped body: the edges bulge, the corners are drawn in and hollow, and the centres are domes. It turns like any 3×3, and the shape comes back with every quarter turn. ${ANY} The waves are fitted to the shop's one photo.`,
    bodies: [{
      faces: SIDES.map((_, i) => ({ s: wavy((i >> 1) as 0 | 1 | 2, i % 2 ? -1 : 1, f), color: i })),
      within: signs.filter((v) => dot(v, v) > 1).map((v) => ({ n: normalize(v), d: dot(v, v) > 2 ? corner : edge })),
    }],
    colors: ['#f0c808', '#ece9e2', '#0a5fc8', '#8fe51a', '#c41414', '#ff8a0a'],
    look: { ...bare(0.04), crossing: [0.17, 0.2, 0.05] },
    views: TALL_VIEWS,
    example: "[R U R', U']",
  };
}

/** Every piece is a ball with rings round the line from the cube's centre, on a flat foot. */
export function spiral(at = 0.65, r = 0.306, depth = 0.02, foot = 0.6): Draft {
  const bodies: Body[] = [];
  const colors = ['#0b48b0', '#0f9a55', '#fb3a2c', '#fb6a1c', '#fcc800', '#f1efe9'];
  const base = boxBody([foot, foot, foot], [0, 1, 2, 3, 4, 5]);
  const blocks = cells(THREE, (x, y, z) => {
    const v: Vec3 = [x - 1, y - 1, z - 1];
    if (!length(v)) return null;
    const own = SIDES.flatMap((n, i) => (dot(n, v) > 0 ? [i] : []));
    const s = ridged(scale(v, at), v, r, depth, 26 * D, 18 * D);
    return bodies.push({ faces: own.length > 1 ? shared(s, own.map((i) => SIDES[i]), own) : [{ s, color: own[0] }], foot: base }) - 1;
  });
  return {
    axes: STRAIGHT,
    cuts: THREE,
    blocks,
    grips: gripsOf(STRAIGHT, THREE),
    meta: 'DianSheng',
    about: `A 3×3 whose 26 pieces are ridged balls, like honey dippers that point away from the middle. It turns like any 3×3. ${ANY} White and green lie at the back of the shop's one photo, and the flat feet between the balls are simplified.`,
    bodies,
    colors,
    look: bare(0.02),
    example: "[R U R', U']",
  };
}

const GEO_COLORS = ['#1c53d6', '#0f9f86', '#eef2f5', '#dfe01a', '#e8261a', '#f78a14', '#e3eaee'];
const GLASS = 6;

/** A see-through cube with pieces left out: there only the feet show, cut out of a clear ball. here(x, y, z) for -1, 0 and 1. */
export function geo(here: (x: number, y: number, z: number) => boolean, about: string, r = 0.716): Draft {
  return {
    axes: STRAIGHT,
    cuts: THREE,
    blocks: cells(THREE, (x, y, z) => (x === 1 && y === 1 && z === 1 ? null : here(x - 1, y - 1, z - 1) ? 0 : 1)),
    grips: gripsOf(STRAIGHT, THREE),
    meta: 'MFJS · MoFang JiaoShi',
    about: `${about} The feet of the missing pieces sit in a clear ball and still turn, but they look alike and need not go home. ${ANY}`,
    bodies: [
      { faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]), clear: 0.72 },
      { faces: [{ s: ball([0, 0, 0], r), color: GLASS }], clear: 0.42 },
    ],
    colors: GEO_COLORS,
    look: { ...bare(0.022), core: '#dfe7ec' },
    example: "[R U R', U']",
  };
}
/** The closed ring of six corners and six edges that winds round the line between two missing corners, right-top-back and left-bottom-front. */
export const inRing = (x: number, y: number, z: number): boolean => {
  const kind = Math.abs(x) + Math.abs(y) + Math.abs(z);
  return kind > 1 && Math.abs(x + y - z) === kind - 2;
};

export const WARPS = {
  'qiyi-sail-3x3': () => ({
    ...plain(STRAIGHT, THREE),
    meta: 'QiYi',
    about: `An ordinary 3×3 with stickers on black plastic. ${ANY}`,
    bodies: [{ faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]) }],
    colors: [COLOR.white, '#c5d00a', '#5fd636', '#0a86cc', '#a81a1c', '#e8560f'],
    look: { ...sticker(0.063, 0.04, 0.045), crossing: 0.13 },
    example: '[R, U]',
  }),
  'z-wave-3x3': () => wave3(),
  'diansheng-spiral-3x3': () => spiral(),
  'diansheng-galaxy-squished-3x3': () => squished(),
  'mfjs-asymmetric-cube': () => asymmetric(),
  'yj-inequilateral-3x3': () => inequilateral(),
  'calvins-irregular-cube': () => irregular(),
  'mfjs-geo-cube-a': () => ({
    ...geo(inRing, 'A see-through 3×3 of which only twelve pieces are left: a closed ring of six corners and six edges that winds round the middle.'),
    views: { corner: { dir: look(32, 22), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(0, 45), up: Y } },
  }),
  'mfjs-geo-cube-b': () => ({
    ...geo((_, y, z) => y > 0 || z < 0, 'A see-through 3×3 with a 2×2×3 block left out: two full layers side by side, fifteen pieces.'),
    views: { corner: { dir: look(38, -24), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(0, -45), up: Y } },
  }),
  'mfjs-geo-cube-c': () => ({
    ...geo((x, y, z) => x > 0 || y > 0 || z < 0, 'A see-through 3×3 with a 2×2×2 block left out at one corner: nineteen pieces, three full layers.'),
    views: { corner: { dir: look(-38, -28), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(0, -45), up: Y } },
  }),
} satisfies Partial<Record<GridModId, () => Draft>>;
