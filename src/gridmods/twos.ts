/**
 * The 2×2s: three flat cuts through one point, inside a cube or a heart. Where the numbers come from is told in
 * docs/gridmods.md; tools/gridmods/two.py, two_family.py and heart.py measure them on the photos.
 */

import { type Vec3, cross, normalize } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, D, type Draft, type Frame, SIX, STRAIGHT, Y, Z, about, askew, bare, boxBody, cube, foil, neg, plain, settled, sticker } from './kit';
import type { Look, Triple } from './spec';
import { outline, plane } from './surface';

const TWO = cube(2, 1);
const UNIT: Triple = [1, 1, 1];
const TURNS = 'After that every layer always turns.';

/**
 * A cube with one cut right through it, square to `main`. The two halves stand turned about that line by lo (behind the
 * cut) and hi degrees; at 0 their own cuts run along `main` and `along`. c is the mechanism's centre in the cube.
 */
function halves(main: Vec3, along: Vec3, lo: number, hi: number, c: Triple): Pick<Draft, 'axes' | 'cuts' | 'main' | 'blocks' | 'grips' | 'lead' | 'bodies' | 'middle'> {
  const n = normalize(main);
  const a = normalize(along);
  const s = settled([a, n, neg(cross(n, a))] as Frame, TWO, 1, [lo, hi]);
  return { ...askew(s.axes, s.cuts, s.main, s.turns), bodies: [{ faces: boxBody(UNIT, undefined, c) }], middle: neg(c) };
}

/** LimCube made one mechanism and turned its halves in three ways: the flat cut leans by 65°, the centre lies off the middle. */
const LIMCUBE = { lean: 64.6, off: [-0.147, 0.149, 0] as Triple };
export function limcube(lo: number, hi: number, look: Look, about: string, { lean, off } = LIMCUBE): Draft {
  const s = Math.sin(lean * D) / Math.SQRT2;
  const own = halves([s, s, Math.cos(lean * D)], [1, -1, 0], lo, hi, off);
  return { ...own, meta: 'LimCube', about, colors: [COLOR.foil], look, example: `${own.lead?.join(' ') ?? ''} [R, U]`.trim() };
}

/** Lee's ghosts: the halves of a tilted 2×2 turned by the same angle to either side. */
export function leeGhost(kind: 'Fisher' | 'Windmill', lo: number, hi: number, c: Triple = [0, 0, 0], tilt = 16.7, border = 0.09, second = tilt): Draft {
  const [s, k] = [Math.sin(tilt * D), Math.cos(tilt * D)];
  const [p, q] = [Math.sin(second * D), Math.cos(second * D)];
  const own = kind === 'Fisher' ? halves([1, -1, 0], [1, 1, 0], lo, hi, c) : halves([s, -p * k, -q * k], [0, q, -p], lo, hi, c);
  const of = kind === 'Fisher' ? 'A 2×2 Fisher cube cut in half along a diagonal of the front, its two halves turned against each other' : 'A windmill 2×2 leaned over a second time, its two halves turned against each other';
  return {
    ...own,
    meta: "Lee · Calvin's Puzzle",
    about: `${of}. In the solved shape only that one cut can turn; the small letter lines the halves up. ${TURNS} One colour: solved by shape. The angles are fitted to the shop's photo.`,
    colors: [COLOR.foil],
    look: foil(border, 0.035, 0.03),
    example: `${own.lead!.join(' ')} [R, U]`,
  };
}

/** The mirror cube, whose centre lies off the middle in all three directions. */
export function mirrorTwo(c: Triple, border = 0.055): Draft {
  return {
    ...plain(STRAIGHT, TWO),
    meta: 'QiYi',
    about: 'A 2×2 with its centre shifted towards one corner, so that the layers differ in thickness. All stickers are the same foil: it is solved by shape alone. Any turn is always possible.',
    bodies: [{ faces: boxBody(UNIT, undefined, c) }],
    colors: [COLOR.foil],
    look: foil(border, 0.035, 0.05),
    middle: neg(c),
    example: '[R, U]',
  };
}

const BLUE = '#2a8fd6';
const ORANGE = '#ee7b2a';

/** A 2×2 in other directions inside a six-coloured cube. Colours: right, left, up, down, front, back. */
function coloured(axes: Frame, about: string, colors: readonly string[], border: number): Draft {
  return { ...plain(axes, TWO), meta: "Lee · Calvin's Puzzle", about, bodies: [{ faces: boxBody(UNIT, SIX) }], colors, look: sticker(border, 0.036, 0.03), example: '[R, U]' };
}

/** Half the heart's outline: how far it is from the crossing of the cuts, from the dent (0°) round to the tip (180°). */
const HEART: readonly (readonly [number, number])[] = [
  [0, 0.52], [6, 0.616], [14, 0.758], [24, 0.912], [36, 1.032], [50, 1.101], [65, 1.095], [80, 0.973], [95, 0.832], [110, 0.74], [125, 0.69], [140, 0.68], [152, 0.698], [162, 0.736], [170, 0.798], [176, 0.877], [180, 0.942],
];
/** Counter-clockwise from the front: the front half is seen, the back half only as far as no cut of it comes out at the visible rim. */
export function heart(back = -15, front = 15, thick = 0.53): Draft {
  const own = askew(STRAIGHT, TWO, 2, [back, front]);
  return {
    ...own,
    meta: "Calvin's Puzzle",
    about: `A 2×2 inside a heart, painted all over. Its front half is cut askew and its back half askew the other way, so that only the cut between them turns until the small letter has lined them up. ${TURNS} One colour: solved by shape. The outline and the front are traced from the shop's photo; how the back is cut is a guess.`,
    bodies: [{ faces: [{ s: outline(HEART), color: 0 }, { s: plane(Z, thick), color: 0 }, { s: plane(neg(Z), thick), color: 0 }] }],
    colors: ['#e8380d'],
    look: { ...bare(0.014), plastic: '#e8380d' },
    middle: [0, -0.02, 0],
    example: `${own.lead.join(' ')} [R, U]`,
  };
}

/** Lee's windmill: the cuts lean clockwise on the front. */
export const windmillTwo = (lean = 19.6): Draft => coloured(about(Z, -lean), 'A 2×2 whose cuts lean like the sails of a windmill on the front. The other turns change the shape.', [ORANGE, COLOR.red, '#7ed321', BLUE, '#e9eef8', COLOR.yellow], 0.085);

export const TWOS = {
  'qiyi-2x2-mirror-cube': () => mirrorTwo([0.17, 0.17, 0.17]),
  'fangshi-limcube-2x2-ghost-cube-v1': () =>
    limcube(-22.5, 22.5, foil(0.05, 0.03, 0.024), `A 2×2 tilted inside a cube and off its middle, the two halves turned by 22.5° to either side. In the solved shape only the cut between them turns; the small letter lines it up. ${TURNS} It comes black, with foils to stick on: here the silver ones.`),
  'fangshi-limcube-2x2-ghost-cube-v2': () =>
    limcube(0, 0, foil(0.05, 0.03, 0.024), 'The same tilted 2×2 as in the first Ghost Cube, but with both halves in line, so every layer always turns. All eight pieces differ in shape. It comes black, with foils to stick on: here the silver ones.'),
  'limcube-2x2-ghost-cube': () =>
    limcube(0, 22.5, { ...foil(0.055, 0.03, 0.026), plastic: '#1d3fc0' }, `The tilted 2×2 of LimCube's older Ghost Cubes with one half turned by 22.5°. In the solved shape only the cut between the halves turns; the small letter lines it up. ${TURNS} One colour: solved by shape.`),
  'lee-ghost-fisher-2x2': () => leeGhost('Fisher', 24.8, -24.8),
  'lee-ghost-windmill-2x2': () => leeGhost('Windmill', 21.3, -17),
  'calvins-ghost-heart-2x2': () => heart(),
  'lee-2x2-axis-cube-1': () => {
    const { axes } = settled(about([-1, -1, 1], 60), TWO, 1, [0, 0]);
    return coloured(axes, 'A 2×2 turned by 60° about one of its long diagonals inside the cube. Two corners of the cube stay corners; every turn changes the shape.', ['#4c9b30', '#1d18b8', '#ff6b24', '#b32020', '#ece85c', '#ecebe6'], 0.072);
  },
  'lee-2x2-fisher-cube-1': () => coloured(about(Y, -45), 'A 2×2 whose upright cuts run through the edges of the cube. A turn of a side changes the shape.', ['#5db4e6', COLOR.green, '#f2e41c', '#eeece6', '#e0562f', COLOR.red], 0.064),
  'lee-dual-fisher-2x2': () => {
    const r = Math.SQRT1_2;
    const { axes } = settled([[r, -r, 0], [0.5, 0.5, r], [-0.5, -0.5, r]], TWO, 1, [0, 0]);
    return coloured(axes, 'A 2×2 turned like a Fisher cube twice, about two different lines: one cut runs along a diagonal of the front, the other two lean. Every turn changes the shape.', ['#7fe07a', BLUE, '#f7a57e', COLOR.red, COLOR.yellow, COLOR.white], 0.066);
  },
  'lee-2x2-windmill-cube': () => windmillTwo(),
} satisfies Partial<Record<GridModId, () => Draft>>;
