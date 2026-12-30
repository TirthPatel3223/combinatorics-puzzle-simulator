/**
 * Lee's large mods: a 5×5 or 6×6 mechanism turned inside a cube, the Axis, Dual Fisher and Fisher cubes. Every layer
 * always turns. The frames are those of the smaller mods of the app; the two depths of the cuts are fitted to photos
 * (docs/large-axis-fisher.md).
 */

import type { Vec3 } from '../puzzle/vec';
import type { GridModId } from './ids';
import { COLOR, type Cuts, D, type Draft, type Frame, SIX, TALL_VIEWS, about, boxBody, cells, gripsOf, settled, sticker } from './kit';

/** Where the cuts of an axis are: `a` and `b` are the inner and the outer distance from the middle. */
const depths = (n: 5 | 6, a: number, b: number): number[] => (n === 6 ? [-b, -a, 0, a, b] : [-b, -a, a, b]);
const same = (list: number[]): Cuts => [list, list, list];

/** Right, left, up, down, front, back, as the photos show them. */
const COLOURS = [COLOR.red, COLOR.orange, COLOR.blue, COLOR.green, COLOR.white, COLOR.yellow];

/** No layer stands askew: one zero for each layer. */
const still = (cuts: Cuts): number[] => [0, ...cuts[1].map(() => 0)];
/** A frame turned by 60° about one of the long diagonals: the Axis Cube. Which diagonal differs between the two, as their photos show. */
const axisFrame = (diagonal: Vec3, cuts: Cuts): Frame => settled(about(diagonal, 60), cuts, 1, still(cuts)).axes;
/** Turned by 45° twice, about two lines: the frame of the app's Dual Fisher 2×2, held a quarter turn further round, as the photos of the large ones show it. */
const R = Math.SQRT1_2;
const dualFrame = (cuts: Cuts): Frame => settled([[R, R, 0], [0.5, -0.5, R], [-0.5, 0.5, R]], cuts, 1, still(cuts)).axes;
/** Turned by 45° about the front axis: the Fisher Cube. */
const FISHER_Z = about([0, 0, 1], 45);

interface Look {
  readonly border: number;
  readonly corner: number;
  readonly round: number;
}

function mod(n: 5 | 6, a: number, b: number, frameOf: (cuts: Cuts) => Frame, { border, corner, round }: Look, text: string, extra: Partial<Draft> = {}): Draft {
  const cuts = same(depths(n, a, b));
  const axes = frameOf(cuts);
  return {
    axes,
    cuts,
    blocks: cells(cuts),
    grips: gripsOf(axes, cuts),
    meta: 'Lee',
    about: text,
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: COLOURS,
    // The narrow triangles that the slanted cuts leave have their stickers too, with a thinner border.
    look: { ...sticker(border, corner, round), slivers: true },
    views: { ...TALL_VIEWS, corner: { dir: [Math.sin(38 * D) * Math.cos(24 * D), Math.sin(24 * D), Math.cos(38 * D) * Math.cos(24 * D)], up: [0, 1, 0] } },
    example: '[R, U]',
    ...extra,
  };
}

const TURNS = 'Every layer always turns, and every turn changes the shape.';

/**
 * Cut depths in units of half the cube, fitted to two or three photos each (tools/gridmods/big_fit.py); on the 6×6s the
 * meshes lie better over the photos with both a little smaller. All came out with the inner layers of one thickness.
 * The borders are those with which the app's meshes lie best over the photos (big_layover.py).
 */
const AXIS5 = { a: 0.137, b: 0.405, look: { border: 0.036, corner: 0.018, round: 0.018 } };
const AXIS6 = { a: 0.208, b: 0.415, look: { border: 0.031, corner: 0.015, round: 0.015 } };
const DUAL5 = { a: 0.138, b: 0.411, look: { border: 0.036, corner: 0.018, round: 0.018 } };
const DUAL6 = { a: 0.208, b: 0.418, look: { border: 0.031, corner: 0.015, round: 0.015 } };
const FISHER6 = { a: 0.224, b: 0.453, look: { border: 0.028, corner: 0.014, round: 0.015 } };

export const BIG_MODS = {
  'lee-axis-cube-5x5': () =>
    mod(5, AXIS5.a, AXIS5.b, (cuts) => axisFrame([1, 1, 1], cuts), AXIS5.look, `A 5×5 turned by 60° about one of its long diagonals inside the cube. ${TURNS}`),
  'lee-axis-cube-6x6': () =>
    mod(6, AXIS6.a, AXIS6.b, (cuts) => axisFrame([-1, -1, 1], cuts), AXIS6.look, `A 6×6 turned by 60° about one of its long diagonals inside the cube. ${TURNS}`),
  'lee-dual-fisher-5x5': () =>
    mod(5, DUAL5.a, DUAL5.b, dualFrame, DUAL5.look, `A 5×5 turned like a Fisher cube twice, about two different lines: one set of cuts runs along a diagonal of the front, the other two lean. ${TURNS}`),
  'lee-dual-fisher-6x6': () =>
    mod(6, DUAL6.a, DUAL6.b, dualFrame, DUAL6.look, `A 6×6 turned like a Fisher cube twice, about two different lines: one set of cuts runs along a diagonal of the front, the other two lean. ${TURNS}`),
  'lee-6x6-fisher-cuboid': () =>
    mod(6, FISHER6.a, FISHER6.b, () => FISHER_Z, FISHER6.look, 'A 6×6 whose cuts run at 45° to four of the sides: a Fisher cube on a 6×6. Turns of those four sides change the shape; every layer always turns.'),
} satisfies Partial<Record<GridModId, () => Draft>>;

const SHOPS = {
  kostek: (name: string, page: string) => `Modelled on the photos at <a href="https://strefa-kostek.pl/${page}" target="_blank" rel="noopener">${name}</a>.`,
  cubein: (page: string) => `Modelled on the photos at <a href="https://cubein.cn/products/${page}" target="_blank" rel="noopener">CubeIn</a>.`,
};
/** Where the description sends the reader: these five are not from TheCubicle. */
export const BIG_SOURCES: Partial<Record<GridModId, string>> = {
  'lee-axis-cube-5x5': SHOPS.kostek('Strefa Kostek', 'lee-5x5-axis-cube-6732.html'),
  'lee-axis-cube-6x6': SHOPS.cubein('6x6-axis-jm'),
  'lee-dual-fisher-5x5': SHOPS.kostek('Strefa Kostek', 'lee-5x5-double-fisher-cube-7212.html'),
  'lee-dual-fisher-6x6': SHOPS.cubein('6x6-fisher-cube'),
  'lee-6x6-fisher-cuboid': SHOPS.cubein('jm-66fs'),
};
