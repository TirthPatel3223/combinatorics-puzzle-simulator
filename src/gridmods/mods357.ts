/**
 * Manqube's 3×5×7 puzzles in cube-shaped bodies: a 3×5×7 built on a bandaged 7×7×7, so its outer layers are thick
 * and pieces of the body reach past the cuts. Fitted to the maker's photos: docs/hknowstore-357-mods.md.
 */

import { add, scale } from '../puzzle/vec';
import { SILVER, silver } from '../render/silver';
import type { GridModId } from './ids';
import { COLOR, type Cuts, type Draft, EDGES, FISHER, type Frame, SIX, STRAIGHT, about, boxBody, cells, gripsOf, neg, sticker } from './kit';
import type { Face, Triple } from './spec';
import { scoop } from './surface';

const source = (page: string) => `Modelled on the maker's photos at <a href="https://manqube.com/puzzles/${page}/" target="_blank" rel="noopener">Manqube</a>.`;

/** Cuts of the 3×5×7 in thin layers of width t: five layers from left to right, three from bottom to top, seven from back to front. */
export function cuts357(t: number): Cuts {
  return [[-1.5, -0.5, 0.5, 1.5].map((c) => c * t), [-0.5, 0.5].map((c) => c * t), [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((c) => c * t)];
}

/** Every layer but the middle ones, as on the 3×5×7 in src/cuboids. A turn is legal when no piece lies across its cut. */
function grips357(cuts: Cuts, axes: Frame = STRAIGHT) {
  return gripsOf(axes, cuts).filter((g) => !['M', 'E', 'S'].includes(g.name));
}

const BANDAGED = 'Its thick outer pieces reach past the cuts once they are turned into another direction, and then they block those layers.';

// ------------------------------------------------------------------------------------------------- the Mirror

/** Fitted to five photos: a thin layer's width and the body's middle seen from the mechanism's, in halves of the body's side. */
export const MIRROR357 = { t: 0.197, middle: [-0.152, -0.095, -0.069] as Triple };

export function mirror(p: typeof MIRROR357 = MIRROR357): Draft {
  const cuts = cuts357(p.t);
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts),
    grips: grips357(cuts),
    meta: 'Manqube',
    about: `A 3×5×7 in one colour, every outer layer of another thickness, so that it is solved by shape. ${BANDAGED}`,
    source: source('3x5x7-mirror-cube'),
    bodies: [{ faces: boxBody([1, 1, 1], undefined, neg(p.middle)) }],
    colors: [SILVER],
    look: silver(0.034),
    middle: p.middle,
    example: "R U2 R' U2",
  };
}

// ------------------------------------------------------------------------------------------------- the Axis

/** A thin layer's width in halves of the body's side, fitted to three photos. */
export const AXIS357 = { t: 0.157 };

/** The mechanism turned 60° about a diagonal of the cube. Colours: right, left, up, down, front, back. */
export function axis(p: typeof AXIS357 = AXIS357): Draft {
  const cuts = cuts357(p.t);
  const axes = about([1, -1, -1], 60);
  return {
    axes,
    cuts,
    blocks: cells(cuts),
    grips: grips357(cuts, axes),
    meta: 'Manqube',
    about: `A 3×5×7 turned 60° about one of the long diagonals of a cube, so that every cut runs aslant across the sides. ${BANDAGED} Turns change the shape.`,
    source: source('3x5x7-axis-cube'),
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: [COLOR.blue, COLOR.green, COLOR.white, COLOR.yellow, COLOR.red, COLOR.orange],
    look: sticker(0.03, 0.028, 0.014),
    example: "R U2 R' U2",
  };
}

// ------------------------------------------------------------------------------------------------- the Fisher

/**
 * In thin layers: half the width between opposite sides, half the height, and the body's middle seen from the
 * mechanism's (along the 5-, 3- and 7-layer axes).
 */
export const FISHER357 = { side: 5.486, high: 4.047, middle: [0, 0, 0] as Triple };

/** The upright cuts at 45° to the sides. Colours: right, left, up, down, front, back. */
export function fisher(p: typeof FISHER357 = FISHER357): Draft {
  const cuts = cuts357(1 / p.side);
  const [x, y, z] = FISHER;
  const middle = scale(add(add(scale(x, p.middle[0]), scale(y, p.middle[1])), scale(z, p.middle[2])), 1 / p.side) as unknown as Triple;
  return {
    axes: FISHER,
    cuts,
    blocks: cells(cuts),
    grips: grips357(cuts, FISHER),
    meta: 'Manqube',
    about: `A 3×5×7 whose upright cuts run at 45° to the sides, as on the Fisher Cube. ${BANDAGED} Turns change the shape.`,
    source: source('3x5x7-fisher-cube'),
    bodies: [{ faces: boxBody([1, p.high / p.side, 1], SIX, neg(middle)) }],
    colors: [COLOR.blue, COLOR.green, COLOR.white, COLOR.yellow, COLOR.red, COLOR.orange],
    look: sticker(0.022, 0.025, 0.012),
    middle,
    example: "R U2 R' U2",
  };
}

// ------------------------------------------------------------------------------------------------- the Curvy Mirror

/**
 * Lengths in halves of the body's side. `middle`: the body's middle seen from the mechanism's. The flat part of a side
 * ends at four arcs of radius `r`, each touching an edge where it starts in a corner. Between two sides lies one twisted
 * strip per edge, hollowed out by `dent` (surface.ts, Scoop). The arcs were fitted to the maker's photos; `dent` was
 * measured on the maker's 4×4 Curvy Mirror, which has the same body (twisted.ts).
 */
export const CURVY = { t: 1 / 5.879, middle: [0.091, 0.163, 0.05] as Triple, r: 2.503, dent: 0.78 };

/**
 * Pieces beside a corner, by their place from the left, the bottom and the back, that hold the last bit of a strip's sticker.
 * The other eight that the photos show are left black, by no rule. (4, 2, 1) is in no photo and taken for one of these, the
 * smaller (4, 0, 5) and (4, 2, 2) for black.
 */
const STRIP_ENDS = new Set(['0,0,5', '0,2,1', '1,0,0', '1,0,6', '4,0,1', '4,2,1']);

export function curvy(p: typeof CURVY = CURVY): Draft {
  const cuts = cuts357(p.t);
  const strips = EDGES.map(({ a, u, k }) => ({ k, s: scoop(a, u, p.middle, p.r, p.dent) }));
  // A strip has a sticker of its own at each end, on the pieces in the outermost layers along its edge; in between it is bare.
  const bodies = Array.from({ length: 8 }, (_, bits) => ({ faces: [...boxBody([1, 1, 1], undefined, neg(p.middle)), ...strips.map(({ s, k }): Face => ({ s, color: (bits >> k) & 1 ? 0 : -1 }))] }));
  const outer = (i: number, k: number) => i === 0 || i === cuts[k].length;
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts, (...i) => (i.every(outer) || STRIP_ENDS.has(i.join()) ? i.reduce((b, x, k) => b + (outer(x, k) ? 1 << k : 0), 0) : 0)),
    grips: grips357(cuts),
    meta: 'Manqube',
    about: `A 3×5×7 as a mirror cube with curved sides: one colour, every side flat in the middle and twisted away towards the edges, so that the corners stand out. ${BANDAGED}`,
    source: source('3x5x7-twisty-mirror-cube'),
    bodies,
    colors: [SILVER],
    look: silver(0.03),
    middle: p.middle,
    example: "R U2 R' U2",
  };
}

export const MODS_357 = {
  'manqube-3x5x7-axis-cube': () => axis(),
  'manqube-3x5x7-fisher-cube': () => fisher(),
  'manqube-3x5x7-mirror-cube': () => mirror(),
  'manqube-3x5x7-curvy-mirror-cube': () => curvy(),
} satisfies Partial<Record<GridModId, () => Draft>>;
