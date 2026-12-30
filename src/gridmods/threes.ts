/**
 * 3×3s in other shapes: a plain 3×3 mechanism inside a cube it does not fit, a tetrahedron, a barrel, a cylinder and a
 * star. Where the numbers come from is told in docs/gridmods-3x3.md; tools/gridmods/three_marks.py measures them on the photos.
 */

import { type Vec3, add, normalize, scale } from '../puzzle/vec';
import { SILVER, silver } from '../render/silver';
import type { GridModId } from './ids';
import { COLOR, type Cuts, type Draft, FISHER, type Frame, SIX, STRAIGHT, TALL_VIEWS, TETRA, X, Y, Z, about, bare, boxBody, foil, look, neg, plain, settled, sticker, turned } from './kit';
import type { Face, Look, Triple } from './spec';
import { type Roof, cylinder, plane, roof, starOutline } from './surface';

/** Three layers each way. The middle one is equally thick in all directions: a side turn takes its pieces from one to another. */
const three = (u: number): Cuts => [[-u, u], [-u, u], [-u, u]];
const SHIFTS = 'Every layer can always turn; side turns change the shape.';

/** The mirror cube: each pair of cuts lies somewhere else in the cube. */
export function mirrorThree(cuts: readonly (readonly [number, number])[], border: number): Draft {
  // Seen from the middle of the middle block, whose own cuts are then even.
  const c = cuts.map(([lo, hi]) => (lo + hi) / 2) as unknown as Triple;
  const own = cuts.map(([lo, hi]) => [(lo - hi) / 2, (hi - lo) / 2]) as unknown as Cuts;
  return {
    ...plain(STRAIGHT, own),
    meta: 'Z-Cube',
    about: 'A 3×3 whose nine layers all differ in thickness. Every sticker is the same silver: it is solved by shape alone. Any turn is always possible.',
    bodies: [{ faces: boxBody([1, 1, 1], undefined, c) }],
    colors: [SILVER],
    look: silver(border),
    middle: neg(c),
    example: "[R, U] (R U R' U')3",
  };
}

/** A 3×3 in other directions inside a cube. Colours: right, left, up, down, front, back. */
export function insideCube(axes: Frame, cuts: Cuts, maker: string, about: string, colors: readonly string[], skin: Look): Draft {
  return { ...plain(axes, cuts), meta: maker, about, bodies: [{ faces: boxBody([1, 1, 1], colors.length > 1 ? SIX : undefined) }], colors, look: skin, example: '[R, U]' };
}

export const axisThree = (u: number, border: number): Draft =>
  insideCube(settled(about([-1, -1, 1], 60), three(u), 1, [0, 0, 0]).axes, three(u), 'Z-Cube', `A 3×3 turned 60° about one of the cube's long diagonals, all in one colour. ${SHIFTS} It is solved by shape.`, ['#c9ab62'], { ...foil(border, 0.03, 0.022) });
export const fisherThree = (u: number, border = 0.05): Draft =>
  insideCube(FISHER, three(u), 'YJ', `A 3×3 whose upright cuts run at 45° to the sides: its corners sit in the middle of the edges, its edges in the corners. ${SHIFTS}`, [COLOR.red, COLOR.orange, COLOR.white, COLOR.yellow, COLOR.green, '#1f5fc4'], sticker(border, 0.036, 0.026));
export const windmillThree = (u: number, lean: number, border: number): Draft =>
  insideCube(about(Y, lean), three(u), 'YJ', `A 3×3 whose upright cuts run askew to the sides, like the sails of a windmill. ${SHIFTS}`, [COLOR.red, COLOR.orange, COLOR.yellow, COLOR.white, '#1f5fc4', COLOR.green], sticker(border, 0.036, 0.026));

/** The tetrahedron with flat sides, a face's distance from the middle being 1. */
export function flatMorphix(u: number, border: number): Draft {
  const tip = neg(TETRA[0]);
  const front = normalize([-2, 1, 1]);
  return {
    ...plain(STRAIGHT, three(u)),
    meta: 'YJ',
    about: `A 3×3 in the shape of a tetrahedron, with flat sides instead of the usual domed ones. The four tips and the middles of the four sides are its corners. ${SHIFTS}`,
    bodies: [{ faces: TETRA.map((n, color): Face => ({ s: plane(n, 1), color })) }],
    colors: [COLOR.yellow, COLOR.green, '#1f4fc4', COLOR.red],
    look: sticker(border, 0.05, 0.03),
    views: {
      // Standing on the yellow side, an edge to the front.
      corner: { dir: add(scale(turned(tip, 14, front), 0.95), scale(tip, 0.31)), up: tip },
      face: { dir: TETRA[0], up: normalize([1, 1, -2]) },
      edge: { dir: X, up: normalize([0, 1, -1]) },
    },
    example: '(R U)3',
  };
}

const HOLES = 'Turns change the shape, and the large round corners leave a hole wherever four pieces meet.';

/** Eight sides, the four flat ones as wide as the middle layer. A slanted side has the colour of the flat one to its right. */
export function barrelThree(u: number, half: number, crossing: Triple, round = 0.02): Draft {
  const side = (n: Vec3, left: Vec3, color: number): Face[] => [
    { s: plane(n, 1), color },
    { s: plane(normalize(add(n, left)), (1 + u) / Math.SQRT2), color },
  ];
  return {
    ...plain(STRAIGHT, three(u)),
    meta: 'Z-Cube',
    about: `A stickerless 3×3 in the shape of an eight-sided barrel. Each colour lies on one flat side and the slanted one beside it, so a corner has two colours instead of three. ${HOLES}`,
    bodies: [{ faces: [{ s: plane(Y, half), color: 0 }, { s: plane(neg(Y), half), color: 1 }, ...side(Z, neg(X), 2), ...side(X, Z, 3), ...side(neg(Z), X, 4), ...side(neg(X), neg(Z), 5)] }],
    colors: [COLOR.yellow, COLOR.white, '#cc1f26', '#3fae49', '#f07c1f', '#2340a8'],
    look: { ...bare(round), cross: crossing },
    views: { ...TALL_VIEWS, corner: { dir: look(24, 26), up: Y }, edge: { dir: look(-45, 0), up: Y } },
    example: '[R, U]',
  };
}

/** A round cylinder of radius 1; its colours change along the cuts. */
export function cylinderThree(u: number, half: number, crossing: Triple, round = 0.02): Draft {
  const s = cylinder([0, 0, 0], Y, 1);
  // A side's middle column and the corner column to its right.
  const side = (n: Vec3, right: Vec3, color: number): Face => ({ s, color, to: n, only: [plane(neg(right), u), plane(neg(n), -u)] });
  return {
    ...plain(STRAIGHT, three(u)),
    meta: 'Z-Cube',
    about: `A stickerless 3×3 in the shape of a round cylinder. Each colour covers one narrow and one wide column, so a corner has two colours instead of three. ${HOLES}`,
    bodies: [{ faces: [{ s: plane(Y, half), color: 0 }, { s: plane(neg(Y), half), color: 1 }, side(Z, X, 2), side(X, neg(Z), 3), side(neg(Z), neg(X), 4), side(neg(X), Z, 5)] }],
    colors: ['#eeeeea', COLOR.yellow, '#f57d10', '#8cc21f', '#d3242c', '#4f9cc4'],
    look: { ...bare(round), cross: crossing },
    views: { ...TALL_VIEWS, corner: { dir: look(24, 26), up: Y } },
    example: '[R, U]',
  };
}

/** The five-pointed star. The mechanism is turned by 9°: then one cut runs into a tip and another into the next one. */
export function star(u: number, shape: Roof, tipRound: number, notchRound: number, round: number): Draft {
  return {
    ...plain(about(Z, 9), three(u)),
    meta: 'YJ',
    about: 'A 3×3 in the shape of a five-pointed star with sloping sides, all in one colour. Two cuts run into two of the tips. Any turn is always possible and changes the shape; it is solved by shape alone.',
    bodies: [{ faces: [{ s: starOutline(shape, tipRound, notchRound), color: 0 }, { s: roof(shape), color: 0 }] }],
    colors: ['#1c8ccf'],
    look: bare(round),
    views: { corner: { dir: look(28, 24), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(0, 45), up: Y } },
    example: '[R, U] F2',
  };
}

export const THREES = {
  'z-3x3-mirror-blocks': () => mirrorThree([[-0.274, 0.393], [0.012, 0.679], [-0.124, 0.54]], 0.05),
  'yj-fisher-cube': () => fisherThree(0.345),
  'z-axis-cube': () => axisThree(0.341, 0.062),
  'yj-windmill-cube': () => windmillThree(0.335, 30, 0.062),
  'yj-mastermorphix': () => flatMorphix(0.401, 0.085),
  'z-barrel-cube': () => barrelThree(0.341, 0.98, [0.17, 0.17, 0.06]),
  'z-3x3-cylinder': () => cylinderThree(0.285, 0.853, [0.16, 0.16, 0.06]),
  'yj-star-cube': () => star(0.303, { tip: 1.65, notch: 0.945, atTip: 0.4, atNotch: 0.555, slope: 0.347, inner: 0.7, cap: 0.82 }, 0.07, 0.2, 0.03),
} satisfies Partial<Record<GridModId, () => Draft>>;
