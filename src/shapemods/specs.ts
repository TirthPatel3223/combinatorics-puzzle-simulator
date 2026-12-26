/**
 * The fifteen puzzles. Lengths are in units of half the body's size; where the numbers come from is told in
 * docs/shapemods.md, and tools/shapemods measures them on the photos.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, length, mat3Mul, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import type { ShapeModId } from './ids';
import type { Cut, Face, Grip, Look, LookFrom, Side, Spec } from './spec';
import { type Surf, ball, cylinder, plane } from './surface';

const D = Math.PI / 180;
const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];
const neg = (v: Vec3): Vec3 => scale(v, -1);
/** The direction at an azimuth from the front round to the right, and a height. */
const look = (azimuth: number, elevation: number): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

const BOX_VIEWS: Spec['views'] = {
  corner: { dir: look(35, 24), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: look(0, 45), up: Y },
};
const rotvec = (x: number, y: number, z: number): Mat3 => axisAngleMat3(normalize([x, y, z]), length([x, y, z]));

/** A box by its six distances: right, left, up, down, front, back. */
const box = (d: readonly number[], colors: readonly number[] = [0, 0, 0, 0, 0, 0]): Face[] =>
  [X, neg(X), Y, neg(Y), Z, neg(Z)].map((n, i) => ({ s: plane(n, d[i]), color: colors[i] }));

const SILVER = '#c3c6cb';
const FOIL: Look = { plastic: '#17181b', border: 0.042, corner: 0.05, round: 0.026, metal: true };

// ------------------------------------------------------------------------------------------------------------ Square-1

/** The upright plane through the axis that runs at `a` degrees on the top view, counter-clockwise from the right. */
const spoke = (a: number): Surf => plane([Math.sin(a * D), 0, Math.cos(a * D)]);

const SLICE_GROUP = 'Slice';
const LAYER_GROUP = 'Layers';
const ODD_GROUP = 'Line up';

const layerGrips = (h: number, degrees: number, up: Vec3 = Y): Grip[] => [
  { name: 'U', label: 'top layer', group: LAYER_GROUP, axis: up, region: [[plane(up, h), 1]], degrees, rank: 2 },
  { name: 'D', label: 'bottom layer', group: LAYER_GROUP, axis: neg(up), region: [[plane(up, -h), -1]], degrees, rank: 2 },
];
const sliceGrip = (s: Surf): Grip => ({ name: '/', label: 'slice', group: SLICE_GROUP, axis: (s as { n: Vec3 }).n, region: [[s, 1]], degrees: 180, rank: 1 });
/** The odd angle turns the other half: the one that stands askew in the solved shape. */
const oddSlice = (s: Surf, degrees: number): Grip => ({ ...sliceGrip(s), name: 's', label: `other half by ${degrees}°`, group: ODD_GROUP, axis: neg((s as { n: Vec3 }).n), region: [[s, -1]], degrees, odd: true, rank: 0 });

/** Two level cuts, spokes through the outer layers, and the slice through the middle one. */
const squareCuts = (h: number, spokes: readonly number[], slice: number): Cut[] => [
  { s: plane(Y, h) },
  { s: plane(Y, -h) },
  ...spokes.map((a): Cut => ({ s: spoke(a), within: [[0, 1]] })),
  ...spokes.map((a): Cut => ({ s: spoke(a), within: [[1, -1]] })),
  { s: spoke(slice), within: [[0, -1], [1, 1]] },
];

const SQ1 = [15, 75, 105, 165];
const SQ2 = [15, 45, 75, 105, 135, 165];
const FAN = [0, 30, 60, 120, 150];

/** A Square-2 sliced down its middle, the left half turned a quarter about the left-right axis: its layers stand up. */
function shiftedCuts(h: number): Cut[] {
  const fan = (a: number) => plane([Math.sin(a * D), Math.cos(a * D), 0]);
  return [
    { s: plane(X) },
    { s: plane(Y, h), within: [[0, 1]] },
    { s: plane(Y, -h), within: [[0, 1]] },
    { s: plane(Z, h), within: [[0, -1]] },
    { s: plane(Z, -h), within: [[0, -1]] },
    ...FAN.flatMap((a): Cut[] => [
      { s: spoke(a), within: [[0, 1], [1, 1]] },
      { s: spoke(a), within: [[0, 1], [2, -1]] },
      { s: fan(a), within: [[0, -1], [3, 1]] },
      { s: fan(a), within: [[0, -1], [4, -1]] },
    ]),
  ];
}
const shiftedGrips = (h: number): Grip[] => [...layerGrips(h, 30), sliceGrip(plane(X)), oddSlice(plane(X), 90)];

const mirrorOne: Omit<Spec, 'id'> = {
  name: "Calvin's Mirror Square-1",
  kind: 'Square-1',
  meta: 'Calvin Fan · 73 mm',
  about: "A Square-1 whose middle sits off the middle of the cube, so that every piece has its own size. It has one colour and is solved by shape. The top and bottom turn in twelfths, and the slice turns half the puzzle over whenever no piece crosses it. The solid edges, layers and offsets are measured on the shop's photo.",
  body: box([1.185, 0.815, 0.82, 1.18, 1.113, 0.887]),
  middle: [0.185, -0.18, 0.113],
  colors: [SILVER],
  cuts: squareCuts(0.21, SQ1, 15),
  grips: [...layerGrips(0.21, 30), sliceGrip(spoke(15))],
  look: FOIL,
  views: { ...BOX_VIEWS, corner: { dir: look(38, 24), up: Y } },
  square: true,
  lead: [],
  scramble: 13,
  example: '(1,0) / (3,3) /',
};

const mirrorTwo: Omit<Spec, 'id'> = {
  ...mirrorOne,
  name: 'Lee Mirror Square-2',
  kind: 'Square-2',
  meta: 'Lee · 72 mm',
  about: 'A Square-2 has twelve wedges of 30° in each layer, so every turn of a layer leaves the slice free. This one has its middle off the middle of the cube and only one colour: it is solved by shape. Two of the cuts pass just beside an edge of the cube and leave thin strips there.',
  body: box([0.946, 1.054, 0.879, 1.121, 1.111, 0.889]),
  middle: [-0.054, -0.121, 0.111],
  cuts: squareCuts(0.266, SQ2, 105),
  grips: [...layerGrips(0.266, 30), sliceGrip(spoke(105))],
  look: { ...FOIL, border: 0.038 },
  views: { ...BOX_VIEWS, corner: { dir: look(40, 22), up: Y } },
  example: '(1,0) / (3,-2) /',
};

const shiftCube: Omit<Spec, 'id'> = {
  name: 'Lee Square-2 Shift Cube',
  kind: 'Square-2',
  meta: '71 mm · six colours',
  about: 'A Square-2 whose solved cube has its left half turned a quarter round the slice’s axis. No layer can turn until the slice has lined the halves up (s), and the last turn of a solve puts the quarter back. The model shows the six-colour version; there is a silver one too.',
  body: box([1, 1, 1, 1, 1, 1], [2, 3, 0, 1, 4, 5]),
  colors: ['#3d5fd0', '#1f9d55', '#d8322b', '#f07c1f', '#f3f4f6', '#f4d21f'],
  cuts: shiftedCuts(0.264),
  grips: shiftedGrips(0.264),
  look: { plastic: '#1a1b1e', border: 0.042, corner: 0.06, round: 0.026 },
  views: BOX_VIEWS,
  square: true,
  lead: ['s'],
  scramble: 12,
  example: 's (1,0) / (3,-2) /',
};

const barrel: Omit<Spec, 'id'> = {
  ...shiftCube,
  name: 'Lee Square-2 Barrel',
  meta: 'Silver · cylinder',
  about: 'The Square-2 as a cylinder lying on its side. In the solved shape the left half is turned a quarter round the slice’s axis, so its layers stand upright: the slice has to line the halves up (s) before a layer can turn. It has one colour and is solved by shape.',
  body: [
    { s: cylinder([0, 0, 0], Z, 1), color: 0 },
    { s: plane(Z, 0.772), color: 0 },
    { s: plane(neg(Z), 0.772), color: 0 },
  ],
  colors: [SILVER],
  cuts: shiftedCuts(0.195),
  grips: shiftedGrips(0.195),
  look: { ...FOIL, border: 0.033, corner: 0.04 },
  views: { corner: { dir: look(35, 24), up: Y }, face: { dir: Z, up: Y }, edge: { dir: X, up: Y } },
};

/** The cube of a ghost puzzle, seen from its mechanism's centre c. */
const shiftedBox = (c: Vec3): Face[] => box([1 - c[0], 1 + c[0], 1 - c[1], 1 + c[1], 1 - c[2], 1 + c[2]]);

function ghostZero(): Omit<Spec, 'id'> {
  const R = rotvec(-0.2031, 0, -0.1888);
  const c: Vec3 = [0.0114, 0.0474, -0.023];
  const h = 0.335;
  const up = mat3Vec(R, Y);
  const at = (deg: number) => plane(mat3Vec(R, [Math.sin(deg * D), 0, Math.cos(deg * D)]));
  // The top layer stands 45° and the bottom layer 10° away from where the slice is free.
  const slice = -16.8;
  const s = at(slice);
  const grips = layerGrips(h, 90, up);
  const odd = (g: Grip, name: string, degrees: number): Grip => ({ ...g, name, label: `${g.label} by ${degrees}°`, group: ODD_GROUP, degrees, odd: true, rank: 0 });
  return {
    name: 'ZePuzzles Ghost Square-0',
    kind: 'Square-0',
    meta: 'ZePuzzles · 3D printed',
    about: 'A Square-0 has four quarters in each outer layer and a middle layer in two halves. Here it stands tilted inside a cube, and in the solved cube the top layer is 45° and the bottom layer 10° away from the slice. Both have to be lined up (u and d′) before the slice can turn. One colour, solved by shape.',
    body: shiftedBox(c),
    middle: neg(c),
    colors: ['#eeece6'],
    cuts: [
      { s: plane(up, h) },
      { s: plane(up, -h) },
      { s: at(slice + 45), within: [[0, 1]] },
      { s: at(slice + 135), within: [[0, 1]] },
      { s, within: [[0, -1], [1, 1]] },
      { s: at(slice + 10), within: [[1, -1]] },
      { s: at(slice + 100), within: [[1, -1]] },
    ],
    grips: [...grips, sliceGrip(s), odd(grips[0], 'u', 45), odd(grips[1], 'd', 10)],
    look: { plastic: '#17181b', border: 0.051, corner: 0.055, round: 0.03 },
    views: { ...BOX_VIEWS, corner: { dir: look(40, 32), up: Y } },
    square: true,
    lead: ['u', "d'"],
    scramble: 10,
    example: "u d' / (1,0) /",
  };
}

function ghostOne(): Omit<Spec, 'id'> {
  const R = rotvec(-0.1734, -0.0866, -0.1455);
  const c: Vec3 = [-0.1345, 0.1021, 0.0398];
  const h = 0.337;
  const twist = 24;
  const L = mat3Mul(R, axisAngleMat3(X, twist * D));
  const half = (M: Mat3, side: Side, at: number): Cut[] => {
    const p = (n: Vec3, d = 0) => plane(mat3Vec(M, n), d);
    const fan = [30, 90, 120].map((g) => p([Math.cos(g * D), 0, -Math.sin(g * D)]));
    return [
      { s: p(Y, h), within: [[0, side]] },
      { s: p(Y, -h), within: [[0, side]] },
      ...fan.flatMap((s): Cut[] => [{ s, within: [[0, side], [at, 1]] }, { s, within: [[0, side], [at + 1, -1]] }]),
    ];
  };
  const s = plane(mat3Vec(R, X));
  return {
    name: 'Kanyon Ghost Square-1',
    kind: 'Square-1',
    meta: 'Kanyon · 54 mm · 3D printed',
    about: 'A Square-1 tilted and shifted inside a plain black cube. One half of the solved cube is turned by 24° round the slice’s axis, which is why its layers do not meet across the slice: line them up first (s′). There are no colours at all, only the shape of the cube.',
    body: shiftedBox(c),
    middle: neg(c),
    colors: ['#2a2c30'],
    cuts: [{ s }, ...half(R, 1, 1), ...half(L, -1, 9)],
    grips: [...layerGrips(h, 30, mat3Vec(R, Y)), sliceGrip(s), oddSlice(s, twist)],
    look: { plastic: '#3b3d42', border: 0.06, corner: 0.05, round: 0.055, skin: 'none' },
    views: { ...BOX_VIEWS, corner: { dir: look(28, 20), up: Y } },
    square: true,
    lead: ["s'"],
    scramble: 13,
    example: "s' (1,0) / (3,3) /",
  };
}

const DISC_VIEWS: Spec['views'] = {
  corner: { dir: normalize([-0.42, 1, -0.2]), up: neg(Z) },
  face: { dir: Y, up: neg(Z) },
  edge: { dir: look(0, 45), up: Y },
};

function superOne(): Omit<Spec, 'id'> {
  const disc = cylinder([0, 0, 0], Y, 0.354);
  const s = spoke(75);
  const ring = (side: Side): Grip['region'] => [[plane(Y), side], [disc, 1]];
  return {
    name: "Calvin's Mirror 2-Layer Super Square-1",
    kind: 'Super Square-1',
    meta: 'Calvin Fan · one colour',
    about: 'Two layers of a Super Square-1: eight pieces a layer run round a disc that is split along the slice. Each ring turns by itself, so the disc can also stay behind while a layer moves. Half the puzzle turns over when the gaps between the pieces of both rings lie along the split. The middle is off the middle of the box, and it is solved by shape.',
    body: box([0.895, 1.105, 0.479, 0.508, 1.021, 0.979]),
    middle: [-0.105, -0.0145, 0.021],
    colors: [SILVER],
    cuts: [{ s: disc }, { s: plane(Y), within: [[0, 1]] }, ...SQ1.map((a): Cut => ({ s: spoke(a), within: [[0, 1]] })), { s, within: [[0, -1]] }],
    grips: [
      { name: 'U', label: 'front ring', group: LAYER_GROUP, axis: Y, region: ring(1), degrees: 30, rank: 2 },
      { name: 'D', label: 'back ring', group: LAYER_GROUP, axis: neg(Y), region: ring(-1), degrees: 30, rank: 2 },
      sliceGrip(s),
    ],
    look: { ...FOIL, border: 0.047 },
    views: { ...DISC_VIEWS, corner: { dir: normalize([-0.4, 1, -0.16]), up: neg(Z) } },
    square: true,
    lead: [],
    scramble: 13,
    example: '(1,0) / (3,3) /',
  };
}

function cheese(): Omit<Spec, 'id'> {
  const at = [90, 30, 150];
  return {
    name: "Calvin's Mirror 2-Layer Cheese",
    kind: 'Cheese',
    meta: 'Calvin Fan · one colour',
    about: 'Two layers of six wedges, like two boxes of cheese on top of each other. Both layers turn in sixths, and half the puzzle turns over about any of the three cuts across it. The cylinder is shifted off its axis, so the wedges have six different sizes, and the solved shape is the only goal.',
    body: [
      { s: cylinder([0.082, 0, -0.125], Y, 1), color: 0 },
      { s: plane(Y, 0.496), color: 0 },
      { s: plane(neg(Y), 0.532), color: 0 },
    ],
    middle: [0.082, -0.018, -0.125],
    colors: [SILVER],
    cuts: [{ s: plane(Y) }, ...at.map((a) => ({ s: spoke(a) }))],
    grips: [
      { name: 'U', label: 'front layer', group: LAYER_GROUP, axis: Y, region: [[plane(Y), 1]], degrees: 60, rank: 2 },
      { name: 'D', label: 'back layer', group: LAYER_GROUP, axis: neg(Y), region: [[plane(Y), -1]], degrees: 60, rank: 2 },
      ...at.map((a, i): Grip => ({ name: 'RSL'[i], label: 'half', group: 'Halves', axis: (spoke(a) as { n: Vec3 }).n, region: [[spoke(a), 1]], degrees: 180, rank: 1 })),
    ],
    look: { ...FOIL, border: 0.03, corner: 0.045 },
    views: { ...DISC_VIEWS, corner: { dir: normalize([-0.5, 1, 0.12]), up: neg(Z) } },
    lead: [],
    scramble: 30,
    example: "U R D2 S U' L",
  };
}

// ---------------------------------------------------------------------------------------------------------- Pyraminxes

function slim(): Omit<Spec, 'id'> {
  const sides = [-90, 30, 150].map((a): Vec3 => [Math.cos(a * D), Math.sin(a * D), 0]);
  const names = ['U', 'L', 'R'];
  return {
    name: 'ZePuzzles Slim Pyraminx',
    kind: 'Slim Pyraminx',
    meta: 'ZePuzzles (Zeal) · 80 × 28 mm',
    about: 'A Pyraminx cut down to one layer. The three corners, each two rows deep, turn over by 180° about the line from the corner to the middle, and so do the three small tips.',
    body: [
      ...sides.map((n, i) => ({ s: plane(n, 1), color: 2 + i })),
      { s: plane(Z, 0.606), color: 0 },
      { s: plane(neg(Z), 0.606), color: 1 },
    ],
    colors: ['#f2dc1c', '#f3f4f6', '#2f6fd6', '#d6343a', '#25a244'],
    cuts: sides.flatMap((n) => [{ s: plane(n, 0) }, { s: plane(n, -1) }]),
    grips: [
      ...sides.map((n, i): Grip => ({ name: names[i], label: 'corner', group: 'Corners', axis: neg(n), region: [[plane(n, 0), -1]], degrees: 180, rank: 1 })),
      ...sides.map((n, i): Grip => ({ name: names[i].toLowerCase(), label: 'tip', group: 'Tips', axis: neg(n), region: [[plane(n, -1), -1]], degrees: 180, rank: 2 })),
    ],
    look: { plastic: '#17181b', border: 0.062, corner: 0.03, round: 0.045 },
    views: { corner: { dir: look(28, 12), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(60, 0), up: Y } },
    lead: [],
    scramble: 14,
    example: 'U L R U l',
  };
}

const third = (azimuth: number, y: number): Vec3 => [Math.sin(azimuth * D) * Math.sqrt(1 - y * y), y, Math.cos(azimuth * D) * Math.sqrt(1 - y * y)];
/** The faces of a tetrahedron standing on one: front, left, right, down; and the corners opposite the last three and the front: U, R, L, B. */
const TETRA = [third(0, 1 / 3), third(-120, 1 / 3), third(120, 1 / 3), neg(Y)];
const TETRA_CORNERS: ReadonlyArray<readonly [string, Vec3]> = [['U', Y], ['L', neg(TETRA[2])], ['R', neg(TETRA[1])], ['B', neg(TETRA[0])]];
const TETRA_VIEWS: Spec['views'] = {
  corner: { dir: look(28, 14), up: Y },
  face: { dir: TETRA[0], up: Y },
  edge: { dir: look(60, 0), up: Y },
};

const cornerGrips = (d: number): Grip[] =>
  TETRA_CORNERS.map(([name, axis]) => ({ name, label: 'corner', group: 'Corners', axis, region: [[plane(axis, d), 1]], degrees: 120 }));

function pyramonx(): Omit<Spec, 'id'> {
  // Every face meets its three cuts in one point, which leaves no freedom: legs of 2, the mechanism on the axis.
  const cut = 0.1443;
  const t = (15 * cut) / Math.sqrt(27);
  const sides = [0, -120, 120].map((a) => third(a, 1 / Math.sqrt(3)));
  const base = 3 * cut;
  return {
    name: 'ZePuzzles Pyramonx',
    kind: 'Tetraminx',
    meta: 'Xsquared, ZePuzzles · 3D printed',
    about: 'A Tetraminx (a Pyraminx without tips) squashed into the corner of a cube: three right-angled faces on a base with equal sides. Its four corners turn in thirds, and because only the base is regular the puzzle changes shape. On every face the three cuts meet in one point, as they do on a Pyraminx.',
    body: [...sides.map((n, i) => ({ s: plane(n, t), color: i })), { s: plane(neg(Y), base), color: 3 }],
    middle: [0, 0.05, 0],
    colors: ['#d6343a', '#6db3e8', '#25a244', '#f2dc1c'],
    cuts: TETRA_CORNERS.map(([, a]) => ({ s: plane(a, cut) })),
    grips: cornerGrips(cut),
    look: { plastic: '#1c1d20', border: 0.037, corner: 0.03, round: 0.026 },
    views: { corner: { dir: look(26, 34), up: Y }, face: { dir: sides[0], up: Y }, edge: { dir: look(60, 0), up: Y } },
    lead: [],
    scramble: 12,
    example: "U R' L B'",
  };
}

const DOME_COLORS = ['#f6e500', '#7ee01c', '#18b7dc', '#ee2f3c'];
/** A tetrahedron with ball-shaped faces of radius r, their tops at distance 1. */
const dome = (r: number, colors: readonly number[]): Face[] => TETRA.map((n, i) => ({ s: ball(scale(n, 1 - r), r), color: colors[i] }));

function corner(): Omit<Spec, 'id'> {
  return {
    name: 'QiYi Corner Mastermorphix',
    kind: 'Skewb mod',
    meta: 'QiYi (MoFangGe) · stickerless',
    about: 'A tetrahedron with domed faces, cut by four planes through its centre. Each corner turns with half the puzzle, in thirds, just like on a Skewb: four corners, four face centres and six edges, which can come to rest flipped.',
    body: dome(5, [0, 1, 2, 3]),
    colors: DOME_COLORS,
    cuts: TETRA_CORNERS.map(([, a]) => ({ s: plane(a) })),
    grips: cornerGrips(0),
    look: { plastic: '#141517', border: 0.0175, corner: 0.02, round: 0.014, ridge: 0.07, skin: 'paint' },
    views: TETRA_VIEWS,
    lead: [],
    scramble: 12,
    example: "U R' L B'",
  };
}

function ivy(): Omit<Spec, 'id'> {
  const [R, c] = [2.346, 1.457];
  // The cuts pass through the corners of the tetrahedron, where the tips of the leaves meet.
  const m = (R - 1) / 3;
  const top = Math.sqrt(m * m - (R - 1) ** 2 + R * R) - m;
  const r = Math.hypot(top - c / 3, (c * Math.sqrt(8)) / 3);
  return {
    name: 'QiYi Ivy Mastermorphix',
    kind: 'Ivy Cube mod',
    meta: 'Alan Ramirez, QiYi · 86 g · stickerless',
    about: 'An Ivy Cube in the shape of a Mastermorphix. Each of the four faces turns in thirds with the three leaves round it; the leaves lie on the edges of the tetrahedron and meet at its corners. The cuts are balls round the four axes, fitted to the photo.',
    body: dome(R, [0, 1, 2, 3]),
    colors: ['#e3dd12', '#1d86d8', '#dd2433', '#6fcf1d'],
    cuts: TETRA.map((n) => ({ s: ball(scale(n, c), r) })),
    grips: TETRA.map((n, i) => ({ name: 'FLRD'[i], label: 'face', group: 'Faces', axis: n, region: [[ball(scale(n, c), r), -1]], degrees: 120 })),
    look: { plastic: '#141517', border: 0.042, corner: 0.03, round: 0.024, ridge: 0.04, skin: 'paint' },
    views: TETRA_VIEWS,
    lead: [],
    scramble: 12,
    example: "F R' L D'",
  };
}

// --------------------------------------------------------------------------------------------------------------- Skewbs

function container(): Omit<Spec, 'id'> {
  const h = Math.SQRT2;
  const lean: ReadonlyArray<readonly [string, Vec3]> = [['R', [h, 1, 0]], ['L', [-h, 1, 0]], ['F', [0, 1, h]], ['B', [0, 1, -h]]];
  return {
    name: 'MFJS Container Cube',
    kind: 'Skewb mod',
    meta: 'MFJS (MoYu) · stickerless',
    about: 'A Skewb in a box √2 times as high as it is wide. At that height the four cuts run exactly through the edges of the top and the bottom: those stay whole, and every side shows an X. Each cut turns half the puzzle by thirds, and it changes shape.',
    body: box([1, 1, h, h, 1, 1], [2, 3, 0, 1, 4, 5]),
    colors: ['#fbd008', '#f1f2ee', '#f9871d', '#e23531', '#7fdc13', '#1f97d1'],
    cuts: lean.map(([, a]) => ({ s: plane(a) })),
    grips: lean.map(([name, a]) => ({ name, label: 'half', group: 'Halves', axis: normalize(a), region: [[plane(a), 1]], degrees: 120 })),
    look: { plastic: '#141517', border: 0, corner: 0, round: 0.045, ridge: 0.06, skin: 'paint' },
    views: { corner: { dir: look(43, 20), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(45, 0), up: Y } },
    lead: [],
    scramble: 12,
    example: "R F' L B'",
  };
}

function golden(): Omit<Spec, 'id'> {
  const g = (1 + Math.sqrt(5)) / 2;
  const faces = [1, -1].flatMap((a) => [g, -g].flatMap((b): Vec3[] => [[0, a, b], [a, b, 0], [b, 0, a]])).map(normalize);
  const R = rotvec(-3.6496, -1.2754, -1.5802);
  const c: Vec3 = [-0.0851, 0.0913, 0.0863];
  const q = ([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] as Vec3[]).map((v) => mat3Vec(R, normalize(v)));
  const T = axisAngleMat3(q[0], 60 * D);
  // The photo's camera, for the first view.
  const cam = rotvec(...GOLDEN_CAMERA);
  const [down, away] = [3, 6].map((k): Vec3 => [cam[k], cam[k + 1], cam[k + 2]]);
  const front = faces.reduce((a, b) => (dot(b, away) < dot(a, away) ? b : a));
  const up = neg(down);
  const over = faces.filter((n) => n !== front && dot(n, front) > 0).reduce((a, b) => (dot(b, up) > dot(a, up) ? b : a));
  const views: Record<'corner' | 'face' | 'edge', LookFrom> = { corner: { dir: neg(away), up }, face: { dir: front, up: over }, edge: { dir: normalize([front[0] + over[0], front[1] + over[1], front[2] + over[2]]), up: sub(over, front) } };
  const half = (name: string, k: number, odd: boolean): Grip => ({
    name: odd ? name.toLowerCase() : name,
    label: odd ? 'half by 60°' : 'half',
    group: odd ? ODD_GROUP : 'Halves',
    axis: neg(q[k]),
    region: [[plane(q[k]), -1]],
    degrees: odd ? 60 : 120,
    odd,
  });
  return {
    name: 'Tony Fisher Golden Dodecahedron',
    kind: 'Ghost Skewb',
    meta: "Tony Fisher, Meffert's · 194 g",
    about: 'A Skewb hidden in a dodecahedron: tilted, off its centre, and with one half of the solved shape turned by 60°. Nothing but that half can move until it has been lined up (a). Every piece has its own shape and all stickers are gold, so it is solved by shape.',
    body: faces.map((n) => ({ s: plane(n, 1 - dot(n, c)), color: 0 })),
    middle: neg(c),
    colors: ['#c48a4a'],
    cuts: [
      { s: plane(q[0]) },
      ...q.slice(1).map((n): Cut => ({ s: plane(n), within: [[0, 1]] })),
      ...q.slice(1).map((n): Cut => ({ s: plane(mat3Vec(T, n)), within: [[0, -1]] })),
    ],
    grips: [...'ABCD'].map((n, k) => half(n, k, false)).concat([...'ABCD'].map((n, k) => half(n, k, true))),
    look: { plastic: '#141416', border: 0.041, corner: 0.045, round: 0.03, metal: true },
    views,
    lead: ['a'],
    scramble: 14,
    example: "a B C' D",
  };
}
const GOLDEN_CAMERA: [number, number, number] = [3.3847, 1.0714, -0.3238];

function hexaminx(): Omit<Spec, 'id'> {
  const g = (1 + Math.sqrt(5)) / 2;
  const n = Math.hypot(1, g);
  const [a, b] = [1 / n, g / n];
  const axes: ReadonlyArray<readonly [string, Vec3]> = [
    ['UF', [0, b, a]], ['UB', [0, b, -a]], ['RU', [b, a, 0]], ['LU', [-b, a, 0]], ['FR', [a, 0, b]], ['FL', [-a, 0, b]],
    ['BR', [a, 0, -b]], ['BL', [-a, 0, -b]], ['RD', [b, -a, 0]], ['LD', [-b, -a, 0]], ['DF', [0, -b, a]], ['DB', [0, -b, -a]],
  ];
  const r = 3.57;
  const cut = 0.666;
  return {
    name: 'Tony & Traiphum Pillowed Hexaminx',
    kind: 'Megaminx mod',
    meta: "Tony Fisher & Traiphum Prungtaengkit, Calvin's · 2013",
    about: 'A Megaminx in the shape of a cube with pillowed faces. The twelve axes lean out of the cube’s faces in pairs, two over every face’s middle band, and each turns in fifths. Because a cube has no fivefold symmetry, turning it breaks the cube up at once.',
    body: [X, neg(X), Y, neg(Y), Z, neg(Z)].map((v, i) => ({ s: ball(scale(v, 1 - r), r), color: i })),
    colors: ['#1fa04b', '#1784b8', '#f77f0b', '#d42a2e', '#f6df0a', '#f3f4f6'],
    cuts: axes.map(([, v]) => ({ s: plane(v, cut) })),
    grips: axes.map(([name, v]) => ({ name, label: 'face', group: 'Faces', axis: v, region: [[plane(v, cut), 1]], degrees: 72 })),
    look: { plastic: '#17181b', border: 0.045, corner: 0.03, round: 0.026 },
    views: { ...BOX_VIEWS, corner: { dir: look(-32, 28), up: Y } },
    lead: [],
    scramble: 60,
    example: "UF RU' FR2",
  };
}

const MAKE: Record<ShapeModId, () => Omit<Spec, 'id'>> = {
  'calvins-mirror-square-1': () => mirrorOne,
  'lee-mirror-square-2': () => mirrorTwo,
  'zepuzzles-ghost-square-0': ghostZero,
  'kanyon-ghost-square-1': ghostOne,
  'lee-square-2-barrel': () => barrel,
  'lee-square-2-shift-cube': () => shiftCube,
  'calvins-mirror-2-layer-super-square-1': superOne,
  'calvins-mirror-2-layer-cheese': cheese,
  'slim-pyraminx': slim,
  pyramonx,
  'qiyi-corner-mastermorphix': corner,
  'mfjs-container-cube': container,
  'golden-dodecahedron': golden,
  'pillowed-hexaminx': hexaminx,
  'qiyi-ivy-mastermorphix': ivy,
};

export const specOf = (id: ShapeModId): Spec => ({ id, ...MAKE[id]() });
