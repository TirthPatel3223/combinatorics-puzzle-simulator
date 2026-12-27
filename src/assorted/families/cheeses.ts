/**
 * Puzzles cut like a cheese: layers across an upright axis and three cuts along it, 60° apart. A layer turns in sixths, and half
 * the puzzle turns over about any of the three cuts. With them a 2x2x2 whose faces carry a wheel in quarters.
 */

import { type Vec3, axisAngleMat3 } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, BLUE, COLORS, CUBE, D, FACES, GREEN, HALVES, ORANGE, RED, WHITE, X, Y, YELLOW, Z, aim, grip, groupOf, neg } from '../kit';
import type { Cut, Face, Grip, InkCell, Side, Spec } from '../spec';
import { type Surf, allOf, ball, cylinder, plane } from '../surface';

/** A ball in the middle that the pieces ride on, and cuts that end at it. */
const riding = (radius: number, cuts: readonly Surf[]): Cut[] => [{ s: ball([0, 0, 0], radius) }, ...cuts.map((s): Cut => ({ s, within: [[0, 1]] }))];

const PURPLE = '#7b2fa8';
const GREY = '#8b8987';

/** Directions the three cuts face: one runs from left to right, a piece lies right in front. */
const CUTS = [0, 60, 120] as const;
const spoke = (a: number): Surf => plane(aim(a), 0);
const spokes: readonly Surf[] = CUTS.map(spoke);

/** The sixth of the puzzle in front, and the others going round to the right. */
const sector = (i: number): InkCell['sides'] => [[plane(aim(60 * i + 60), 0), 1], [plane(aim(60 * i - 60), 0), 1]];

const LAYERS = 'Layers';
const layer = (name: string, label: string, axis: Grip['axis'], region: Grip['region']): Grip => grip(name, label, LAYERS, axis, region, 60, 2);
const halves: readonly Grip[] = [
  grip('F', 'front half', 'Halves', aim(0), [[spokes[0], 1]], 180, 1),
  grip('R', 'right half, towards the front', 'Halves', aim(60), [[spokes[1], 1]], 180, 1),
  grip('B', 'right half, towards the back', 'Halves', aim(120), [[spokes[2], 1]], 180, 1),
];
const twoLayers: readonly Grip[] = [layer('U', 'top layer', Y, [[plane(Y, 0), 1]]), layer('D', 'bottom layer', neg(Y), [[plane(Y, 0), -1]]), ...halves];

const ROUND_GROUP = groupOf([axisAngleMat3(Y, 60 * D), axisAngleMat3(Z, 180 * D)]);
const BOX_GROUP = groupOf([axisAngleMat3(Y, 180 * D), axisAngleMat3(Z, 180 * D)]);

const FLAT_VIEWS: Spec['views'] = {
  corner: { dir: aim(18, 42), up: Y },
  face: { dir: Y, up: neg(Z) },
  edge: { dir: aim(30, 8), up: Y },
};

/** A drum of radius 1. */
const drum = (h: number): Face[] => [
  { s: plane(Y, h), color: 0 },
  { s: plane(neg(Y), h), color: 1 },
  { s: cylinder([0, 0, 0], Y, 1), color: 2 },
];

function lefun(): Draft {
  return {
    name: '2-Layered Cheese', kind: 'Cheese', meta: 'Lefun',
    about: 'A drum of two layers with six wedges each. Both layers turn in sixths, and half the drum turns over about any of the three cuts, which swaps wedges between the layers. The top is blue and every sixth of the side has its own colour.',
    body: drum(0.576), colors: [BLUE, '#4c7d2c', '#8bd130', RED, YELLOW, WHITE, PURPLE, ORANGE],
    // Going round to the right from the piece in front; the photograph shows purple, orange and yellow-green.
    ink: [7, 2, 3, 4, 5, 6].map((color, i): InkCell => ({ face: 2, color, sides: sector(i) })),
    cuts: riding(0.2, [plane(Y, 0), ...spokes]),
    grips: twoLayers, group: ROUND_GROUP, views: FLAT_VIEWS,
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.03, ridge: 0.045, inner: 0.02, skin: 'paint', through: 'all' },
    scramble: 30, example: "U R D2 F U' B",
  };
}

/** Where the layers of the three-layer cheese end. */
const THIRD = 0.2592;
function ayi(): Draft {
  const over = plane(Y, THIRD);
  const under = plane(neg(Y), THIRD);
  // Every sixth has one colour on its sides and its ends.
  const ink = [0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1, 2].map((face): InkCell => ({ face, color: i, sides: sector(i) })));
  return {
    name: '3-Layered Cheese', kind: 'Cheese', meta: 'Ayi’s Toy · 2010',
    about: 'A drum of three layers with six wedges each. The three layers turn in sixths, and half the drum turns over about any of the three cuts. Every sixth of the drum has one colour, on its ends as well as on its sides.',
    body: drum(0.76), colors: [ORANGE, YELLOW, BLUE, RED, PURPLE, GREEN], ink,
    cuts: riding(0.2, [over, under, ...spokes]),
    grips: [
      layer('U', 'top layer', Y, [[over, 1]]),
      layer('E', 'middle layer, turning like the bottom', neg(Y), [[over, -1], [under, -1]]),
      layer('D', 'bottom layer', neg(Y), [[under, 1]]),
      ...halves,
    ],
    group: ROUND_GROUP, views: FLAT_VIEWS,
    look: { plastic: BLACK, border: 0.045, corner: 0.05, round: 0.026, ridge: 0.05 },
    scramble: 36, example: "U R E2 F D' B",
  };
}

/** What is left open between four edges of this radius that meet in a line through the middle, outside a ball. */
function channel(a: number, r: number, from: number): Surf {
  const [n, along] = [aim(a), aim(a + 90)];
  const ways = [[n, neg(n)], [Y, neg(Y)]] as const;
  return allOf(
    ...ways.flat().map((v) => [plane(v, 0.9 * r), -1] as const),
    ...ways[0].flatMap((v) => ways[1].map((w) => [cylinder([r * (v[0] + w[0]), r * (v[1] + w[1]), r * (v[2] + w[2])], along, r), 1] as const)),
    [ball([0, 0, 0], from), 1],
  );
}

function honeycomb(): Draft {
  const h = 0.808;
  return {
    name: 'Square Honeycomb', kind: 'Cheese', meta: 'Kanyon · 2026',
    about: 'The mechanism of the two-layer cheese in a box with a square top. Two of the cuts reach the front and the back at 30°, the third halves the left and the right side, so the box loses its shape with the first turn of a layer. The edges between the pieces are rounded so far that holes open where they meet.',
    body: [
      { s: plane(Y, h), color: 0 },
      { s: plane(neg(Y), h), color: 1 },
      { s: plane(Z, 1), color: 2 },
      { s: plane(neg(Z), 1), color: 3 },
      { s: plane(X, 1), color: 4 },
      { s: plane(neg(X), 1), color: 5 },
    ],
    colors: [YELLOW, WHITE, RED, ORANGE, GREEN, BLUE],
    holes: CUTS.map((a) => channel(a, 0.19, 0.5)),
    // The ball shows through the holes between the pieces.
    cuts: riding(0.5, [plane(Y, 0), ...spokes]),
    grips: twoLayers, group: BOX_GROUP,
    views: { corner: { dir: aim(-28, 36), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(45), up: Y } },
    look: { plastic: '#d9d2c2', border: 0, corner: 0, round: 0.024, ridge: 0.022, inner: 0.08, skin: 'paint', through: 'pieces' },
    shifts: true, scramble: 30, example: "U R D2 F U' B",
  };
}

/** Half the thickness of the star, how far in its notches lie, and the radius of the disc in its middle. */
const STAR = { h: 0.345, notch: Math.sqrt(3) - 1, disc: 0.354 };
function star(): Draft {
  const { h, notch } = STAR;
  const disc = cylinder([0, 0, 0], Y, STAR.disc);
  const ring = (side: Side): Grip['region'] => [[plane(Y, 0), side], [disc, 1]];
  // From a tip straight to the notch beside it.
  const lean = Math.atan2(1 - notch * Math.cos(30 * D), notch * Math.sin(30 * D)) / D;
  const reach = Math.cos(lean * D);
  /** The colour of a notch: the two edges that face each other across it have the same. */
  const inNotch = (azimuth: number) => 2 + ((((Math.round((azimuth - 30) / 60) % 6) + 6) % 6));
  const tips = [0, 60, 120].flatMap((t, k): Face[] => {
    const part = k + 1;
    const sides = [t, t + 180].flatMap((a) => [1, -1].map((s): Face => ({ s: plane(aim(a + s * lean), reach), color: inNotch(a + s * 30), part })));
    // Across the star from notch to notch: inside it, but for the notches themselves.
    const across = [90, -90].map((s): Face => ({ s: plane(aim(t + s), notch / 2), color: 0, part, bare: true }));
    return [...sides, ...across, { s: plane(Y, h), color: 0, part }, { s: plane(neg(Y), h), color: 1, part }];
  });
  return {
    name: 'Super Square Star', kind: 'Cheese', meta: 'DianSheng · 2 layers',
    about: 'A star of two layers with six points each round a disc that is split in two. A ring of six points turns by itself in sixths and leaves the disc behind; half the star turns over along the split of the disc. The two edges that face each other across a notch share a colour.',
    body: tips, colors: [GREEN, BLUE, GREY, ORANGE, YELLOW, PURPLE, RED, WHITE],
    cuts: [{ s: disc }, { s: plane(Y, 0), within: [[0, 1]] }, ...spokes.map((s): Cut => ({ s, within: [[0, 1]] })), { s: spokes[0], within: [[0, -1]] }],
    grips: [
      layer('U', 'top ring', Y, ring(1)),
      layer('D', 'bottom ring', neg(Y), ring(-1)),
      grip('/', 'half beside the split', 'Halves', Z, [[spokes[0], 1]], 180, 1),
    ],
    group: BOX_GROUP,
    views: { corner: { dir: aim(20, 55), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: aim(30, 10), up: Y } },
    look: { plastic: BLACK, border: 0.045, corner: 0.02, round: 0.024, ridge: 0.045 },
    scramble: 30, example: "U / D2 / U' D /",
  };
}

function wheel2(): Draft {
  const [radius, height] = [0.83, 0.325];
  // The wheels sit a little way down in the faces.
  const wheel = (n: Vec3) => allOf([plane(n, 0.94), 1], [cylinder([0, 0, 0], n, radius), -1]);
  // Six stubs that begin beyond the middle, each in its own colour.
  const stubs = FACES.flatMap(({ n }, i): Face[] => [
    { s: plane(n, 1 + height), color: i, part: i + 1 },
    { s: plane(neg(n), 0.4), color: i, part: i + 1, bare: true },
    { s: cylinder([0, 0, 0], n, radius), color: i, part: i + 1, bare: true },
  ]);
  return {
    ...CUBE, name: 'Galaxy 2×2 Magic Wheel', kind: 'Time wheel', meta: 'DianSheng · 4EQ, magnetic',
    about: 'A 2×2×2 with a round wheel standing on every face. Each wheel is cut into four quarters and turns by itself; a half of the cube takes its own wheel along, and half of each of the four wheels beside it.',
    body: [...CUBE.body, ...stubs], colors: COLORS,
    cuts: riding(0.3, [...[X, Y, Z].map((n) => plane(n, 0)), ...FACES.map(({ n }) => wheel(n))]),
    grips: [...HALVES, ...FACES.map(({ name, label, n }) => grip(`w${name}`, `${label} wheel`, 'Wheels', n, [[wheel(n), -1]], 90, 3))],
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.028, ridge: 0.045, inner: 0.03, skin: 'paint', through: 'all' },
    scramble: 40, example: "R wU R' wF2 U",
  };
}

export const CHEESES: Family = {
  'kanyon-square-honeycomb': honeycomb,
  'diansheng-2-layer-super-square-star': star,
  'lefun-2-layered-cheese-puzzle': lefun,
  'ayi-3-layered-cheese-puzzle': ayi,
  'diansheng-galaxy-2x2-magic-wheel': wheel2,
};
