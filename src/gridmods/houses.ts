/**
 * 3×3s as houses, as a six-sided prism and as double pyramids. Half the cube is 1 and a layer about 2/3. Where the
 * numbers come from is told in docs/house-and-hexagon-mods.md; tools/gridmods/houses.py lists the photos.
 */

import { type Vec3, cross, normalize } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, D, type Draft, STRAIGHT, X, Y, Z, about, boxBody, cells, cube, gripsOf, look, neg, plain } from './kit';
import type { Body, Face, Look } from './spec';
import { plane } from './surface';

const SHAPE = 'Every layer always turns, and most turns change the shape. It solves like a 3×3 whose centres must point the right way too.';
const soft = (border: number, inner: number, corner = 0.03, round = 0.03): Look => ({ plastic: '#17181b', border, corner, inner, round });

// ---------------------------------------------------------------------------------------------------------- FangCun

const SIDES = { yellow: '#dfd92f', red: '#a81020', green: '#4fb548', blue: '#2076b4', white: COLOR.white, orange: COLOR.orange };
const HOUSE_LOOK = soft(0.051, 0.134, 0.03, 0.018);

/** Two layers of a cube under a roof whose slopes lie `roof` from the middle. A chimney is a ridge piece in place of a roof piece. */
export function house(chimneys: 0 | 1 | 2, front: string, back: string, u = 2 / 3, roof = 0.983, round: Look = HOUSE_LOOK): Draft {
  const cuts = cube(3, u);
  const slope = (n: Vec3): Face => ({ s: plane(n, roof), color: 2 });
  // Walls, and a roof with its ridge from left to right or from front to back.
  // What is left of the long walls below the eaves is bare.
  const under = (long: readonly [number, number], ...slopes: Face[]): Body => ({ faces: [...slopes, ...boxBody([1, 9, 1], [0, 1, 2, 3, ...long]).filter((_, i) => i !== 2 && i !== 3)] });
  return {
    ...plain(STRAIGHT, cuts),
    blocks: cells(cuts, (x, y, z) => (y < 2 ? 0 : x === 1 && ((z === 2 && chimneys > 0) || (z === 0 && chimneys > 1)) ? 2 : 1)),
    meta: 'FangCun',
    about: `Two layers of a plain 3×3 under a gable roof${chimneys ? `, with ${chimneys === 1 ? 'a chimney' : 'two chimneys'}: ${chimneys === 1 ? 'a piece' : 'pieces'} shaped like the ends of the ridge, turned to face the long side${chimneys > 1 ? 's' : ''}` : ''}. ${SHAPE}`,
    bodies: [{ faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]) }, under([-1, -1], slope([0, 1, 1]), slope([0, 1, -1])), under([4, 5], slope([1, 1, 0]), slope([-1, 1, 0]))],
    colors: [SIDES.yellow, SIDES.white, SIDES.red, SIDES.orange, front, back],
    look: round,
    views: { corner: { dir: look(38, 24), up: Y }, face: { dir: X, up: Y }, edge: { dir: look(0, 45), up: Y } },
    example: "(R U R' U')3",
  };
}

// ---------------------------------------------------------------------------------------------------- Calvin's houses

/**
 * A cube stands on its edge as the roof of a house; its grid leans by `lean` degrees. The pieces under the roof come from
 * a cube with upright walls cut by the same grid, a Fisher or a windmill cube. `chimney` says which middles of the two
 * slopes (0 right, 1 left) come from that one too, and stand out.
 */
export function leaning(name: 'Inverted' | 'Monster', lean: number, u: number, roof: number, wall: number, chimney: readonly number[], round: Look, colors: readonly string[]): Draft {
  const axes = about(Z, lean);
  const cuts = cube(3, u);
  const slope = (x: number, y: number) => x === 2 || y === 2;
  const stands = (x: number, y: number, z: number) => z === 1 && ((x === 2 && y === 1 && chimney.includes(0)) || (y === 2 && x === 1 && chimney.includes(1)));
  const story =
    name === 'Inverted'
      ? 'A house upside down: here the roof is made of pieces of a plain 3×3 and the walls of a 3×3 Fisher cube. One centre of the Fisher cube stands out of the roof as a chimney.'
      : 'Pieces of a plain 3×3 on top of pieces of a windmill cube: something like a house. One centre of the windmill cube stands out of the steep slope as a chimney. The real one comes with a spare centre.';
  return {
    axes,
    cuts,
    blocks: cells(cuts, (x, y, z) => (slope(x, y) && !(x === 0 || y === 0) && !stands(x, y, z) ? 1 : 0)),
    grips: gripsOf(axes, cuts),
    meta: name === 'Inverted' ? "Nathan Wilson · Calvin's Puzzle" : "Calvin's Puzzle",
    about: `${story} ${SHAPE}`,
    bodies: [
      { faces: boxBody([wall, wall, 1], [0, 1, 2, 3, 4, 5]) },
      { faces: [{ s: plane(axes[0], roof), color: 6 }, { s: plane(axes[1], roof), color: 7 }, { s: plane(Z, 1), color: 4 }, { s: plane(neg(Z), 1), color: 5 }] },
    ],
    colors,
    look: round,
    views: { corner: { dir: look(name === 'Inverted' ? -38 : 38, 24), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(0, 45), up: Y } },
    example: '[R, U]',
  };
}

// ----------------------------------------------------------------------------------------------- around the long diagonal

const TOP = normalize([1, 1, 1]);
/** A direction as seen with the long diagonal upright: `turn` degrees round from the first side, `high` degrees up. */
const round6 = (front: Vec3, turn: number, high: number): Vec3 => {
  const f = normalize(front);
  const r = cross(TOP, f);
  const [c, s, k, h] = [Math.cos(turn * D), Math.sin(turn * D), Math.cos(high * D), Math.sin(high * D)];
  return [0, 1, 2].map((i) => (f[i] * c + r[i] * s) * k + TOP[i] * h) as unknown as Vec3;
};
/** The six sides, one after another counter-clockwise from above: each stands square to a line through two edges of the cube. */
const PRISM: readonly Vec3[] = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];

export function prism(side: number, cap: number, round: Look): Draft {
  return {
    ...plain(STRAIGHT, cube(3, 2 / 3)),
    meta: 'FanXin',
    about: `A 3×3 whose long diagonal stands upright in a six-sided prism. The middle of every side is an edge piece of the cube, and its centres are the pieces that reach round the corners of the prism. Tiles instead of stickers. ${SHAPE}`,
    bodies: [{ faces: [...PRISM.map((n, i): Face => ({ s: plane(n, side), color: i })), { s: plane(TOP, cap), color: 6 }, { s: plane(neg(TOP), cap), color: 7 }] }],
    colors: ['#e1352c', '#7b2f97', '#5fc21c', '#f58220', '#e86aa8', '#1478c0', '#e6e014', COLOR.white],
    look: round,
    views: { corner: { dir: round6(PRISM[0], 25, 22), up: TOP }, face: { dir: normalize(PRISM[0]), up: TOP }, edge: { dir: round6(PRISM[0], 30, 0), up: TOP } },
    example: '[R, U]',
  };
}

/** The part that a cube shares with the same cube turned half round about its long diagonal; that second one is `second` as big. */
export function dipyramid(second: number, round: Look, u = 0.689): Draft {
  const pairs: readonly (readonly [Vec3, Vec3])[] = [[X, [1, -2, -2]], [Y, [-2, 1, -2]], [Z, [-2, -2, 1]], [neg(X), [-1, 2, 2]], [neg(Y), [2, -1, 2]], [neg(Z), [2, 2, -1]]];
  return {
    ...plain(STRAIGHT, cube(3, u)),
    meta: 'Adam Zamora · DianSheng',
    about: `Two six-sided pyramids, base to base: the part that a cube shares with the same cube turned half round about its long diagonal. Every colour covers one side above and the one below it. Six corners of the cube inside are cut slantwise, two are the tips. ${SHAPE}`,
    bodies: [{ faces: pairs.flatMap(([a, b], color): Face[] => [{ s: plane(a, 1), color }, { s: plane(b, second), color }]) }],
    //        +x         +y         +z         -x         -y         -z
    colors: ['#f0d21e', '#cf1f2c', '#129a3c', '#77797c', '#f2611f', '#1a5fb4'],
    look: round,
    views: { corner: { dir: round6([2, -1, -1], 25, 18), up: TOP }, face: { dir: normalize([2, -1, -1]), up: TOP }, edge: { dir: round6([2, -1, -1], 30, 0), up: TOP } },
    example: '[R, U]',
  };
}

/**
 * Four corners of the cube stay sharp; round the other four every edge is cut slantwise, from a sharp corner to the
 * corners of the two centres beside it. What is left of a blunt corner is one flat triangle. `edge` and `blunt` are the
 * distances of those cuts from the middle.
 */
export function fourCorner(edge: number, blunt: number, round: Look, u = 0.651): Draft {
  const signs: readonly Vec3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  const cut = signs.flatMap((s): Face[] => [
    ...([[1, 2, 2], [2, 1, 2], [2, 2, 1]] as Vec3[]).map((n): Face => ({ s: plane([n[0] * s[0], n[1] * s[1], n[2] * s[2]], edge), color: 6 })),
    { s: plane(s, blunt), color: 6 },
  ]);
  return {
    ...plain(STRAIGHT, cube(3, u)),
    meta: 'DianSheng',
    about: `A cube with four sharp corners. The other four are cut away in grey, together with the edges round them, so that every coloured side is a long kite from one sharp corner to another. All four blunt corners look the same. ${SHAPE}`,
    bodies: [{ faces: [...boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]), ...cut] }],
    //        +x         -x           +y         -y         +z         -z
    colors: ['#f0d21e', COLOR.white, '#d8202c', '#f07c1f', '#1a9b3c', '#1f7fd0', '#77797c'],
    look: round,
    views: { corner: { dir: look(45, 32), up: Y }, face: { dir: Z, up: normalize([1, -1, 0]) }, edge: { dir: normalize([0, 1, 1]), up: X } },
    example: '[R, U]',
  };
}

export const HOUSES = {
  'fangcun-house-cube-i': () => house(0, SIDES.green, SIDES.blue),
  'fangcun-house-cube-ii': () => house(1, SIDES.blue, SIDES.green),
  'fangcun-house-cube-iii': () => house(2, SIDES.green, SIDES.blue),
  'calvins-inverted-house-cube': () => leaning('Inverted', 45, 0.68, 1, 1, [1], { plastic: '#17181b', border: 0.057, corner: 0.033, inner: 0.033, round: 0.021 }, ['#35b558', '#2f63b8', '#d3141c', COLOR.orange, COLOR.white, '#d6e01e', '#d3141c', '#d3141c']),
  'calvins-monster-house-cube': () => leaning('Monster', 31, 0.679, 1, 1, [0], soft(0.045, 0.13, 0.03, 0.018), ['#ff8a14', '#e23a2a', '#12d412', '#1c63c4', COLOR.white, '#efe11a', '#ff8a14', '#12d412']),
  'fanxin-hexagonal-prism': () => prism(0.94, 0.945, { ...soft(0.058, 0.075, 0.035, 0.018), lift: 0.014 }),
  'diansheng-3x3-hexagonal-dipyramid': () => dipyramid(1.03, { plastic: '#17181b', border: 0.0475, corner: 0.018, inner: 0.018, round: 0.018 }),
  'diansheng-3x3-4-corner-hexagonal-dipyramid': () => fourCorner(1.019, 0.984, { plastic: '#17181b', border: 0.049, corner: 0.02, inner: 0.02, round: 0.026 }),
} satisfies Partial<Record<GridModId, () => Draft>>;
