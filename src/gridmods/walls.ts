/**
 * Calvin's wall cubes, and DianSheng's Blade and Shield: 3×3s inside. Half the cube is 1. Where the numbers come from is
 * told in docs/walls-and-blades.md; tools/gridmods/walls.py lists the photos.
 */

import { type Vec3, cross, normalize } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, D, type Draft, LEADS, SIX, STRAIGHT, askew, boxBody, cube, neg, plain } from './kit';
import type { Face, Look } from './spec';
import { plane } from './surface';

// ------------------------------------------------------------------------------------------------------- wall cubes

const TURN = { plain: 0, fisher: 45, windmill: -30 } as const;
type Cut = keyof typeof TURN;
const NAMES: Readonly<Record<Cut, string>> = { plain: 'a plain 3×3', fisher: 'a Fisher cube', windmill: 'a windmill cube' };
const WALL_LOOK: Look = { plastic: '#17181b', border: 0.06, corner: 0.05, round: 0.03 };
//                  right      left           up             down          front      back
const WALL = ['#b5202b', COLOR.orange, COLOR.white, COLOR.yellow, '#1fae3c', '#1f63c4'];

/** Top and bottom from one puzzle, the middle layer from another: their cuts only line up part-way through a turn. */
export function wall(outer: Cut, inner: Cut, u = 2 / 3, lean = TURN.windmill, round: Look = WALL_LOOK): Draft {
  const at = (c: Cut) => (c === 'windmill' ? lean : TURN[c]);
  const own = askew(STRAIGHT, cube(3, u), 1, [at(outer), at(inner), at(outer)]);
  return {
    ...own,
    meta: "Calvin's Puzzle",
    about: `A brick wall: the top and the bottom layer come from ${NAMES[outer]}, the middle one from ${NAMES[inner]}. What looks solved is a position half-way through a turn. ${LEADS} After that every layer always turns, and most turns change the shape.`,
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: WALL,
    look: round,
    example: `${own.lead.join(' ')} [R, U]`,
  };
}

// --------------------------------------------------------------------------------------------------- blade and shield

const TOP = normalize([1, 1, 1]);
/** A direction as seen with the long diagonal upright: `turn` degrees round from the first side, `high` degrees up. */
const round = (front: Vec3, turn: number, high: number): Vec3 => {
  const f = normalize(front);
  const r = cross(TOP, f);
  const [c, s, k, h] = [Math.cos(turn * D), Math.sin(turn * D), Math.cos(high * D), Math.sin(high * D)];
  return [0, 1, 2].map((i) => (f[i] * c + r[i] * s) * k + TOP[i] * h) as unknown as Vec3;
};
const SHAPE = 'Every layer always turns, and most turns change the shape. It solves like a 3×3 whose centres must point the right way too.';

/** Six corners of the cube are cut off and those cuts drawn out until nothing else is left; `side` is how far they lie from the middle. */
export function blade(side: number, u: number, look3: Look, colors: readonly string[]): Draft {
  const n: readonly Vec3[] = [[-1, 1, 1], [1, -1, 1], [1, 1, -1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  return {
    ...plain(STRAIGHT, cube(3, u)),
    meta: 'Andreas Nortmann · DianSheng',
    about: `A rhombus on every side and two sharp tips: a 3×3 whose long diagonal runs from tip to tip. Six of its corners are cut off, and those cuts drawn out until they meet. ${SHAPE}`,
    bodies: [{ faces: n.map((v, color): Face => ({ s: plane(v, side), color })) }],
    colors,
    look: look3,
    views: { corner: { dir: round([1, -1, 0], 25, 20), up: TOP }, face: { dir: normalize([-1, 1, 1]), up: TOP }, edge: { dir: round([2, -1, -1], 0, 0), up: TOP } },
    example: '[R, U]',
  };
}

/** The sides one after another, counter-clockwise from above. */
const PRISM: readonly Vec3[] = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];
export function shield(side: number, cap: number, u: number, look3: Look, colors: readonly string[]): Draft {
  return {
    ...plain(STRAIGHT, cube(3, u)),
    meta: 'DianSheng',
    about: `A flat six-sided prism round a 3×3 that stands on a corner. ${SHAPE}`,
    bodies: [{ faces: [...PRISM.map((n, i): Face => ({ s: plane(n, side), color: i })), { s: plane(TOP, cap), color: 6 }, { s: plane(neg(TOP), cap), color: 7 }] }],
    colors,
    look: look3,
    views: { corner: { dir: round(PRISM[0], 25, 24), up: TOP }, face: { dir: normalize(PRISM[0]), up: TOP }, edge: { dir: round(PRISM[0], 30, 0), up: TOP } },
    example: '[R, U]',
  };
}

const SHARP: Look = { plastic: '#17181b', border: 0.048, corner: 0.02, inner: 0.02, round: 0.02 };

export const WALLS = {
  'calvins-fisher-wall-cube-i': () => wall('fisher', 'plain'),
  'calvins-fisher-wall-cube-ii': () => wall('plain', 'fisher'),
  'calvins-fisher-wall-cube-iii': () => wall('fisher', 'windmill'),
  'calvins-windmill-wall-cube-i': () => wall('windmill', 'plain'),
  'calvins-windmill-wall-cube-ii': () => wall('plain', 'windmill'),
  'calvins-windmill-wall-cube-iii': () => wall('windmill', 'fisher'),
  'diansheng-blade-cube': () => blade(0.97, 2 / 3, { ...SHARP, border: 0.058 }, ['#ecd500', '#8b8d98', '#4fb568', COLOR.white, '#cd211c', '#2f7fd6']),
  'diansheng-shield-cube': () => shield(Math.SQRT2, 0.975, 2 / 3, { ...SHARP, border: 0.055 }, ['#2a7fd0', '#e9d31f', '#d8232a', '#6b2f91', '#16923c', '#ef7d1a', '#77797c', COLOR.white]),
} satisfies Partial<Record<GridModId, () => Draft>>;
