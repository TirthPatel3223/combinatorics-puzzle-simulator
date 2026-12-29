/** Four solids over a Skewb, Kilominx or Megaminx that sits askew in them (HKNowStore, chunk 23). docs/remold-solids.md tells how each core was placed. */

import { type Mat3, type Vec3, add, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { type Rest, TILES } from './cubes';
import { BOX_VIEWS, MINX, X, Y, Z, look, minx, neg, rotvec, skewb, solid } from './frames';
import type { Face } from './spec';
import { type Profile, cone, lathe, plane } from './surface';

/** Every measurement, from photos with tools/remold/solids.py. Lengths are in units of the solid's inradius, for the pyramid of half an edge of its base. */
export const SEAT = {
  /** The Kilominx shares a three-fold axis and three mirror planes with the rhombic dodecahedron: this far round that axis from where its edges cross the cube's faces. */
  rhombic: { turn: Math.atan(Math.sqrt(0.6)), cone: Math.atan((1 + Math.sqrt(5)) / 2) },
  /** Turned cuts: height on the axis over the distance from it. The photos show it from 0.84 to 1.16; the flat stretch over the core is a guess and stays inside. */
  octahedron: { curve: [[0, 0.46], [0.45, 0.465], [0.68, 0.485], [0.82, 0.577], [0.96, 0.749], [1.1, 0.919], [1.25, 1.04], [1.45, 1.198]] as Profile },
  /** The pyramid's height, and that of the point where the cuts meet. */
  tower: { height: 2.273, middle: 0.541 },
};

const S3 = Math.sqrt(1 / 3);
const G = (1 + Math.sqrt(5)) / 2;
const skewbLegend = 'A corner’s name turns the half of the puzzle round it.';
const skewbRest = { kind: 'Skewb', lead: [] as string[], scramble: 14, example: "UFR DFL' UBL", legend: skewbLegend, views: BOX_VIEWS };

/** Turns the app's Megaminx so that its axes lie along these twelve, U as near the top and F as near the front as they come. */
function seat(axes: readonly Vec3[]): Mat3 {
  const nearest = (to: Vec3, from: readonly Vec3[]) => from.reduce((a, b) => (dot(b, to) > dot(a, to) + 1e-6 ? b : a));
  const frame = (up: Vec3, by: Vec3): Mat3 => {
    const z = normalize(sub(by, scale(up, dot(by, up))));
    return mat3Transpose([...cross(up, z), ...up, ...z] as unknown as Mat3);
  };
  const up = nearest(Y, axes);
  const front = nearest(normalize([0.05, 0.3, 1]), axes.filter((a) => a !== up && dot(a, up) > 0.4));
  return mat3Mul(frame(up, front), mat3Transpose(frame(MINX[0].n, MINX[1].n)));
}
/** The faces of a regular dodecahedron with an edge across every face of the cube. */
const TWELVE: readonly Vec3[] = [1, -1].flatMap((a) => [G, -G].flatMap((b): Vec3[] => [[0, a, b], [a, b, 0], [b, 0, a]])).map(normalize);

// ---------------------------------------------------------------------------------------------------- icosahedron

/** The icosahedron's faces with a corner on top, and its colours: the photos show opposite faces alike. */
const minxNormals = MINX.map((f) => f.n);
const TWENTY: readonly Vec3[] = minxNormals.flatMap((a, i) => minxNormals.slice(i + 1).flatMap((b, j) => minxNormals.slice(i + j + 2).flatMap((c) => (Math.min(dot(a, b), dot(b, c), dot(a, c)) > 0.4 ? [normalize(add(add(a, b), c))] : []))));
const PAIRS: ReadonlyArray<readonly [Vec3, string]> = [
  [[0.578, 0.191, 0.793], '#e6ebf0'],
  [[0.355, 0.797, 0.489], '#a07a45'],
  [[0, -0.186, 0.983], '#f3b13c'],
  [[-0.577, 0.187, 0.795], '#25d94c'],
  [[-0.359, 0.795, 0.49], '#1f5fe8'],
  [[0.935, -0.184, 0.303], '#5f3a31'],
  [[0, -0.793, 0.609], '#ee6a3c'],
  [[0.58, -0.792, 0.188], '#0b8c46'],
  [[-0.575, -0.796, 0.19], '#e0525c'],
  [[-0.933, -0.19, 0.305], '#a9c3e0'],
];
const pairOf = (n: Vec3): number => PAIRS.findIndex(([p]) => Math.abs(dot(p, n)) > 0.99);

const icosahedron = (): Rest => {
  const near = [...TWENTY].sort((a, b) => dot(b, look(20, 30)) - dot(a, look(20, 30)));
  return {
    ...skewbRest, ...skewb(),
    name: 'Icosahedron Skewb',
    meta: 'Manqube · 2022 · 10 cm',
    about: 'Manish Rathod’s Skewb with twenty faces. The Skewb’s upright axis runs through two corners of the icosahedron and its sideways axis through the middles of two edges, so the four cuts cross the faces at odd angles and hardly two pieces look alike. Every turn is free from the start and most change the shape. Opposite faces have the same colour.',
    body: solid(TWENTY, TWENTY.map(pairOf)),
    colors: PAIRS.map(([, c]) => c),
    look: { ...TILES, border: 0.028, corner: 0.026, round: 0.02 },
    views: { corner: { dir: look(24, 24), up: Y }, face: { dir: near[0], up: Y }, edge: { dir: normalize(add(near[0], near[1])), up: Y } },
  };
};

// ----------------------------------------------------------------------------------------------------- octahedron

/** The faces to the right have the colours of two photos, those to the left of two others; how the two halves belong together is a guess. */
const EIGHT: readonly Vec3[] = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]].map((v) => normalize(v as unknown as Vec3));

const octahedron = (): Rest => ({
  ...minx((n) => lathe(n, SEAT.octahedron.curve), seat(TWELVE)),
  name: 'Curvy Octahedron Megaminx',
  kind: 'Megaminx',
  meta: 'Manqube · 2022 · 10 cm',
  about: 'A Megaminx with round cuts inside an octahedron. Its twelve axes come out on the twelve edges, away from their middles, so the rounded triangle in the middle of every face is one of eight corners, and the other twelve corners sit at the edges with two colours. Turns change the shape. There are eight colours.',
  body: solid(EIGHT, [...EIGHT.keys()]),
  colors: ['#19b84a', '#e0602c', '#a593c0', '#d63a94', '#e2564c', '#1650d8', '#f2f6f4', '#eed72a'],
  look: { ...TILES, border: 0.03, corner: 0.03, round: 0.018 },
  lead: [],
  scramble: 70,
  example: "R U R' U'",
  views: { corner: { dir: look(30, 24), up: Y }, face: { dir: EIGHT[0], up: Y }, edge: { dir: normalize([0, 1, 1]), up: Y } },
});

// ------------------------------------------------------------------------------------------- rhombic dodecahedron

/** The twelve rhombs and their colours: seven from two photos, the other five as close to two more photos as they go together. */
const RHOMBS: ReadonlyArray<readonly [Vec3, string]> = [
  [[0, 1, 1], '#63676b'],
  [[1, 1, 0], '#0d6f74'],
  [[-1, 1, 0], '#22e04a'],
  [[0, 1, -1], '#f2bd2a'],
  [[1, 0, 1], '#2433a8'],
  [[0, -1, 1], '#f58a55'],
  [[-1, 0, 1], '#12b565'],
  [[-1, 0, -1], '#c3a56b'],
  [[0, -1, -1], '#14cfe4'],
  [[1, 0, -1], '#d0399c'],
  [[1, -1, 0], '#e8302a'],
  [[-1, -1, 0], '#0f5228'],
];

const rhombic = (): Rest => {
  const r = seat(TWELVE.map((n) => mat3Vec(rotvec(scale([S3, S3, S3], SEAT.rhombic.turn)), n)));
  return {
    ...minx((n) => cone(n, SEAT.rhombic.cone), r),
    name: 'Rhombic Dodecahedron Kilominx',
    kind: 'Kilominx',
    meta: 'Manqube · 2023 · 10.5 cm',
    about: 'A Kilominx, the 2x2x2 among the dodecahedra, inside a solid of twelve rhombs. The two share one line through opposite corners; every other axis lies askew, so each layer’s star-shaped gap, where one can look in at the black core, opens a little beside a corner where four rhombs meet. Turns change the shape. White plastic with twelve colours.',
    body: solid(RHOMBS.map(([n]) => normalize(n)), [...RHOMBS.keys()]),
    colors: RHOMBS.map(([, c]) => c),
    hollow: (sides) => sides.filter((s) => s > 0).length < 3,
    core: { r: 0.66, color: '#0c0d0f' },
    look: { plastic: '#f1f1ec', border: 0.045, corner: 0.05, round: 0.04 },
    lead: [],
    scramble: 40,
    example: "R U R' U'",
    views: { corner: { dir: look(32, 24), up: Y }, face: { dir: normalize([0, 1, 1]), up: Y }, edge: { dir: normalize([1, 1, 1]), up: Y } },
  };
};

// ---------------------------------------------------------------------------------------------------------- tower

const tower = (): Rest => {
  const { height, middle } = SEAT.tower;
  const sides = [Z, X, neg(Z), neg(X)];
  const slope = (n: Vec3): Vec3 => normalize([height * n[0], 1, height * n[2]]);
  const body: Face[] = [...sides.map((n, color) => ({ s: plane(slope(n), (height - middle) / Math.hypot(height, 1)), color })), { s: plane(neg(Y), middle), color: 4 }];
  return {
    ...skewbRest, ...skewb(),
    name: 'Lee Pyramid Pentahedron Tower (Fisher)',
    meta: 'Lee · 2022 · 15.5 cm',
    about: 'Lee Zhen Xing’s square pyramid with a Skewb inside, turned by 45° against the one of the 3×3 tower: its cuts run through the edges of the pyramid, not across its faces, and the base looks like the face of a Fisher Cube. Eight halves turn by thirds, and most turns change the shape. Benjy Oliver made the first one in 2012.',
    body,
    middle: [0, height / 2 - middle, 0],
    colors: ['#ffd21a', '#ff7a2e', '#16934f', '#e3322f', '#1c3fb0'],
    look: { ...TILES, border: 0.036, corner: 0.035, round: 0.024, ridge: 0.035 },
    views: { corner: { dir: look(32, 16), up: Y }, face: { dir: look(0, 5), up: Y }, edge: { dir: look(45, 5), up: Y } },
  };
};

export const SOLIDS = {
  'manqube-icosahedron-skewb': icosahedron,
  'manqube-curvy-octahedron-megaminx': octahedron,
  'manqube-rhombic-kilominx': rhombic,
  'lee-pyramid-pentahedron-tower-fisher': tower,
} satisfies Record<string, () => Rest>;
