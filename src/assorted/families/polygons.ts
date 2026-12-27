/** Square-1s of other shapes: Kanyon's stickerless prisms and MF8's cube of four layers round a column. +y is the shown end, azimuths go from the front (+z) to the right. */

import { type Mat3, type Vec3, axisAngleMat3 } from '../../puzzle/vec';
import { BLUE, type Draft, type Family, GREEN, ORANGE, RED, STICKERS, WHITE, Y, YELLOW, aim, grip, groupOf, neg } from '../kit';
import type { Cut, Face, Grip, Look, Spec } from '../spec';
import { type P2, type Surf, allOf, cylinder, lathe, plane } from '../surface';

/** The upright plane through the axis that runs along this azimuth: its normal points 90° further on. */
const upright = (azimuth: number): Surf => plane(aim(azimuth + 90));
const flip = (azimuth: number): Mat3 => axisAngleMat3(aim(azimuth), Math.PI);
const HALF_TURN = axisAngleMat3(Y, Math.PI);

interface Prism {
  readonly sides: number;
  /** Half the height; the polygon's inradius is 1. */
  readonly height: number;
  /** The level cuts above the middle, from the top down. */
  readonly levels: readonly number[];
  /** What parts an outer layer, `side` 1 above the middle and -1 below. */
  readonly parts: readonly Surf[];
  /** Where the slit through the middle layer runs. */
  readonly slit: number;
  readonly unit: number;
  readonly hole: number;
  readonly tip: number;
  /** How far the shaft in the holes stands out of the middle layer. */
  readonly pin?: number;
  readonly colors: readonly string[];
  /** Half turns that lay the solid and all its cuts on themselves. */
  readonly group: readonly Mat3[];
}

/**
 * Measured with tools/polygons/fit.py (a camera and the proportions from corners marked in eight shop photos) and top.py (the
 * openings on top): three layers of equal height, 0.985 ± 0.02 in all, and 1.23 on the triangle.
 */
const H = 0.985;

const INK = '#2a2b2f';
/** After the photos, evened out for their different light. */
const SHADES = { red: '#cc1f29', orange: '#f7791f', yellow: '#f9e01f', green: '#159a45', blue: '#1b6fd2', sky: '#439fe2', violet: '#7362c4', lilac: '#a394e2', pink: '#ef8197', indigo: '#3b41ab' };
type Shade = keyof typeof SHADES;
/** Top, bottom, then the sides from the front to the right. */
const palette = (...sides: Shade[]) => [INK, WHITE, ...sides.map((s) => SHADES[s])];

const layerNames = (n: number): readonly (readonly [name: string, label: string])[] =>
  n === 1 ? [['U', 'top layer']] : [['U', 'top layer'], ['2U', 'second layer from the top']];
const mirrored = (name: string) => name.replace('U', 'D');

function layersOf(levels: readonly number[], unit: number, around: Grip['region'] = []): Grip[] {
  const top = layerNames(levels.length).map(([name, label], i): Grip => grip(name, label, 'Layers', Y, [[plane(Y, levels[i]), 1], ...(i ? [[plane(Y, levels[i - 1]), -1] as const] : []), ...around], unit, 2));
  const under = top.map((g, i): Grip => grip(mirrored(g.name), g.label.replace('top', 'bottom'), 'Layers', neg(Y), [[plane(Y, -levels[i]), -1], ...(i ? [[plane(Y, -levels[i - 1]), 1] as const] : []), ...around], unit, 2));
  return [...top, ...under.reverse()];
}
const sliceAt = (slit: number): Grip => grip('S', 'slice: half the puzzle', 'Slice', aim(slit + 90), [[upright(slit), 1]], 180, 1);

const PLASTIC: Look = { plastic: INK, border: 0, corner: 0, round: 0.022, ridge: 0.024, inner: 0.012, foot: 0.075, shaft: 0.36, skin: 'paint', through: true };

function prism({ sides, height, levels, parts, slit, unit, hole, tip, pin = 0.08, colors, group }: Prism): Omit<Draft, 'name' | 'kind' | 'meta' | 'about' | 'scramble' | 'example'> {
  const body: Face[] = [plane(Y, height), plane(neg(Y), height), ...Array.from({ length: sides }, (_, k) => plane(aim((360 * k) / sides), 1))].map((s, color) => ({ s, color }));
  const n = levels.length;
  // The cuts between the layers from the top down; the outer layers are parted, the middle one only slit.
  const all = [...levels, ...[...levels].reverse().map((y) => -y)];
  const within = (over: number): Cut['within'] => [...(over ? [[over - 1, -1] as const] : []), ...(over < 2 * n ? [[over, 1] as const] : [])];
  const cuts: Cut[] = [
    ...all.map((y) => ({ s: plane(Y, y) })),
    ...Array.from({ length: 2 * n + 1 }, (_, i) => i).flatMap((i): Cut[] => (i === n ? [{ s: upright(slit), within: within(i) }] : parts.map((s) => ({ s, within: within(i) })))),
  ];
  return {
    body,
    // The holes end on the middle layer.
    holes: [allOf([cylinder([0, 0, 0], Y, hole), -1], [plane(Y, levels[n - 1]), 1]), allOf([cylinder([0, 0, 0], Y, hole), -1], [plane(Y, -levels[n - 1]), -1])],
    colors,
    cuts,
    grips: [...layersOf(levels, unit), sliceAt(slit)],
    slice: 'S',
    group,
    look: { ...PLASTIC, tip, pin: { r: Math.min(0.12, hole - 0.02), y: levels[n - 1] + pin } },
    views: { corner: { dir: aim(sides % 2 ? 10 : 180 / sides - 8, 32), up: Y }, face: { dir: aim(0), up: Y }, edge: { dir: aim(180 / sides), up: Y } },
  };
}

/**
 * The puzzles with an odd number of sides. Corners and edges are equally wide, and the cuts bend into the edges once they are
 * farther from the slice's axis than the middle layer reaches (that is where the middle layer's halves sweep past). Every cut is
 * one surface turned round the axis a half would flip about, so halves slide past each other while the top and the bottom layer
 * both have an edge there, or both a corner (tests/assorted/polygons.test.ts measures it). With one of each the bends stand in the way: that is why they never change shape.
 */
function odd(sides: number, height: number, level: number, bend: readonly P2[], hole: number, tip: number, colors: readonly string[]): ReturnType<typeof prism> & Pick<Spec, 'slots' | 'bonds' | 'bandaged' | 'shifts'> {
  const theta = 90 / sides;
  const step = 360 / sides;
  const parts = Array.from({ length: sides }, (_, k) => lathe(aim(k * step - theta + 90), [[0, 0], ...bend]));
  const made = prism({ sides, height, levels: [level], parts, slit: -theta, unit: step / 2, hole, tip, colors, group: groupOf([flip(90 - theta)]) });
  return {
    ...made,
    // What is in a layer follows from the place a piece sits in: the bends lie on both sides of the slit.
    slots: true,
    bonds: {
      at: [0.75, -0.75].flatMap((y) => Array.from({ length: sides }, (_, k): Vec3 => { const [x, , z] = aim((k + 0.5) * step); return [x, y, z]; })),
      blocks: (g, n) => g.name === 'S' && n % sides === 0,
      by: 'the bent cuts: turn the top or the bottom by one more step',
    },
    bandaged: true,
    shifts: true,
  };
}

const RAINBOW6 = palette('red', 'orange', 'yellow', 'green', 'sky', 'violet');
const D2 = groupOf([HALF_TURN, flip(0)]);

const heights = (h: number) => [h / 3];

function triangle(): Draft {
  return {
    name: 'Kanyon Triangle-1',
    kind: 'Square-1 family',
    meta: 'Kanyon · 3D printed',
    about: 'A Square-1 as a triangular prism: three corners and three edges in the top and in the bottom layer, all 60° wide, and a middle layer in two halves. The cuts bend into the edges towards the outside, so the slice only turns while both layers show it the same kind of piece, and the puzzle never changes shape.',
    // On the front face the cuts lie this far from the slit's plane, by their distance from the slice's axis.
    ...odd(3, 1.23, 0.41, [[1.207, 0], [1.245, 0.031], [1.285, 0.061], [1.38, 0.093], [1.49, 0.126], [1.62, 0.17], [2.1, 0.33]], 0.19, 0.055, palette('red', 'green', 'sky')),
    scramble: 12,
    example: 'U2 D2 S U D S',
  };
}

function pentagon(): Draft {
  return {
    name: 'Kanyon Pentagon-1',
    kind: 'Square-1 family',
    meta: 'Kanyon · 3D printed',
    about: 'A Square-1 as a pentagonal prism: five corners and five edges in the top and in the bottom layer, all 36° wide, and a middle layer in two halves. The cuts bend into the edges towards the outside, so the slice only turns while both layers show it the same kind of piece, and the puzzle never changes shape.',
    ...odd(5, H, H / 3, [[1.08, 0], [1.112, 0.042], [1.14, 0.0565], [1.28, 0.084], [1.425, 0.1055], [1.75, 0.15]], 0.19, 0.045, palette('red', 'orange', 'yellow', 'green', 'blue')),
    scramble: 14,
    example: 'U2 D4 S U D S',
  };
}

function heptagon(): Draft {
  return {
    name: 'Kanyon Heptagon-1',
    kind: 'Square-1 family',
    meta: 'Kanyon · 3D printed',
    about: 'A Square-1 as a heptagonal prism: seven corners and seven edges in the top and in the bottom layer, all one fourteenth of a circle wide, and a middle layer in two halves. The cuts bend into the edges towards the outside, so the slice only turns while both layers show it the same kind of piece, and the puzzle never changes shape.',
    ...odd(7, H, H / 3, [[1.057, 0], [1.088, 0.034], [1.115, 0.041], [1.26, 0.057], [1.41, 0.072], [1.7, 0.1]], 0.28, 0.04, palette('red', 'orange', 'yellow', 'green', 'blue', 'lilac', 'pink')),
    scramble: 16,
    example: 'U2 D4 S U3 D S',
  };
}

const hexagon0 = (height: number, levels: readonly number[]) =>
  prism({ sides: 6, height, levels, parts: [0, 60, 120].map(upright), slit: 0, unit: 60, hole: 0.13, tip: 0.075, pin: height - levels[levels.length - 1] - 0.05, colors: RAINBOW6, group: D2 });

function hexagonZero(): Draft {
  return {
    name: 'Kanyon Hexagon-0',
    kind: 'Square-0 family',
    meta: 'Kanyon · 54 mm tall · 3D printed',
    about: 'A Square-0 as a hexagonal prism: six equal corners in the top and in the bottom layer, cut through the middles of the sides, and a middle layer in two halves. Every turn of a layer leaves the slice free, and the shape never changes.',
    ...hexagon0(H, heights(H)),
    scramble: 14,
    example: 'U D2 S U2 S',
  };
}

function hexagonTower(): Draft {
  return {
    name: 'Kanyon Hexagon-0 Tower',
    kind: 'Square-0 family',
    meta: 'Kanyon · 95 mm tall · 3D printed',
    about: 'The Hexagon-0 with two more layers: four layers of six corners that all turn by themselves, two on each side of a middle layer in two halves. Every turn of a layer leaves the slice free, and the shape never changes.',
    ...hexagon0(1.66, [0.996, 0.332]),
    scramble: 16,
    example: 'U 2U2 S D 2D S',
  };
}

/** Wide corners and narrow edges, cut by flat planes, that change the shape like those of a Square-1. */
const even = (sides: number, edge: number, hole: number, tip: number, colors: readonly string[]) => ({
  ...prism({ sides, height: H, levels: heights(H), parts: Array.from({ length: sides / 2 }, (_, k) => (360 * k) / sides).flatMap((a) => [upright(a - edge / 2), upright(a + edge / 2)]), slit: -edge / 2, unit: edge, hole, tip, colors, group: groupOf([HALF_TURN]) }),
  bandaged: true,
  shifts: true,
});

function hexagonOne(): Draft {
  return {
    name: 'Kanyon Hexagon-1',
    kind: 'Square-1 family',
    meta: 'Kanyon · 56.5 mm tall · 3D printed',
    about: 'A Square-1 as a hexagonal prism: six corners of 40° and six edges of 20° in the top and in the bottom layer, and a middle layer in two halves. A layer turns in steps of 20°, the slice where no corner lies across it, and the puzzle changes shape.',
    ...even(6, 20, 0.12, 0.05, RAINBOW6),
    scramble: 14,
    example: 'U3 S D3 S',
  };
}

function octagonOne(): Draft {
  return {
    name: 'Kanyon Octagon-1',
    kind: 'Square-1 family',
    meta: 'Kanyon · 3D printed',
    about: 'A Square-1 as an octagonal prism: eight corners of 30° and eight edges of 15° in the top and in the bottom layer, and a middle layer in two halves. A layer turns in steps of 15°, the slice where no corner lies across it, and the puzzle changes shape.',
    ...even(8, 15, 0.235, 0.03, palette('red', 'orange', 'yellow', 'green', 'blue', 'indigo', 'lilac', 'pink')),
    scramble: 16,
    example: 'U3 S D3 S',
  };
}

/** Measured with tools/polygons/fit.py and top.py in the shop photo of the black one. */
const COLUMN = 0.47;
/** The column stays behind when layers turn, so its split has no place of its own: this is the one of the photo made from solved by 2D3' S. */
const SPLIT = 15;

function superSquare(): Draft {
  const levels = [0.5, 0];
  const column = cylinder([0, 0, 0], Y, COLUMN);
  const lines = [15, 75, 105, 165];
  const around = [[column, 1]] as const;
  const above = grip('2U', 'second layer from the top', 'Layers', Y, [[plane(Y, 0), 1], [plane(Y, 0.5), -1], ...around], 30, 2);
  const below = grip('2D', 'second layer from the bottom', 'Layers', neg(Y), [[plane(Y, 0), -1], [plane(Y, -0.5), 1], ...around], 30, 2);
  return {
    name: 'MF8 Super Square-1',
    kind: 'Super Square-1',
    meta: 'MF8 · four layers',
    about: 'A Square-1 of four layers round a column. Each layer has four corners of 60° and four edges of 30° and turns by itself; the column inside is split along its length and stays behind. Where the cuts of all four layers lie along that split, half the puzzle turns over with its half of the column, and the shape changes.',
    body: [plane(Y, 1), plane(neg(Y), 1), ...[0, 90, 180, 270].map((a) => plane(aim(a), 1))].map((s, color) => ({ s, color })),
    // Yellow top, white bottom, then front, right, back, left.
    colors: [YELLOW, WHITE, GREEN, ORANGE, BLUE, RED],
    cuts: [
      { s: column },
      ...[levels[0], levels[1], -levels[0]].map((y) => ({ s: plane(Y, y), within: [[0, 1]] }) as Cut),
      ...lines.map((a) => ({ s: upright(a), within: [[0, 1]] }) as Cut),
      { s: upright(SPLIT), within: [[0, -1]] },
    ],
    grips: [
      grip('U', 'top layer', 'Layers', Y, [[plane(Y, 0.5), 1], ...around], 30, 2),
      above,
      below,
      grip('D', 'bottom layer', 'Layers', neg(Y), [[plane(Y, -0.5), -1], ...around], 30, 2),
      sliceAt(SPLIT),
    ],
    slice: 'S',
    group: groupOf([HALF_TURN]),
    look: { ...STICKERS, border: 0.055, corner: 0.05, round: 0.03, ridge: 0.03 },
    views: { corner: { dir: aim(38, 32), up: Y }, face: { dir: aim(0), up: Y }, edge: { dir: aim(45), up: Y } },
    bandaged: true,
    shifts: true,
    scramble: 16,
    example: 'U3 S 2D3 D3 S',
  };
}

export const POLYGONS: Family = {
  'mf8-super-square-1': superSquare,
  'kanyon-triangle-1': triangle,
  'kanyon-curvy-pentagon-1': pentagon,
  'kanyon-hexagon-0': hexagonZero,
  'kanyon-hexagon-0-tower': hexagonTower,
  'kanyon-hexagon-1': hexagonOne,
  'kanyon-heptagon-1': heptagon,
  'kanyon-octagon-1': octagonOne,
};
