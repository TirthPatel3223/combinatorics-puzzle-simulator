/**
 * Calvin's houses that are two puzzles in one: pieces of two bodies on one mechanism. Half the mechanism's cube is 1.
 * Where the numbers come from, and what is a guess, is told in docs/calvin-houses.md.
 */

import { type Vec3, normalize, scale } from '../puzzle/vec';
import type { GridModId } from './ids';
import { D, type Draft, STRAIGHT, TETRA, type Views, Y, Z, boxBody, cells, cube, gripsOf, look, neg, rotated, shared, sticker, turned } from './kit';
import type { Body, Face, Triple } from './spec';
import { plane, puffed } from './surface';

// ---------------------------------------------------------------------------------------------- Sydney Opera House

/**
 * The upper body is MoYu's Crazy Windmill: a 3×3 turned 30° about a corner-to-corner line, as fitted to a photo of the
 * Windmill itself and then to Calvin's. Its turn here is a rotation vector in degrees. V2 takes two layers of one
 * Windmill and V1 the third one, flipped over, hence the two diagonals.
 */
const WINDMILL = 30 / Math.sqrt(3);
export const OPERA = { turn: { 1: [WINDMILL, -WINDMILL, WINDMILL], 2: [WINDMILL, WINDMILL, -WINDMILL] } as Record<1 | 2, Triple>, half: 1, cut: 1 / 3 };

const M = { white: '#ecebe6', yellow: '#efe126', red: '#a3202c', orange: '#ff6540', blue: '#1b84d0', green: '#22bd50' };

/** A plain 3×3 below, one layer (V1) or two (V2) of a turned 3×3 on top. */
export function opera(version: 1 | 2, turn: Triple = OPERA.turn[version], half: number = OPERA.half, cut: number = OPERA.cut): Draft {
  const cuts = cube(3, 2 * cut);
  const up = rotated([turn[0] * D, turn[1] * D, turn[2] * D]);
  const [x, y, z] = up;
  const upper: Face[] = [x, neg(x), y, neg(y), z, neg(z)].map((n, i) => ({ s: plane(n, half), color: 6 + i }));
  // Right, left, up, down, front, back; the upper cube has the same scheme half a turn round.
  const under = version === 1 ? [M.red, M.orange, M.white, M.yellow, M.green, M.blue] : [M.red, M.orange, M.yellow, M.white, M.blue, M.green];
  const over = version === 1 ? [M.orange, M.red, M.white, M.yellow, M.blue, M.green] : [M.orange, M.red, M.yellow, M.white, M.green, M.blue];
  const roof = version === 1 ? 2 : 1;
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts, (_, j) => (j >= roof ? 1 : 0)),
    grips: gripsOf(STRAIGHT, cuts),
    meta: "Calvin's Puzzle",
    about: `${version === 1 ? 'The two lower layers come from a plain 3×3, the top layer' : 'The bottom layer comes from a plain 3×3, the two above it'} from a Crazy Windmill, a 3×3 whose cube is turned 30° against its cuts: its sides stand off like sails. The shape changes as soon as the layers mix. The colours of the sides out of sight follow the usual scheme.`,
    bodies: [{ faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]) }, { faces: upper }],
    colors: [...under, ...over],
    look: sticker(0.052, 0.07, 0.03),
    views: { corner: { dir: look(36, 26), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(45, 8), up: Y } },
    example: "[R, U]",
  };
}

// ---------------------------------------------------------------------------------------------------- Glassy Houses

/** The cut of the 4×4 and the black cube's half sizes: to its walls and floor, and to its two gables. */
export const GLASSY = { cut: 0.517, side: 0.975, gable: 1.075 };

/** A house whose ridge runs from front to back, standing on the edge of its mechanism: the roof slopes are the mechanism's right and up sides. */
const tipped = (v: Vec3): Vec3 => turned(Z, -45, v);
const HOUSE_VIEWS: Views = {
  corner: { dir: tipped(look(34, 22)), up: tipped(Y) },
  face: { dir: Z, up: tipped(Y) },
  edge: { dir: tipped(look(48, 6)), up: tipped(Y) },
};

/**
 * A see-through 4×4 under a roof, on walls from a black 4×4 Fisher cube. In V3 the see-through pieces are a block three
 * cells wide and three high, and the roof ends flush with the walls; in V4 they are only the outermost layer under each
 * slope, and the roof overhangs.
 */
export function glassy(version: 3 | 4, cut: number = GLASSY.cut, wall: number = GLASSY.side, floor: number = wall, gable: number = GLASSY.gable): Draft {
  const cuts = cube(4, cut);
  const see = (x: number, y: number) => (version === 3 ? x >= 1 && y >= 1 : x === 3 || y === 3);
  const side = (n: Vec3, d: number, color: number): Face => ({ s: plane(normalize(n), d), color });
  const black: Body = { faces: [side([1, -1, 0], wall, 6), side([-1, 1, 0], wall, 7), side([-1, -1, 0], floor, 8), side(Z, gable, 9), side(neg(Z), gable, 10)] };
  const clearly = version === 3
    ? ['#1d5fd0', '#2fae52', '#f2951c', '#d4303a', '#e8e420', '#eef1f2']
    : ['#f6a81c', '#d4303a', '#17a88c', '#3b50c0', '#eef1f2', '#f0dc20'];
  const walls = version === 3
    ? ['#7cc6ef', '#1e9c42', '#d8432a', '#eef016', '#ecebe6']
    : ['#3f9fe0', '#1e9c42', '#c4202b', '#ecebe6', '#f0d021'];
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts, (x, y) => (see(x, y) ? 0 : 1)),
    grips: gripsOf(STRAIGHT, cuts),
    meta: "Calvin's Puzzle",
    about: `${version === 3 ? 'A tall see-through roof, three cells wide on each slope, over walls of black pieces.' : 'A see-through roof one layer thick, which stands out over walls of black pieces.'} The black pieces come from a 4×4 Fisher cube, whose sides lie at 45° to the cuts, so turns of the roof change the shape. The colours at the back, on the left and underneath are guesses.`,
    bodies: [{ faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]), clear: true, plastic: '#dfe8ee' }, black],
    colors: [...clearly, ...walls],
    look: sticker(0.03, 0.045, 0.03),
    views: HOUSE_VIEWS,
    example: '[R, U]',
  };
}

// ---------------------------------------------------------------------------------------------------------- Noah Ark

/** The hull is the app's Megamorphix formula at this scale; the 4×4 is cut as usual. */
export const ARK = { scale: 0.904, cut: 0.5 };
const HULL = { h: 1.128, m: 1.8, ball: 4.48 };

/**
 * A see-through 3×3×3 cabin, which is a corner block of the 4×4, in a hull of Megamorphix pieces resting on an edge.
 * The cabin's cells begin at `left` and `back`; `mirror` -1 lays the hull's keel along the other diagonal.
 */
export function ark(size: number = ARK.scale, cut: number = ARK.cut, left = 0, back = 1, mirror: 1 | -1 = 1): Draft {
  const cuts = cube(4, cut);
  const dirs = TETRA.map((n): Vec3 => [mirror * n[0], n[1], n[2]]);
  const hull = shared(puffed(dirs.map((n) => scale(n, 1 / (HULL.h * size))), HULL.m, HULL.ball * size), dirs, [6, 7, 8, 9]);
  const cabin = (x: number, y: number, z: number) => y >= 1 && x >= left && x <= left + 2 && z >= back && z <= back + 2;
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts, (x, y, z) => (cabin(x, y, z) ? 0 : 1)),
    grips: gripsOf(STRAIGHT, cuts),
    meta: "Calvin's Puzzle",
    about: 'A see-through cabin of 27 pieces on a light blue hull from a Megamorphix, both on one 4×4. Every layer turns, and the cabin soon breaks up and the hull changes shape. Only one photo of the puzzle was found, so the far side of the hull and the colours out of sight are guesses.',
    //     the cabin: right, left, up, down, front (colourless), back; then the hull's four sides
    bodies: [{ faces: boxBody([1, 1, 1], [0, 1, 2, 3, 4, 5]), clear: true, plastic: '#e6edf1' }, { faces: hull, plastic: '#5fb4e6' }],
    colors: ['#27a85a', '#1374d8', '#d8202c', '#f28a1c', '#dfe6ea', '#efe320', '#c8202c', '#d9d414', '#1c8a3c', '#ecebe6'],
    look: sticker(0.045, 0.06, 0.035),
    views: { corner: { dir: look(-30, 16), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(-45, 4), up: Y } },
    example: '[R, U]',
  };
}

export const CALVIN_HOUSES = {
  'calvins-noah-ark-4x4': () => ark(),
  'calvins-sydney-opera-house-3x3-v1': () => opera(1),
  'calvins-sydney-opera-house-3x3-v2': () => opera(2),
  'calvins-4x4-inverted-glassy-house-cube-v3': () => glassy(3),
  'calvins-4x4-inverted-glassy-house-cube-v4': () => glassy(4),
} satisfies Partial<Record<GridModId, () => Draft>>;

const MUSEUM = 'Modelled on the photos at the <a href="https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=12281" target="_blank" rel="noopener">Twisty Puzzles museum</a>.';
/** Where the photos are not at TheCubicle. */
export const CALVIN_SOURCES: Partial<Record<GridModId, string>> = {
  'calvins-noah-ark-4x4': 'Modelled on the photo at <a href="https://www.puzzlemaster.ca/browse/cubepuzzle/otherrubiks/15853-4x4x4-noah-ark-cube-icy-speices-cabin-blue-ark-body" target="_blank" rel="noopener">Puzzle Master</a>.',
  'calvins-sydney-opera-house-3x3-v1': MUSEUM,
  'calvins-sydney-opera-house-3x3-v2': MUSEUM,
};
