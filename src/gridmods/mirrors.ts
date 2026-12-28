/**
 * Two mirror cubes with a twist: one in gold with a silver block growing out of it, and one in six colours that is solved by shape or by
 * colour. The sizes come from corners marked on photos and from the makers' numbers: docs/cubicle-3x3-oddities.md.
 */

import { type Vec3, dot, scale } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, type Draft, SIDES, STRAIGHT, X, Y, Z, boxBody, cells, cube, foil, gripsOf, neg, plain, sticker } from './kit';
import type { Face, Triple } from './spec';
import { plane } from './surface';

const U = 1 / 3;
const THREE = cube(3, 2 * U);
const ANY = 'Any turn is always possible.';

/** The mechanism's centre in the golden cube, and how far the silver block stands out to the left, the top and the front. */
export const ILLUSION = { centre: [-0.211, 0.351, 0.07] as Triple, silver: [1.211, 1.07, 1.351] as Triple };
export function illusion({ centre, silver } = ILLUSION): Draft {
  return {
    axes: STRAIGHT,
    cuts: THREE,
    // The silver block: the two left, upper and front layers, where they meet.
    blocks: cells(THREE, (x, y, z) => (x < 2 && y > 0 && z > 0 ? 1 : 0)),
    grips: gripsOf(STRAIGHT, THREE),
    meta: 'Ziina',
    about: `A golden mirror cube with a silver block of eight pieces that seems to grow out of one corner. It is one 3×3 all the same: solved by shape, with the two foils as a help. ${ANY}`,
    bodies: [{ faces: boxBody([1, 1, 1], undefined, centre) }, { faces: boxBody([4, 4, 4], [1, 1, 1, 1, 1, 1]).map((f, i) => (i === 1 || i === 2 || i === 4 ? { ...f, s: plane(SIDES[i], silver[i >> 1]) } : f)) }],
    colors: ['#d9a53c', COLOR.silver],
    look: foil(0.045, 0.03, 0.03),
    middle: neg(centre),
    example: '[R, U]',
  };
}

/** The Horror Mirror's stickers, rows from the top as seen from outside (on U the back is up, on D the front), and the mechanism's centre. */
const STICKERS: ReadonlyArray<readonly [n: Vec3, right: Vec3, up: Vec3, rows: string]> = [
  [X, neg(Z), Y, 'WRWGOOOBG'], [neg(X), Z, Y, 'YGGYRRWOY'], [Y, X, neg(Z), 'RWBWYYYGO'], [neg(Y), X, Z, 'BOYYWWOGR'], [Z, X, Y, 'OYGBGORBB'], [neg(Z), neg(X), Y, 'RRGWBBWRB'],
];
const LETTERS = 'WYROGB';
export const HORROR: Triple = [4 / 57, 20 / 57, 12 / 57];
export function horror(centre: Triple = HORROR): Draft {
  const slab = (v: Vec3, k: number) => (k ? [plane(scale(v, -k), -U)] : [plane(v, U), plane(neg(v), U)]);
  return {
    ...plain(STRAIGHT, THREE),
    meta: "Calvin's Puzzle · 5.7 cm",
    about: `A mirror cube that also has six colours, and the two never agree: in the shape of a cube, as here, the colours are a mess, and with every colour on one side the shape is a horror. Both ways it is solved. ${ANY}`,
    bodies: [{
      faces: STICKERS.map((side) => ({ side, s: plane(side[0], 1 - dot(side[0], centre)) })).flatMap(({ side: [, right, up, rows], s }) => [...rows].map((c, i): Face => ({
        s, color: LETTERS.indexOf(c), only: [...slab(right, (i % 3) - 1), ...slab(up, 1 - Math.floor(i / 3))],
      }))),
    }],
    colors: ['#f3f3f0', '#f6e21c', '#d3222a', '#f57a1c', '#1fa648', '#1c5fc4'],
    look: sticker(0.05, 0.04, 0.03),
    middle: neg(centre),
    example: '[R, U]',
  };
}

export const MIRRORS = {
  'ziina-mirror-illusion-3x3': () => illusion(),
  'calvins-horror-mirror-3x3x3-cube': () => horror(),
} satisfies Partial<Record<GridModId, () => Draft>>;
