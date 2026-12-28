/**
 * The plain Squares: a Square-1 mechanism with other wedges. Lengths are in units of half the cube's width; docs/squares.md
 * tells where the numbers come from, and tools/shapemods/squares.py, lam.py and kanyon2.py measure them on the photos.
 */

import type { ShapeModId } from './ids';
import type { Face, Look, Spec } from './spec';
import { mixCircle, mixConstrained } from './mixing';
import { BOX_VIEWS, SQ1, SQ2, Y, box, circleCuts, circleGrips, layerGrips, look, sliceGrip, sliceGrips, spoke, squareCuts } from './squareParts';
import { pillow } from './surface';

export type Square = Omit<Spec, 'id'>;

const [YELLOW, WHITE, RED, ORANGE, GREEN, BLUE, BLACK] = ['#f6dc12', '#f3f4f6', '#cf2430', '#f57c1a', '#1fa04b', '#1f5fc4', '#1f2023'];
/** Right, left, up, down, front, back. */
const COLORS = [GREEN, BLUE, YELLOW, WHITE, RED, ORANGE];
/** What the four sides of a layer share: a cut at `a` degrees from each side's middle, for every a. */
export const each = (...angles: readonly number[]): number[] => angles.flatMap((a) => (a === 0 ? [0, 90] : [a, 90 - a, 90 + a, 180 - a]));

interface Make {
  readonly degrees: number;
  /** The cuts across the top layer, and across the bottom one if they differ. */
  readonly top: readonly number[];
  readonly bottom?: readonly number[];
  /** The slice's angle, or those of several by their names. */
  readonly slice: number | Readonly<Record<string, number>>;
  /** Half the height of the middle layer. */
  readonly h: number;
  /** Half the width, and half the height, where the depth is 2. */
  readonly size?: readonly [x: number, y: number];
  readonly colors?: readonly string[];
  /** Faces that are not of one colour each. */
  readonly body?: readonly Face[];
  readonly look: Look;
  readonly more: number | 'cut' | null;
}

/** Everything but the texts and the scramble. */
export function square({ degrees, top, bottom, slice, h, size: [x, y] = [1, 1], colors = COLORS, body, look: own, more }: Make): Pick<Square, 'body' | 'colors' | 'cuts' | 'grips' | 'look' | 'views' | 'square' | 'rows' | 'lead'> {
  return {
    body: body ?? box([x, x, y, y, 1, 1], [0, 1, 2, 3, 4, 5]),
    colors,
    cuts: squareCuts(h, top, typeof slice === 'number' ? slice : Object.values(slice), bottom),
    grips: [...layerGrips(h, degrees), ...(typeof slice === 'number' ? [sliceGrip(spoke(slice))] : sliceGrips(slice))],
    look: own,
    views: { ...BOX_VIEWS, corner: { dir: look(-38, 27), up: Y } },
    square: true,
    rows: { more },
    lead: [],
  };
}

/** The narrower a wedge, the more a round corner takes off the tip of its sticker: the real ones are nearly sharp there. */
export const TILED: Look = { plastic: '#17181b', border: 0.06, corner: 0.03, round: 0.032, inner: 0.04 };
/** Stickerless plastic: the grooves widen where a layer's cut meets the slice. */
const MOULDED: Look = { plastic: '#17181b', border: 0, corner: 0, round: 0.03, inner: 0.1, skin: 'paint' };

const zero: Square = {
  name: 'ShengShou Mr. M Square-0',
  kind: 'Square-0',
  meta: 'ShengShou (SengSo) · 56 × 56 × 58 mm',
  about: 'A Square-1 whose corners are joined to the edges beside them, which leaves four quarters in each outer layer. The cuts stand 15° off the middle of the faces, as on the Square-1. The layers turn by 90° and never block the slice, but a slice on the solved cube turns half of it out of line, so the shape changes at once.',
  ...square({ degrees: 90, top: [75, 165], slice: 75, h: 0.332, size: [1, 1.036], look: { ...MOULDED, inner: 0.15 }, more: null }),
  scramble: 14,
  example: '(1,0) / (0,1) /',
};

const two: Square = {
  name: "Calvin's Square-2",
  kind: 'Square-2',
  meta: "David Litwin, Calvin's Puzzle · 1995",
  about: 'A Square-1 with its corners cut in two: twelve wedges of 30° in each layer, so that no piece can ever stand in the way of the slice. It comes in black and in white plastic; the model is the black one.',
  ...square({ degrees: 30, top: SQ2, slice: 75, h: 0.27, look: TILED, more: 3 }),
  hole: 0.09,
  scramble: 14,
  example: '(1,0) / (3,-2) /',
};

const plus = (top: readonly number[], bottom: readonly number[], hole: number): Omit<Square, 'name' | 'meta' | 'about'> => ({
  kind: 'Square-3 Plus',
  ...square({ degrees: 30, top, bottom, slice: 75, h: 0.275, look: TILED, more: 'cut' }),
  hole,
  scramble: 16,
  example: '(1,0) / (3,-2) /',
});
const plusOne: Square = {
  ...plus(SQ1, SQ2, 0.06),
  name: "Calvin's Square-3 Plus V1",
  meta: "Calvin's Puzzle · W-SQ2, Y-SQ1",
  about: 'Half Square-1, half Square-2. The yellow side has the four corners and four edges of a Square-1, the white side the twelve equal wedges of a Square-2. Every slice trades pieces between the two sides, so whole corners end up among the small wedges and can block the slice there as well. Version 2 has the sides the other way round.',
};
const plusTwo: Square = {
  ...plus(SQ2, SQ1, 0.13),
  name: "Calvin's Square-3 Plus V2",
  meta: "Calvin's Puzzle · W-SQ1, Y-SQ2",
  about: 'Half Square-2, half Square-1. The yellow side has the twelve equal wedges of a Square-2, the white side the four corners and four edges of a Square-1. Every slice trades pieces between the two sides. Version 1 has the sides the other way round.',
};

const four: Square = {
  name: 'YLogic Square-4',
  kind: 'Square-4',
  meta: 'YLogic · black, tiled',
  about: 'Eighteen wedges of 20° in each layer. Eighteen is not a multiple of four, so the sides differ: red and orange have a wedge in the middle, green and blue have a cut there and a thin strip at each end. All wedges are equally wide, so the slice is always free.',
  ...square({ degrees: 20, top: [0, 20, 40, 60, 80, 100, 120, 140, 160], slice: 160, h: 0.35, look: { ...TILED, border: 0.045, corner: 0.012 }, more: 3 }),
  hole: 0.2,
  scramble: 16,
  example: '(1,0) / (4,-3) /',
};

/** Three strips in the middle of a side, two wide wedges beside them, and the corners: 9°, 18° and 27°. */
const FIVE = each(4.5, 13.5, 31.5);

const five: Square = {
  name: 'Ge Square-5 (3 Layers)',
  kind: 'Square-5',
  meta: "Ge, Calvin's Puzzle · 3D printed",
  about: 'Twenty-four pieces in each layer: twelve strips of 9°, eight wedges of 18° and four corners of 27°. A layer turns in steps of 9°, forty to the round, and the slice is only free where a cut lies along it on both sides. The arrows for the next cut find those places.',
  ...square({ degrees: 9, top: FIVE, slice: 76.5, h: 0.335, look: { ...TILED, border: 0.034, corner: 0.012, round: 0.045, inner: 0.02 }, more: 'cut' }),
  hole: 0.19,
  scramble: 18,
  example: '(1,0) / (9,-2) /',
};

const lam: Square = {
  ...five,
  name: 'Lam Curvy Square-5 (Ge Mod)',
  meta: "Lam and Ge, Calvin's Puzzle · gold · 3D printed",
  about: 'The Square-5 mechanism inside a golden pillow, with its middle off the middle of the body, so that no two pieces of a kind are alike. There is one colour, and it is solved by shape. The pillow is a rounded box fitted to the outline of the shop’s photo, which it follows to half a pixel.',
  body: [{ s: pillow([0.0754, -0.1374, -0.0443], [1, 0.9824, 1], 3.289, 3.664), color: 0 }],
  middle: [0.0754, -0.1374, -0.0443],
  colors: ['#e2ac12'],
  cuts: squareCuts(0.309, FIVE, 76.5),
  grips: [...layerGrips(0.309, 9), sliceGrip(spoke(76.5))],
  look: { plastic: '#e2ac12', border: 0, corner: 0, round: 0.016, inner: 0.02, skin: 'none', metal: true },
  views: { ...BOX_VIEWS, corner: { dir: look(-25, 16), up: Y } },
  hole: 0.13,
};

const equal: Square = {
  name: 'Kanyon Square-Equal',
  kind: 'Square-Equal',
  meta: 'Kanyon · 3D printed',
  about: 'Also called the Proportional Square-1: corners and edges both take 45° of a layer. It solves much like a Square-1, but the slice is never blocked, and any corner can take the place of an edge. Stickerless, with black where most cubes have yellow.',
  ...square({ degrees: 45, top: each(22.5), slice: 67.5, h: 0.353, size: [1, 1.058], colors: [GREEN, BLUE, BLACK, WHITE, RED, ORANGE], look: MOULDED, more: 2 }),
  scramble: 14,
  example: '(1,0) / (2,-1) /',
};

const twoThree: Square = {
  name: 'Kanyon 2×3 Square-1',
  kind: 'Cuboid Square-1',
  meta: 'Kanyon · 3D printed',
  about: 'A Square-1 crossed with a cuboid. Each layer has only six pieces: four corners of 72° and two edges of 36°, so ten steps make a whole turn. The outline is a rectangle, so only half a turn brings a layer back into shape. Stickerless, with black where most cubes have yellow.',
  ...square({ degrees: 36, top: [0, 72, 108], slice: 72, h: 0.355, size: [1.35, 1.06], colors: [BLUE, GREEN, BLACK, WHITE, ORANGE, RED], look: MOULDED, more: 'cut' }),
  scramble: 14,
  example: '(5,0) / (0,5) /',
};

/** The brighter plastic of Kanyon's later puzzles. */
const VIVID = ['#0e9f48', '#2391dc', YELLOW, WHITE, '#cb242b', '#e8650f'];

const constrained: Square = {
  name: 'Kanyon 2×2 Constrained Square-1',
  kind: 'Constrained Square-1',
  meta: 'Kanyon · 54 mm · 3D printed',
  about: 'A Square-1 above and a 2×2 below: four edges of 30° and four corners of 60° in the yellow layer, four corners of 90° in the white one, whose cuts lie in the middles of the sides. So the slice is blocked at first, until the white layer is half a step out of line. Later the wide corners stand in its way in both layers, and the few shapes that let it through form a maze: from one half of them to the other there is hardly a way. Two swapped edges are on the far side of it, 20 slices away.',
  ...square({ degrees: 15, top: SQ1, bottom: [0, 90], slice: 75, h: 0.35, size: [1, 1.02], colors: VIVID, look: { ...MOULDED, inner: 0.12 }, more: 'cut' }),
  unit: 2,
  hole: 0.075,
  scramble: 0,
  mix: mixConstrained,
  mixName: 'Algorithms, then a random shape',
  example: '(0,-0.5) / (3,-3) / (-3,3) / (0,0.5)',
};

const CIRCLE = 0.656;
const bandaged: Square = {
  name: 'Kanyon Bandaged Circle Square-1',
  kind: 'Circle Square-1',
  meta: 'Kanyon · 3D printed',
  about: 'A Square-1 with a circle cut into both outer layers. In each layer the corner between blue and red is one piece with its wedge of the circle, so neither circle can turn at first. Slice both of these corners into one layer, and the circle of the other layer is free. But the slice only works where a cut of the ring and a cut of the circle lie along it, so one small turn of a circle takes slices away. Stickerless, with a black side where most cubes have yellow.',
  ...square({ degrees: 30, top: SQ1, slice: 75, h: 0.345, size: [1, 1.024], colors: [VIVID[0], VIVID[1], BLACK, WHITE, VIVID[4], VIVID[5]], look: { ...MOULDED, inner: 0.07 }, more: 'cut' }),
  cuts: [...squareCuts(0.345, SQ1, 75), ...circleCuts(CIRCLE)],
  grips: [...layerGrips(0.345, 30), sliceGrip(spoke(75)), ...circleGrips(0.345, CIRCLE, 30)],
  circle: CIRCLE,
  hole: 0.14,
  scramble: 0,
  mix: mixCircle,
  mixName: 'Square-1 first, then the circles',
  example: '(6,0) / u3 / (6,0)',
};

export const SQUARES = {
  'shengshou-mr-m-square-0': () => zero,
  'calvins-square-2': () => two,
  'calvins-square-3-plus-v1': () => plusOne,
  'calvins-square-3-plus-v2': () => plusTwo,
  'ylogic-square-4': () => four,
  'square-5-cube-3-layers': () => five,
  'lam-curvy-square-5': () => lam,
  'kanyon-square-equal': () => equal,
  'kanyon-2x3-square-1': () => twoThree,
  'kanyon-2x2-constrained-square-1': () => constrained,
  'kanyon-bandaged-circle-square-1': () => bandaged,
} satisfies Partial<Record<ShapeModId, () => Square>>;
