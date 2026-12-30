/**
 * Manqube's 3×5×7 puzzles in cube-shaped bodies: a 3×5×7 built on a bandaged 7×7×7, so its outer layers are thick
 * and pieces of the body reach past the cuts. Fitted to the maker's photos: docs/hknowstore-357-mods.md.
 */

import { type Vec3, add, dot, scale } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, type Cuts, type Draft, FISHER, type Frame, SIX, STRAIGHT, about, boxBody, cells, foil, gripsOf, neg, sticker, X, Y, Z } from './kit';
import type { Face, Triple } from './spec';
import { type Surf, region, relief } from './surface';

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
    colors: [COLOR.silver],
    look: foil(0.034, 0.02, 0.012),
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
 * strip per edge, dented: with u and v its depths into the two sides, each divided by the depth of that side's arc there,
 * u + v - `bend` u v = 1. The arcs were fitted to the maker's photos; `bend` was measured on the maker's 4×4 Curvy
 * Mirror, which has the same body.
 */
export const CURVY = { t: 1 / 5.879, middle: [0.091, 0.163, 0.05] as Triple, r: 2.503, bend: 0.78 };

/** Right and down on a side as seen from outside. */
const SIDE_FRAMES: readonly (readonly [n: Vec3, right: Vec3, down: Vec3])[] = [
  [X, neg(Y), Z], [neg(X), Y, Z], [Y, X, Z], [neg(Y), neg(X), Z], [Z, neg(X), Y], [neg(Z), X, Y],
];

/** How far in from its edge an arc lies, at `s` along the edge: nothing at the corner where it starts (s = 1). */
export function arcDepth(r: number, s: number): number {
  const from = 1 - Math.max(-1, Math.min(1, s));
  return r - Math.sqrt(r * r - from * from);
}

/**
 * How far below a flat side the strip along one of its edges is, at `u` towards that edge and `s` along it. A strip
 * belongs to the side whose arc is the deeper one at that place (s < 0), where it lies nearly level; the other side stays
 * flat up to its own arc, which is the sharp edge between the two.
 */
function strip(p: typeof CURVY, u: number, s: number): number {
  const from = 1 - u;
  // No arc is deeper than one half of the side.
  if (s >= 0 || from >= 1) return 0;
  const into = arcDepth(p.r, s);
  if (from >= into) return 0;
  const part = Math.max(0, from / into);
  return (arcDepth(p.r, -s) * (1 - part)) / (1 - p.bend * part);
}
/** The deepest of the strips of a side's four edges over a point of it. */
const depth = (p: typeof CURVY, x: number, y: number): number => Math.max(strip(p, x, y), strip(p, y, -x), strip(p, -x, -y), strip(p, -y, x));
/** How far a point of a side is beyond the arcs: above 0 past one, below 0 inside all four. */
function beyondArcs(p: typeof CURVY, x: number, y: number): number {
  return Math.max(arcDepth(p.r, y) - 1 + x, arcDepth(p.r, -x) - 1 + y, arcDepth(p.r, -y) - 1 - x, arcDepth(p.r, x) - 1 - y);
}

/**
 * How far a point of a side is past where the sticker of a corner piece ends there: above 0 past it. Towards an edge
 * the sticker runs to the side's own arc where that is the sharp edge (s > 0), and to the next side where the strip is
 * its own.
 */
function pastSticker(p: typeof CURVY, x: number, y: number): number {
  const edge = (u: number, s: number) => u - 1 + (s > 0 ? arcDepth(p.r, s) : 0);
  return Math.max(edge(x, y), edge(y, -x), edge(-x, -y), edge(-y, x));
}

/**
 * The six sides: flat inside the arcs, and beyond them dented towards the next side. Only the corner pieces of a side
 * (`outer`: its thick layers on both axes) have stickers beyond the arcs.
 */
function curvyFaces(p: typeof CURVY): (outer: readonly boolean[]) => Face[] {
  const sides = SIDE_FRAMES.map(([n, right, down]) => {
    const k = n.findIndex((x) => x !== 0) as 0 | 1 | 2;
    const side = n[k] as 1 | -1;
    /** A point's coordinates on this side. */
    const at = (q: Vec3): [number, number] => {
      const v = add(q, scale(p.middle, -1));
      return [dot(v, right), dot(v, down)];
    };
    const spot = (u: number, v: number): Vec3 => {
      const q = [0, 0, 0];
      [q[(k + 1) % 3], q[(k + 2) % 3]] = [u, v];
      return q as unknown as Vec3;
    };
    // The dents begin at the arcs: there the side folds.
    const s: Surf = relief(k, side, 1 + side * p.middle[k], (u, v) => 1 + side * p.middle[k] - depth(p, ...at(spot(u, v))), (u, v) => beyondArcs(p, ...at(spot(u, v))));
    /** Above 0 beyond an arc. */
    const past = (q: Vec3) => beyondArcs(p, ...at(q));
    return { k, s, flat: region(past), beyond: region((q) => -past(q)), own: region((q) => pastSticker(p, ...at(q))) };
  });
  return (outer) =>
    sides.flatMap(({ k, s, flat, beyond, own }): Face[] =>
      outer[(k + 1) % 3] && outer[(k + 2) % 3]
        ? [{ s, color: 0, only: [own] }]
        : [
            { s, color: 0, only: [flat] },
            { s, color: -1, only: [beyond] },
          ],
    );
}

/** The eight kinds of block: which of its three layers are outermost ones. */
const KINDS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [(i & 4) > 0, (i & 2) > 0, (i & 1) > 0]);
const kindOf = (cuts: Cuts) => (x: number, y: number, z: number) => [x, y, z].reduce((sum, i, k) => sum * 2 + Number(i === 0 || i === cuts[k].length), 0);

export function curvy(p: typeof CURVY = CURVY): Draft {
  const cuts = cuts357(p.t);
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts, kindOf(cuts)),
    grips: grips357(cuts),
    meta: 'Manqube',
    about: `A 3×5×7 as a mirror cube with curved sides: one colour, every side flat in the middle and twisted away towards the edges, so that the corners stand out. ${BANDAGED}`,
    source: source('3x5x7-twisty-mirror-cube'),
    bodies: KINDS.map(curvyFaces(p)).map((faces) => ({ faces })),
    colors: ['#f4cd12'],
    // Painted on the body: laid on as plates of their own, stickers would cut under the folds.
    look: { ...sticker(0.027, 0.022, 0.012), skin: 'paint' },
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
