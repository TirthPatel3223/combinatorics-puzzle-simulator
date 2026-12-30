/**
 * Later relatives of the Square-1: more wedges, several slices, five layers, circles, and mechanisms turned inside a cube or an egg.
 * docs/big-squares.md tells where the numbers come from; tools/shapemods/bigsq.py, ghost5.py, machine.py and egg.py measure them.
 */

import { type Mat3, type Vec3, axisAngleMat3, length, mat3Mul, mat3Vec, normalize } from '../puzzle/vec';
import type { ShapeModId } from './ids';
import type { Cut, Face, Grip, Side } from './spec';
import { BOX_VIEWS, D, SQ1, X, Y, Z, box, circleGrips, fiveLayerGrips, innerCuts, layerGrips, look, looseCircle, neg, oddSlice, sliceGrip } from './squareParts';
import { type Square, TILED, each, square } from './squares';
import { cylinder, egg, plane } from './surface';

const [YELLOW, WHITE] = ['#f5d92c', '#f3f4f6'];
/** Right, left, up, down, front, back: Ge's cubes with white on top. */
const GE = ['#1a5fc0', '#12805a', WHITE, YELLOW, '#d8342e', '#ee7a1c'];

const eight: Square = {
  name: 'Ge Square-8 (3 Layers)',
  kind: 'Square-8',
  meta: 'Ge (Gecube) · 72 mm · 3D printed',
  about: 'Thirty-six pieces in each outer layer: sixteen strips of 6°, sixteen wedges of 12° and four corners of 18°. A layer turns in steps of 6°, sixty to the round. The middle layer is in four parts, so there are two slices that cross at a right angle, and each is free where a cut lies along it in both outer layers. This is the second version; the first had a middle layer in two parts and only one slice.',
  ...square({ degrees: 6, top: each(0, 12, 18, 30, 36), slice: { '/': 12, '\\': 102 }, h: 0.334, colors: GE, look: { ...TILED, border: 0.026, corner: 0.012, round: 0.04, inner: 0.012 }, more: 'cut' }),
  hole: 0.28,
  scramble: 20,
  example: '(1,0) / (12,-2) \\',
};

/** Three strips in the middle of a side, two wide wedges beside them, and the corners: 9°, 18° and 27°. */
const [H1, H2] = [0.203, 0.6];
const fiveLayers = square({ degrees: 9, top: each(4.5, 13.5, 31.5), slice: 103.5, h: H1, colors: GE, look: { ...TILED, border: 0.03, corner: 0.014, round: 0.036, inner: 0.014 }, more: 'cut' });
const five: Square = {
  name: 'Ge Square-5 (5 Layers)',
  kind: 'Square-5',
  meta: "Ge (Gecube), Calvin's Puzzle · 72 mm · 3D printed",
  about: 'The Square-5 with every outer layer cut in two. Its four layers of 24 wedges (9°, 18° and 27°) all turn by themselves, and the slice needs a cut along it in every one of them. The slice trades the outermost layers with each other and the inner ones with each other, so a piece never changes its depth. A later version has a middle layer in four parts.',
  ...fiveLayers,
  cuts: [...fiveLayers.cuts, ...innerCuts(H2)],
  grips: [...fiveLayerGrips(H1, H2, 9), ...fiveLayers.grips.slice(2)],
  hole: 0.18,
  scramble: 16,
  example: "(1,0) u2 d' /",
};

const plus: Square = {
  name: 'Ge Square-5 Plus',
  kind: 'Square-5',
  meta: 'Ge (Gecube) · 72 mm · 3D printed',
  about: 'Sixteen wedges in each outer layer, four corners and four edges of 30° and eight strips of 15°, and a middle layer in six equal parts. So there are three slices, 60° apart. In the solved cube the one down the middle of the red side is blocked; every step of 15° opens one slice and shuts another. A name like / | \\ shows how the slice lies seen from above.',
  ...square({ degrees: 15, top: each(15, 30), slice: { '/': 30, '|': 90, '\\': 150 }, h: 0.331, colors: GE, look: { ...TILED, border: 0.034, corner: 0.02, round: 0.036, inner: 0.02 }, more: 3 }),
  hole: 0.17,
  scramble: 18,
  example: '(1,1) | (3,-2) /',
};

/**
 * One half of a Square mechanism: its level cuts, its spokes above and below, and those through its part of the middle layer. The
 * frame's x axis is square to the slice, which has to be the first cut; `at` is where the half's own cuts start in the list.
 */
function half(M: Mat3, side: Side, at: number, h: number, above: readonly number[], below: readonly number[], through: readonly number[] = []): Cut[] {
  const p = (n: Vec3, d = 0) => plane(mat3Vec(M, n), d);
  const fan = (g: number) => p([Math.cos(g * D), 0, -Math.sin(g * D)]);
  return [
    { s: p(Y, h), within: [[0, side]] },
    { s: p(Y, -h), within: [[0, side]] },
    ...above.map((g): Cut => ({ s: fan(g), within: [[0, side], [at, 1]] })),
    ...below.map((g): Cut => ({ s: fan(g), within: [[0, side], [at + 1, -1]] })),
    ...through.map((g): Cut => ({ s: fan(g), within: [[0, side], [at, -1], [at + 1, 1]] })),
  ];
}
const rotvec = (v: Vec3): Mat3 => axisAngleMat3(normalize(v), length(v));

function ghost(): Square {
  const R = rotvec([0.2087, 1.885, 0.9158]);
  const h = 0.34;
  const twist = 79.3;
  const L = mat3Mul(R, axisAngleMat3(X, twist * D));
  const [above, below, through] = [[15, 45, 60, 90, 105, 135, 150], [30, 45, 75, 90, 120, 135, 165], [60, 120]];
  const s = plane(mat3Vec(R, X));
  const slice = (name: string, g: number): Grip => ({ ...sliceGrip(plane(mat3Vec(R, [Math.cos(g * D), 0, -Math.sin(g * D)]))), name, label: `slice ${name}` });
  const right = half(R, 1, 1, h, above, below, through);
  const bore = 0.13;
  const [up, up2] = [mat3Vec(R, Y), mat3Vec(L, Y)];
  const at = 1 + right.length;
  return {
    name: 'Ge Ghost Square-5 Plus',
    kind: 'Square-5',
    meta: 'Ge (Gecube) · 72 mm · 3D printed',
    about: 'The Square-5 Plus tilted inside a cube, with one half of it turned by 79.3° round the axis of a slice. So in the solved cube no layer meets its other half: line them up first (s′), and the top and bottom layers are free. The two other slices open once those turn. All foil is silver, and the puzzle is solved by shape. It is also made in white with black foil.',
    body: box([1, 1, 1, 1, 1, 1]),
    colors: ['#c3c6cb'],
    cuts: [{ s }, ...right, ...half(L, -1, at, h, above, below, through)],
    grips: [...layerGrips(h, 15, up), slice('/', 0), slice('|', 60), slice('\\', 120), oddSlice(s, twist)],
    bare: 10,
    bores: [
      { s: cylinder([0, 0, 0], up, bore), within: [[0, 1], [1, 1]] },
      { s: cylinder([0, 0, 0], up, bore), within: [[0, 1], [2, -1]] },
      { s: cylinder([0, 0, 0], up2, bore), within: [[0, -1], [at, 1]] },
      { s: cylinder([0, 0, 0], up2, bore), within: [[0, -1], [at + 1, -1]] },
    ],
    look: { plastic: '#17181b', border: 0.034, corner: 0.03, round: 0.028, inner: 0.02, metal: true },
    views: { ...BOX_VIEWS, corner: { dir: look(-42, 27), up: Y } },
    square: true,
    rows: { more: 3 },
    lead: ["s'"],
    scramble: 16,
    example: "s' (1,0) / (3,3) |",
  };
}

function timeMachine(): Square {
  const h = 0.17;
  const circle = 0.805;
  const band = cylinder([0, 0, 0], Y, 0.625);
  const rim = cylinder([0, 0, 0], Y, circle);
  /** The band of the disc has the colour of the side it faces. */
  const [px, pz] = [plane([1, 0, 1]), plane([-1, 0, 1])];
  const face = (f: Face): Face =>
    f.color !== 2 && f.color !== 3 ? f : {
      ...f,
      parts: [
        { color: f.color, on: [[band, -1]] },
        { color: f.color, on: [[rim, 1]] },
        { color: 4, on: [[px, 1], [pz, 1]] },
        { color: 0, on: [[px, 1], [pz, -1]] },
        { color: 5, on: [[px, -1], [pz, -1]] },
        { color: 1, on: [[px, -1], [pz, 1]] },
      ],
    };
  const plain = square({ degrees: 30, top: SQ1, slice: 75, h, colors: ['#78bd2c', '#6c8ce0', WHITE, YELLOW, '#e27a2e', '#8c2b30'], body: box([1, 1, 1, 1, 1, 1], [0, 1, 2, 3, 4, 5]).map(face), look: { ...TILED, border: 0.055, corner: 0.03, round: 0.03 }, more: 'cut' });
  return {
    name: 'Ji SQ1 Time Machine',
    kind: 'Circle Square-1',
    meta: 'Ji · 89 mm · 3D printed',
    about: 'A Square-1 with a sunken disc in both outer layers. Each disc has eight wedges of its own and turns freely inside the ring of corners and edges. The coloured band round it shows which wedge belongs to which side. The slice only works where the cuts of ring and disc lie along it in both layers, and then it trades wedges as well as corners and edges. The middle layer is thin and the outer ones are thick.',
    ...plain,
    cuts: [...plain.cuts, ...looseCircle(circle)],
    grips: [...plain.grips, ...circleGrips(h, circle, 30)],
    views: { ...BOX_VIEWS, corner: { dir: look(33, 34), up: Y } },
    circle,
    loose: true,
    sunk: 0.05,
    scramble: 14,
    example: '(3,0) u3 / (0,3) /',
  };
}

function dino(): Square {
  /** Each colour sits round one of four corners that share no edge. */
  const corners: Vec3[] = [[1, 1, 1], [-1, 1, -1], [-1, -1, 1], [1, -1, -1]];
  const parts = corners.map((c, color) => ({ color, on: corners.filter((o) => o !== c).map((o): readonly [ReturnType<typeof plane>, Side] => [plane([c[0] - o[0], c[1] - o[1], c[2] - o[2]]), 1]) }));
  const body = box([1, 1, 1, 1, 1, 1]).map((f): Face => ({ ...f, parts }));
  return {
    name: 'AJ Dino Square-1',
    kind: 'Square-0',
    meta: 'AJ · 56 mm · handmade, 2013',
    about: 'A Square-1 in the four colours of a Dino Cube. The outer layers are cut along both diagonals into four quarters, and the slice runs through two opposite edges, so the puzzle is a cube after every turn and nothing ever blocks. Each colour sits round one of four corners and covers half of three sides. The mechanism is that of a Square-0; there the cuts stand 15° off the middles of the sides, and it changes shape.',
    ...square({ degrees: 90, top: [45, 135], slice: 135, h: 0.262, colors: ['#35dc66', '#1f8fe6', '#efe235', '#fb9136'], body, look: { ...TILED, border: 0.045, corner: 0.02, round: 0.03 }, more: null }),
    views: { ...BOX_VIEWS, corner: { dir: look(45, 34), up: Y } },
    scramble: 14,
    example: '(1,0) / (0,1) /',
  };
}

function goldenEgg(): Square {
  const h = 0.132;
  const centre: Vec3 = [0.355, 0.0556, 0.2703];
  // The half beyond the slice stands a quarter turn round from the one measured first.
  const L = rotvec([-0.3749, -2.9585, -0.5592]);
  const R = mat3Mul(L, axisAngleMat3(X, -90 * D));
  const s = plane(mat3Vec(R, X));
  const fan = [30, 90, 120];
  const gold = '#f3a11a';
  return {
    name: 'Ji Ghost Square Golden Egg',
    kind: 'Square-1',
    meta: 'Ji · 3D printed',
    about: 'A Square-1 inside a golden egg. Its middle lies off the middle of the egg, and one half stands a quarter turn round the slice’s axis, so the layers of the two halves cross. Line them up first (s′), and it turns like any Square-1. There are no stickers: it is solved when it is an egg again. The cuts and the outline follow the shop’s photo; the wedges on the far side are taken from the Square-1.',
    body: [{ s: egg(neg(centre), 1, 1.078, 1.484), color: 0 }],
    middle: neg(centre),
    colors: [gold],
    cuts: [{ s }, ...half(R, 1, 1, h, fan, fan), ...half(L, -1, 9, h, fan, fan)],
    grips: [...layerGrips(h, 30, mat3Vec(R, Y)), sliceGrip(s), oddSlice(s, 90)],
    look: { plastic: gold, border: 0, corner: 0, round: 0.016, inner: 0.02, skin: 'none', metal: true },
    views: { corner: { dir: [0.533, 0.084, 0.842], up: [-0.179, 0.984, 0] }, face: { dir: Z, up: Y }, edge: { dir: look(0, 45), up: Y } },
    square: true,
    rows: { more: 'cut' },
    lead: ["s'"],
    scramble: 13,
    example: "s' (1,0) / (3,3) /",
  };
}

export const BIG_SQUARES = {
  'ge-square-8-3-layers': () => eight,
  'ge-square-5-5-layers': () => five,
  'ge-square-5-plus': () => plus,
  'ge-ghost-square-5-plus': ghost,
  'ji-sq1-time-machine': timeMachine,
  'aj-dino-square-1': dino,
  'ji-ghost-square-golden-egg': goldenEgg,
} satisfies Partial<Record<ShapeModId, () => Square>>;
