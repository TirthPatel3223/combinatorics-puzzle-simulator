/**
 * Ten 3×3s from TheCubicle (one is a 4×4) in the bodies of other solids: an octagonal prism, an octahedron, rhombic
 * dodecahedra, a flying saucer, a pillowed rhombohedron, the Penrose cube, and two plain 3×3s with stickers of their own.
 * Where the numbers come from is told in docs/gridmods-solids.md; tools/gridmods/solids_seed.py, solids_pillow.py measures them on the photos.
 */

import { type Vec3, add, normalize, scale, sub } from '../puzzle/vec';
import type { GridModId } from './ids';
import { BOX_VIEWS, COLOR, type Draft, SIX, STRAIGHT, X, Y, Z, boxBody, look, neg, plain, sticker, turned } from './kit';
import type { Face, Look, Spec } from './spec';
import { ball, bend, plane } from './surface';

const ANY = 'Every layer always turns.';
const THREE = (c: number): Spec['cuts'] => [[-c, c], [-c, c], [-c, c]];
/** The long diagonal on which some of these stand. */
const UP = normalize([1, 1, 1]);
/** The three axes and the three directions between them, all leaning alike against the diagonal. */
const AXES: readonly Vec3[] = [X, Y, Z];
const BETWEEN: readonly Vec3[] = AXES.map((n) => turned(UP, 180, n));

/** Maru: the corners are cut off just where the side cuts come out, and it is a little higher than wide. All cuts lie equally deep, or turned layers would not fit. */
export function prism(cut = 0.34, high = 1.04, border = 0.057): Draft {
  const slant = ([[1, 0, 1], [1, 0, -1], [-1, 0, -1], [-1, 0, 1]] as Vec3[]).map(normalize);
  return {
    ...plain(STRAIGHT, THREE(cut)),
    meta: 'Maru',
    about: `A 3×3 whose four upright edges are cut away, so that the prism has eight sides, each with a colour of its own. Turns of the four plain sides change the shape. ${ANY}`,
    bodies: [{ faces: [...boxBody([1, high, 1], SIX), ...slant.map((n, i): Face => ({ s: plane(n, (1 + cut) / Math.SQRT2), color: 6 + i }))] }],
    //       right      left       up         down       front      back       front right right back  back left  left front
    colors: ['#e0552b', COLOR.red, '#f2c60f', COLOR.white, '#127a50', '#1c5fc4', '#fb1fa0', '#7d4ea3', '#8fd3ee', '#8a5a33'],
    look: { ...sticker(border, 0.03, 0.026), plastic: '#efede6' },
    views: { ...BOX_VIEWS, corner: { dir: look(38, 27), up: Y } },
    example: '[R, U]',
  };
}

/** FanXin: the regular octahedron with its tips on the axes at distance 1. */
export function octahedron(cut = 0.2, border = 0.0413, corner = 0.02): Draft {
  // Seen on one tip, clockwise from the top, and then behind each of these.
  const faces: readonly [Vec3, string][] = [
    [[1, 1, 1], '#d8262f'], [[1, -1, 1], '#7ed02c'], [[-1, -1, 1], '#7e35b0'], [[-1, 1, 1], '#efeee8'],
    [[1, 1, -1], '#f29ac4'], [[1, -1, -1], '#f0e40c'], [[-1, -1, -1], '#f5761b'], [[-1, 1, -1], '#1b86d8'],
  ];
  return {
    ...plain(STRAIGHT, THREE(cut)),
    meta: 'FanXin',
    about: `A 3×3 in an octahedron. The six tips are its centres, the triangles in the middle of the faces its corners, and the bars its edges. The shape never changes, but each tip has four colours and must be turned the right way. ${ANY}`,
    bodies: [{ faces: faces.map(([n], i) => ({ s: plane(n, 1 / Math.sqrt(3)), color: i })) }],
    colors: faces.map(([, c]) => c),
    look: { ...sticker(border, corner, 0.016), lift: 0.012 },
    views: { corner: { dir: look(28, 22), up: Y }, face: { dir: UP, up: Y }, edge: { dir: normalize([0, 1, 1]), up: Y } },
    example: '[R, U]',
  };
}

const RHOMBIC: readonly Vec3[] = [[1, 1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1], [0, 1, 1], [0, -1, -1], [0, 1, -1], [0, -1, 1], [1, -1, 0], [-1, 1, 0]];
const RHOMBIC_VIEWS: Spec['views'] = { corner: { dir: look(18, 24), up: Y }, face: { dir: normalize([0, 1, 1]), up: Y }, edge: { dir: normalize([1, 0.72, 1.6]), up: Y } };
/** Rhombic dodecahedra, their six sharper tips on the axes at distance 1. */
export function rhombic(cuts: Spec['cuts'], color: readonly number[], colors: readonly string[], about: string, border: number, corner = 0.03): Draft {
  return {
    ...plain(STRAIGHT, cuts),
    meta: 'LanLan',
    about,
    bodies: [{ faces: RHOMBIC.map((n, i) => ({ s: plane(n, Math.SQRT1_2), color: color[i] })) }],
    colors,
    look: sticker(border, corner, 0.018),
    views: RHOMBIC_VIEWS,
    example: '[R, U]',
  };
}
export const rhombicThree = (cut = 0.253, border = 0.0344): Draft =>
  rhombic(THREE(cut), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], ['#1560c8', '#f0701e', '#f2f1ec', '#c21f2e', '#f3df1c', '#1c9a3a'],
    `A 3×3 as a rhombic dodecahedron. Its edges are the middles of the twelve faces, its centres the six sharp tips with four colours each, its corners the eight blunt ones. The shape never changes, but the tips must be turned the right way. Opposite faces share a colour, so two edges of a colour look alike and a solve can end with two pieces swapped. ${ANY}`, border);
export const rhombicFour = (cut = 0.302, border = 0.0315): Draft =>
  rhombic([[-cut, 0, cut], [-cut, 0, cut], [-cut, 0, cut]], [11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    ['#f2f1ec', '#d3303f', '#f58fb8', '#b9a2dc', '#7d55c4', '#7ecb2d', '#168a3c', '#7cc8f0', '#1672d6', '#f0862a', '#f1e02a', '#5d6066'],
    `A 4×4 as a rhombic dodecahedron with twelve colours: each face has a pair of edges in its middle, a corner at either blunt end, and two centre pieces at either sharp one. The shape never changes. Each centre piece belongs to two faces and so has its one right place. Four of the twelve colours are out of sight in the photos and are a guess. ${ANY}`, border, 0.026);

/** DianSheng: `top` is where the two flat caps lie on the diagonal, `far` how much the sides between the cube's own stand off. */
export function saucer(cut = 1 / 3, top = 1, far = 1, border = 0.048): Draft {
  // Round the ring, counter-clockwise from above: a side of the cube, a side between, and so on; the side below shares its colour.
  const ring = AXES.map((n, i): readonly [Vec3, Vec3] => [n, BETWEEN[(i + 2) % 3]]).flat();
  const around = (v: Vec3) => {
    const [a, b] = [normalize([1, -1, 0]), normalize([1, 1, -2])];
    return (Math.atan2(v[0] * b[0] + v[1] * b[1] + v[2] * b[2], v[0] * a[0] + v[1] * a[1]) + 2 * Math.PI) % (2 * Math.PI);
  };
  const upper = [...ring].sort((a, b) => around(b) - around(a));
  const first = upper.indexOf(Z);
  const d = (n: Vec3) => (AXES.includes(n) ? 1 : far);
  return {
    ...plain(STRAIGHT, THREE(cut)),
    meta: 'DianSheng',
    about: `A 3×3 as a flying saucer with 14 sides: two six-sided pyramids, base to base, with both tips cut off. It stands on a corner of the cube. A side and the one below it share a colour. Every turn changes the shape. ${ANY} The colours of the sides out of sight in the photos are a guess.`,
    bodies: [{
      faces: [
        { s: plane(UP, top), color: 0 },
        { s: plane(neg(UP), top), color: 1 },
        ...upper.flatMap((n, i): Face[] => {
          const color = 2 + ((i - first + 6) % 6);
          const below = neg(upper[(i + 3) % 6]);
          return [{ s: plane(n, d(n)), color }, { s: plane(below, d(upper[(i + 3) % 6])), color }];
        }),
      ],
    }],
    colors: ['#7d8083', '#f29ac4', '#d9202b', '#1d9b41', '#f2f1ec', '#f0862a', '#1c74d0', '#f0d51c'],
    look: { ...sticker(border, 0.03, 0.026), slivers: true },
    views: { corner: { dir: normalize([0.32, -0.06, 0.95]), up: UP }, face: { dir: Z, up: UP }, edge: { dir: normalize([-0.62, -0.62, 1.24]), up: UP } },
    example: '[R, U]',
  };
}

/** LanLan's DDR: six faces, each a part of a ball of radius r whose top lies `far` from the middle. Each leans `lean` degrees off the diagonal, away from one axis. */
export function pillow(cut = 0.2187, lean = 71.9, far = 0.55, r = 1.459, border = 0.0353, rim = 0.054, corner = 0.025): Draft {
  const [c, s] = [Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180)];
  const dirs = [Z, X, Y].map((n): Vec3 => sub(scale(UP, c), scale(normalize(sub(n, scale(UP, 1 / Math.sqrt(3)))), s)));
  return {
    ...plain(STRAIGHT, THREE(cut)),
    meta: 'LanLan · DDR',
    about: `A 3×3 in a rhombohedron with bulging sides, whose two sharp ends lie over opposite corners of the cube. Every turn changes the shape; only the two end pieces are corners that can sit twisted unseen by their shape. ${ANY}`,
    bodies: [{ faces: [...dirs, ...dirs.map(neg)].map((n, i) => ({ s: ball(scale(n, far - r), r), color: i })) }],
    colors: ['#f3dc1c', '#1672d6', '#c21f2e', '#f2f1ec', '#1c9a3a', '#f0701e'],
    look: { ...sticker(border, corner, 0.05), rim },
    views: { corner: { dir: normalize(add(scale(dirs[0], 1.25), scale(UP, 0.35))), up: UP }, face: { dir: dirs[0], up: UP }, edge: { dir: normalize(sub(dirs[0], dirs[1])), up: UP } },
    example: '[R, U]',
  };
}

/** The Penrose cube: three edges that never meet are rounded with a radius of r. */
export function penrose(cut = 1 / 3, r = 0.66, border = 0.05): Draft {
  return {
    ...plain(STRAIGHT, THREE(cut)),
    meta: 'ZCube',
    about: `A 3×3 with three of its twelve edges rounded, no two of which meet. Each of the three colours runs over a round edge from one side to the next, so many pieces look alike and wrong pairs turn up at the end of a solve. Every turn changes the shape. ${ANY} The third colour is out of sight in the photos and is a guess.`,
    bodies: [{ faces: [{ s: bend(Z, X, 1, r), color: 0 }, { s: bend(Y, neg(X), 1, r), color: 1 }, { s: bend(neg(Y), neg(Z), 1, r), color: 2 }] }],
    colors: ['#efeee6', '#b81f2a', '#1c62c4'],
    look: sticker(border, 0.06, 0.04),
    example: '[R, U]',
  };
}

/** A plain 3×3 with stickers of its own kind. Colours: right, left, up, down, front, back. */
export function three(maker: string, about: string, colors: readonly string[], own: Look, clear = false): Draft {
  return { ...plain(STRAIGHT, THREE(1 / 3)), meta: maker, about: `${about} ${ANY}`, bodies: [{ faces: boxBody([1, 1, 1], SIX), ...(clear ? { clear } : {}) }], colors, look: own, example: "[R, U]" };
}
export const stones = (border = 0.0389, cut = 0.141, top = 0.62, high = 0.045): Draft =>
  three('YongJun', 'A see-through 3×3 set with 54 cut stones. The shop shows it in a chequered pattern; here it starts solved.', ['#f07a1c', '#e85cc0', '#eef0f0', '#f0dc2a', '#3aa5e8', '#7ddc22'], { ...sticker(border, 0.03, 0.02), plastic: '#33352f', lift: 0.02, gem: { cut, top, high } }, true);
export const bowls = (border = 0.05, edge = 0.185, center = 0.183, rim = 0.0925, corner = 0.035): Draft =>
  three('Ghost Hand', 'A stickered speed cube, called Nirvana in Chinese. The stickers follow the rounded pieces: those of the edges are bowls. The shop shows it in a chequered pattern; here it starts solved.', ['#a4242b', '#f07c1c', '#1c62c4', '#1d9548', '#f3f3f1', '#f0d010'], { ...sticker(border, corner, 0.05), rim, bowl: { edge, center } });

export const SOLIDS = {
  'maru-octagonal-prism': () => prism(),
  'fanxin-3x3-octahedron': () => octahedron(),
  'lanlan-3x3-diamond': () => rhombicThree(),
  'yj-diamond-cube': () => stones(),
  'diansheng-ufo-cube': () => saucer(),
  'lanlan-rhombic-dodecahedron': () => rhombicFour(),
  'lanlan-ddr-pillowed-3x3-rhombohedron': () => pillow(),
  'z-penrose-3x3': () => penrose(),
  'ghost-hand-phoenix-3x3': () => bowls(),
} satisfies Partial<Record<GridModId, () => Draft>>;
