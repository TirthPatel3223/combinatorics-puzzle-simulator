/**
 * Two mirror cubes with a twist: one with a block growing out of it, and one whose maker also gave it six colours. The sizes
 * come from corners marked on photos and from the makers' numbers: docs/cubicle-3x3-oddities.md.
 */

import { SILVER, silver } from '../render/silver';
import type { GridModId } from './ids';
import { type Draft, SIDES, STRAIGHT, boxBody, cells, cube, gripsOf, neg, plain } from './kit';
import type { Triple } from './spec';
import { plane } from './surface';

const U = 1 / 3;
const THREE = cube(3, 2 * U);
const ANY = 'Any turn is always possible.';

/** The mechanism's centre in the cube, and how far the block stands out to the left, the top and the front. */
export const ILLUSION = { centre: [-0.211, 0.351, 0.07] as Triple, block: [1.211, 1.07, 1.351] as Triple };
export function illusion({ centre, block } = ILLUSION): Draft {
  return {
    axes: STRAIGHT,
    cuts: THREE,
    // The block: the two left, upper and front layers, where they meet.
    blocks: cells(THREE, (x, y, z) => (x < 2 && y > 0 && z > 0 ? 1 : 0)),
    grips: gripsOf(STRAIGHT, THREE),
    meta: 'Ziina',
    about: `A mirror cube with a block of eight pieces that seems to grow out of one corner. It is one 3×3 all the same, in one colour: solved by shape. ${ANY}`,
    bodies: [{ faces: boxBody([1, 1, 1], undefined, centre) }, { faces: boxBody([4, 4, 4]).map((f, i) => (i === 1 || i === 2 || i === 4 ? { ...f, s: plane(SIDES[i], block[i >> 1]) } : f)) }],
    colors: [SILVER],
    look: silver(0.045),
    middle: neg(centre),
    example: '[R, U]',
  };
}

/** The mechanism's centre in the Horror Mirror. */
export const HORROR: Triple = [4 / 57, 20 / 57, 12 / 57];
export function horror(centre: Triple = HORROR): Draft {
  return {
    ...plain(STRAIGHT, THREE),
    meta: "Calvin's Puzzle · 5.7 cm",
    about: `A mirror cube whose middle lies off the middle of the cube in all three directions, so that every piece has a size of its own. One colour: solved by shape. ${ANY} The one in the shop also has six colours that never agree with the shape.`,
    bodies: [{ faces: boxBody([1, 1, 1], undefined, centre) }],
    colors: [SILVER],
    look: silver(0.05),
    middle: neg(centre),
    example: '[R, U]',
  };
}

export const MIRRORS = {
  'ziina-mirror-illusion-3x3': () => illusion(),
  'calvins-horror-mirror-3x3x3-cube': () => horror(),
} satisfies Partial<Record<GridModId, () => Draft>>;
