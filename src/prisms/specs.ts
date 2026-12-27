/**
 * The fourteen puzzles. Lengths are in units of the body's inradius (the Jumble Prisms: of its edge); where the numbers
 * come from is told in docs/prisms.md, and tools/prisms measures them on the photos.
 */

import { type Mat3, type Vec3, IDENTITY3, add, axisAngleMat3, dot, mat3Equal, mat3Mul, mat3Vec, normalize, scale } from '../puzzle/vec';
import { JUMBLE_PRISM_ALGORITHMS, RHOMDO_ALGORITHMS } from './algorithms';
import type { PrismId } from './ids';
import type { Cut, Face, Grip, InkCell, Look, Side, Spec } from './spec';
import { type P2, type Surf, ball, cylinder, lathe, plane } from './surface';

const D = Math.PI / 180;
const Y: Vec3 = [0, 1, 0];
const neg = (v: Vec3): Vec3 => scale(v, -1);
/** The direction at an azimuth from the front round to the right, and a height. */
const aim = (azimuth: number, elevation = 0): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

/** Every rotation some of them make together. */
function groupOf(gens: readonly Mat3[]): Mat3[] {
  const all: Mat3[] = [IDENTITY3];
  for (let i = 0; i < all.length; i++) {
    for (const g of gens) {
      const m = mat3Mul(g, all[i]);
      if (!all.some((q) => mat3Equal(q, m, 1e-6))) all.push(m);
    }
  }
  return all;
}
/** The six rotations of a triangular prism whose sides look to 0°, 120° and 240°. */
export const PRISM_GROUP = groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(aim(0), Math.PI)]);

type Region = Grip['region'];
const grip = (name: string, label: string, group: string, axis: Vec3, region: Region, degrees: number, rank = 1): Grip => ({ name, label, group, axis, region, degrees, rank });

const SIDES = [
  { name: 'F', label: 'front', azimuth: 0 },
  { name: 'R', label: 'right', azimuth: 120 },
  { name: 'L', label: 'left', azimuth: 240 },
] as const;

const BLACK = '#17181b';
const PRISM_VIEWS: Spec['views'] = {
  corner: { dir: aim(38, 27), up: Y },
  face: { dir: aim(0), up: Y },
  edge: { dir: aim(60), up: Y },
};

// ----------------------------------------------------------------------------------------------------------- Pentahedra

interface Pentahedron {
  /** Radius of the balls the sides lie on, half the height, and radius of the ends. */
  readonly side: number;
  readonly half: number;
  readonly end: number;
  /** Heights of the level cuts, from the top. */
  readonly level: readonly number[];
  /** Cuts square to a side's axis, from outside inwards. */
  readonly deep: readonly ((n: Vec3) => Surf)[];
  /** Colours: top, bottom, front, right, left. */
  readonly colors: readonly string[];
  readonly look: Look;
}

/** The layers between cuts from the top: U, 2U, ... , the middle one E, ... 2D, D. */
function levelGrips(level: readonly number[], degrees: number): Grip[] {
  const n = level.length + 1;
  return Array.from({ length: n }, (_, i) => {
    const fromTop = 2 * i < n - 1;
    const middle = 2 * i === n - 1;
    const depth = fromTop ? i : n - 1 - i;
    const name = middle ? 'E' : `${depth ? depth + 1 : ''}${fromTop ? 'U' : 'D'}`;
    const region: [Surf, Side][] = [];
    if (i < n - 1) region.push([plane(Y, level[i]), 1]);
    if (i > 0) region.push([plane(Y, level[i - 1]), -1]);
    const where = fromTop ? 'top' : 'bottom';
    return grip(name, middle ? 'middle layer' : depth ? `layer ${depth + 1} from the ${where}` : `${where} layer`, 'Level layers', fromTop || middle ? (middle ? neg(Y) : Y) : neg(Y), region, degrees, 1);
  });
}
const byRow = (names: readonly string[]) => (a: Grip, b: Grip) => names.indexOf(a.name) - names.indexOf(b.name);

function pentahedron(p: Pentahedron, degrees = 120): Pick<Spec, 'body' | 'colors' | 'cuts' | 'grips' | 'group' | 'look' | 'views'> {
  const dome = (n: Vec3, high: number, r: number): Surf => (Number.isFinite(r) ? ball(scale(n, high - r), r) : plane(n, high));
  const body: Face[] = [
    { s: dome(Y, p.half, p.end), color: 0 },
    { s: dome(neg(Y), p.half, p.end), color: 1 },
    ...SIDES.map(({ azimuth }, i) => ({ s: dome(aim(azimuth), 1, p.side), color: 2 + i })),
  ];
  const cuts: Cut[] = [...p.level.map((y) => ({ s: plane(Y, y) }))];
  // A plane through the middle is one cut for both its sides.
  for (const { azimuth } of SIDES) for (const make of p.deep) cuts.push({ s: make(aim(azimuth)) });
  const sides = p.deep.flatMap((make, depth) =>
    SIDES.map(({ name, label, azimuth }) => {
      const n = aim(azimuth);
      const region: [Surf, Side][] = [[make(n), 1]];
      if (depth) region.push([p.deep[depth - 1](n), -1]);
      return grip(`${depth ? depth + 1 : ''}${name}`, depth ? `second ${label} layer` : `${label} side`, 'Sides', n, region, 180, 2 - depth);
    }),
  );
  const order = ['U', '2U', 'E', '2D', 'D'];
  return { body, colors: p.colors, cuts, grips: [...levelGrips(p.level, degrees).sort(byRow(order)), ...sides], group: PRISM_GROUP, look: p.look, views: PRISM_VIEWS };
}

const SMOOTH: Look = { plastic: BLACK, border: 0, corner: 0, round: 0.03, ridge: 0.035, inner: 0.045, skin: 'paint' };
const SHENGSHOU = ['#f7e81c', '#f1f0ea', '#1f55d6', '#35c04a', '#e2202b'];
const MF8 = ['#f0d800', '#7d3f9c', '#5fbdea', '#f6f6f4', '#f58220'];
const through = (d: number) => (n: Vec3) => plane(n, d);
/** The curved cut of the mf8 pentahedra: outside a ball whose middle lies far behind the axis. */
const curved = (cross: number) => (n: Vec3) => ball(scale(n, cross - 1.713), 1.713);
const MF8_LOOK: Look = { plastic: BLACK, border: 0.036, corner: 0.045, round: 0.022, ridge: 0.03 };

// ----------------------------------------------------------------------------------------------------- Pyramid towers

const T_FACES = [
  { name: 'F', label: 'front', n: aim(0, Math.asin(1 / 3) / D) },
  { name: 'R', label: 'right', n: aim(120, Math.asin(1 / 3) / D) },
  { name: 'L', label: 'left', n: aim(240, Math.asin(1 / 3) / D) },
  { name: 'D', label: 'bottom', n: neg(Y) },
] as const;
const T_GROUP = groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(T_FACES[0].n, 120 * D)]);

/** A domed cut whose top is at `top` on the axis. */
const capAt = (at1: number, bend: number) => (n: Vec3) => ball(scale(n, at1 + bend / 2 - 1 / bend), 1 / bend);
/** The middle cut of the even towers: steep beside the face centres, then outwards to the middles of the edges, where two of them meet. */
const NOSE: readonly P2[] = [[0, -0.3], [0.82, -0.33], [0.905, -0.4], [0.9, -0.6], [0.94, -0.67], [1.25, -0.884], [2, -1.4]];
const nose = (n: Vec3) => lathe(n, NOSE);

function tower(layers: 4 | 5 | 6 | 7, bend: number, cuts: readonly ((n: Vec3) => Surf)[]): Pick<Spec, 'body' | 'colors' | 'cuts' | 'grips' | 'group' | 'look' | 'views' | 'star'> {
  const even = layers % 2 === 0;
  return {
    body: T_FACES.map(({ n }, i) => ({ s: ball(scale(n, 1 - 1 / bend), 1 / bend), color: i })),
    colors: ['#3fce35', '#1f8fe0', '#ee1f26', '#f5df1a'],
    cuts: T_FACES.flatMap(({ n }) => cuts.map((make) => ({ s: make(n) }))),
    grips: cuts.flatMap((make, depth) =>
      T_FACES.map(({ name, label, n }) => {
        const region: [Surf, Side][] = [[make(n), 1]];
        if (depth) region.push([cuts[depth - 1](n), -1]);
        return grip(`${depth ? depth + 1 : ''}${name}`, depth ? `layer ${depth + 1} under the ${label} face` : `${label} face`, depth ? (depth === 1 ? 'Second layers' : 'Third layers') : 'Faces', n, region, 120, 3 - depth);
      }),
    ),
    group: T_GROUP,
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.024, ridge: 0.05, inner: layers > 5 ? 0.05 : 0.06, skin: 'paint' },
    views: {
      corner: { dir: aim(38, 17), up: Y },
      face: { dir: T_FACES[0].n, up: Y },
      edge: { dir: aim(60, 35.26), up: Y },
    },
    ...(even ? { star: { cuts: T_FACES.map((_, i) => (i + 1) * cuts.length - 1), depth: 0.028, color: '#e4e4e2' } } : {}),
  };
}

// -------------------------------------------------------------------------------------------------------- Star Barrel

/** Tips of the star; each is the middle of a side's layer. */
const TIPS = [
  { name: 'F', label: 'front' },
  { name: 'R', label: 'right' },
  { name: 'BR', label: 'back right' },
  { name: 'BL', label: 'back left' },
  { name: 'L', label: 'left' },
] as const;

/** A cylinder of radius 1 cut by the lines of a five-pointed star whose tips lie on the rim, and by two levels. `panels`: colours of the sides, the first to the right of the front tip. */
function starBarrel(half: number, level: number, ends: readonly [string, string], panels: readonly string[]): Pick<Spec, 'body' | 'colors' | 'cuts' | 'grips' | 'group' | 'look' | 'views' | 'ink' | 'shifts' | 'hidden' | 'slack'> {
  const lines = TIPS.map((_, i) => plane(aim(72 * i), Math.cos(72 * D)));
  return {
    body: [{ s: plane(Y, half), color: 0 }, { s: plane(neg(Y), half), color: 1 }, { s: cylinder([0, 0, 0], Y, 1), color: 2 }],
    colors: [...ends, ...panels],
    ink: panels.map((_, i) => ({ face: 2, color: 2 + i, sides: [[plane(aim(72 * i + 90)), 1], [plane(aim(72 * i + 162)), -1]] })),
    cuts: [...[level, -level].map((y) => ({ s: plane(Y, y) })), ...lines.map((s) => ({ s }))],
    grips: [...levelGrips([level, -level], 72).sort(byRow(['U', 'E', 'D'])), ...TIPS.map(({ name, label }, i) => grip(name, `${label} side`, 'Sides', aim(72 * i), [[lines[i], 1]], 90, 2))],
    group: groupOf([axisAngleMat3(Y, 72 * D), axisAngleMat3(aim(0), Math.PI)]),
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.03, ridge: 0.05, inner: 0.03, skin: 'paint' },
    views: { corner: { dir: aim(24, 30), up: Y }, face: { dir: Y, up: aim(180) }, edge: { dir: aim(0), up: Y } },
    shifts: true, hidden: true, slack: 0.03,
  };
}

// ------------------------------------------------------------------------------------------------------ Jumble Prisms

const S3 = Math.sqrt(3);
/** Corners of the prism with square sides: the upright edges stand at 0°, 120° and 240°. */
const corner = (azimuth: number, up: 1 | -1): Vec3 => add(scale(aim(azimuth), 1 / S3), scale(Y, up / 2));
const CORNERS = [
  { name: 'UF', label: 'top front corner', azimuth: 0, up: 1 },
  { name: 'UR', label: 'top right corner', azimuth: 120, up: 1 },
  { name: 'UL', label: 'top left corner', azimuth: 240, up: 1 },
  { name: 'DF', label: 'bottom front corner', azimuth: 0, up: -1 },
  { name: 'DR', label: 'bottom right corner', azimuth: 120, up: -1 },
  { name: 'DL', label: 'bottom left corner', azimuth: 240, up: -1 },
] as const;
/** The plane through the three corners next to one. */
function cornerCut(azimuth: number, up: 1 | -1): Extract<Surf, { kind: 'plane' }> {
  const n = normalize(add(aim(azimuth), scale(Y, (up * S3) / 2)));
  return { kind: 'plane', n, d: dot(n, corner(azimuth, up === 1 ? -1 : 1)) };
}
const ARC = 0.325;

function jumblePrism(colors: readonly string[]): Pick<Spec, 'body' | 'colors' | 'cuts' | 'grips' | 'group' | 'look' | 'views' | 'ink' | 'jumbles' | 'algorithms' | 'rounds' | 'scramble' | 'walk'> {
  const cuts = CORNERS.map(({ azimuth, up }) => cornerCut(azimuth, up));
  const walls = [60, 180, 300];
  return {
    body: [{ s: plane(Y, 0.5), color: 0 }, { s: plane(neg(Y), 0.5), color: 0 }, ...walls.map((a) => ({ s: plane(aim(a), 0.5 / S3), color: 0 }))],
    colors,
    cuts: cuts.map((s) => ({ s })),
    grips: CORNERS.map(({ name, label }, i) => grip(name, label, i < 3 ? 'Top corners' : 'Bottom corners', cuts[i].n, [[cuts[i], 1]], 0)),
    group: PRISM_GROUP,
    look: { plastic: BLACK, border: 0.026, corner: 0.03, round: 0.018, ridge: 0.028 },
    views: { corner: { dir: aim(18, 27), up: Y }, face: { dir: aim(60), up: Y }, edge: { dir: aim(0), up: Y } },
    // Each colour belongs to an upright edge; on the side next to it one colour bulges into the other in half a circle.
    ink: [
      ...[0, 1].flatMap((face) => [0, 120, 240].map((a, color): InkCell => ({ face, color, sides: [[plane(aim(a + 30)), 1], [plane(aim(a - 30)), 1]] }))),
      ...walls.flatMap((wall, i): InkCell[] => {
        const half = plane(aim(wall + 90));
        const arc = cylinder([0, 0, 0], aim(wall), ARC);
        const [low, high] = [i, (i + 1) % 3];
        return [{ face: 2 + i, color: high, sides: [[half, 1]] }, { face: 2 + i, color: high, sides: [[half, -1], [arc, -1]] }, { face: 2 + i, color: low, sides: [[half, -1], [arc, 1]] }];
      }),
    ],
    jumbles: true,
    algorithms: JUMBLE_PRISM_ALGORITHMS,
    rounds: 6,
    scramble: 0,
    walk: 24,
  };
}

// --------------------------------------------------------------------------------------------------------- Rhomdo Plus

const TILT = Math.asin(Math.sqrt(2 / 3)) / D;
export const RHOMDO = [
  { name: 'UF', label: 'upper front', n: aim(0, TILT), group: 'Upper rhombi' },
  { name: 'UR', label: 'upper right', n: aim(120, TILT), group: 'Upper rhombi' },
  { name: 'UL', label: 'upper left', n: aim(240, TILT), group: 'Upper rhombi' },
  { name: 'FL', label: 'front left', n: aim(-30), group: 'Trapezoids' },
  { name: 'FR', label: 'front right', n: aim(30), group: 'Trapezoids' },
  { name: 'R', label: 'right', n: aim(90), group: 'Trapezoids' },
  { name: 'BR', label: 'back right', n: aim(150), group: 'Trapezoids' },
  { name: 'BL', label: 'back left', n: aim(210), group: 'Trapezoids' },
  { name: 'L', label: 'left', n: aim(270), group: 'Trapezoids' },
  { name: 'DF', label: 'lower front', n: aim(0, -TILT), group: 'Lower rhombi' },
  { name: 'DR', label: 'lower right', n: aim(120, -TILT), group: 'Lower rhombi' },
  { name: 'DL', label: 'lower left', n: aim(240, -TILT), group: 'Lower rhombi' },
] as const;
export const RHOMDO_DEPTH = 0.683;

/**
 * The extra cuts of the Plus: every edge piece but those on the three short edges is split where a neighbour's cut goes
 * after one turn by arccos(1/3) or its supplement. One plane of each kind, carried to all like edges.
 */
export function rhomdoSplits(): Cut[] {
  const mirror = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];
  const like = (m: Mat3, flip: boolean) => (v: Vec3): Vec3 => mat3Vec(m, flip ? mirror(v) : v);
  const faceAt = (n: Vec3) => RHOMDO.findIndex((f) => dot(f.n, n) > 0.9999);
  // One plane between a rhombus and a trapezoid, one between two rhombi, one between two trapezoids along a long edge,
  // in the frame of tools/prisms/rhomdosplit.py (its x is our front left, its z our up).
  const normals: readonly Vec3[] = [
    [0.5, -7 / Math.sqrt(108), 4 / Math.sqrt(54)],
    [5 / 6, -5 / Math.sqrt(108), 1 / Math.sqrt(13.5)],
    [0.5, -Math.sqrt(1 / 12), Math.sqrt(2 / 3)],
  ];
  // Its trapezoid 0 at 30° there; azimuth a there is a - 30 here, for its rhombus 6 at 30 is our UF.
  const ours = ([x, y, z]: Vec3): Vec3 => {
    const r = Math.hypot(x, y);
    return normalize(add(scale(aim(Math.atan2(y, x) / D - 30), r), scale(Y, z)));
  };
  const theirs: readonly (readonly [Vec3, Vec3])[] = [
    [aim(0, TILT), aim(-30)],
    [aim(0, TILT), aim(240, TILT)],
    [aim(-30), aim(-90)],
  ];
  const out: Cut[] = [];
  normals.forEach((normal, k) => {
    for (const m of PRISM_GROUP) {
      for (const flip of [false, true]) {
        const go = like(m, flip);
        const n = go(ours(normal));
        const pair = theirs[k].map((v) => faceAt(go(v)));
        if (out.some((c) => c.s.kind === 'plane' && dot(c.s.n, n) > 0.9999)) continue;
        out.push({ s: plane(n, RHOMDO_DEPTH), within: pair.map((i): [number, Side] => [i, 1]) });
      }
    }
  });
  return out;
}

// ------------------------------------------------------------------------------------------------------------ the list

const PENTA_ABOUT = 'A triangular prism with five axes: the ends turn by 120°, the three sides by 180°. It never changes shape.';
const TOWER_ABOUT = "A domed tetrahedron whose four faces turn, like Jing's Pyraminx: the corners sit in three layers at once and never turn by themselves.";

function build(id: PrismId): Omit<Spec, 'id' | 'name'> {
  switch (id) {
    case 'shengshou-2-layer-pentahedron':
      return {
        ...pentahedron({ side: 3.3, half: 0.955, end: 40, level: [0], deep: [through(0)], colors: SHENGSHOU, look: SMOOTH }),
        kind: 'Pentahedron', meta: 'ShengShou · 2023', scramble: 16, example: '(U F) x 3',
        about: `${PENTA_ABOUT} Every cut goes through the middle, so a side turns with half of the puzzle. Shape and cuts are fitted to two photos.`,
      };
    case 'shengshou-3-layer-pentahedron':
      return {
        ...pentahedron({ side: 3.9, half: 1.24, end: 60, level: [0.5075, -0.5075], deep: [through(0)], colors: SHENGSHOU, look: SMOOTH }),
        kind: 'Pentahedron', meta: 'ShengShou', scramble: 22, example: "(U F E') x 2",
        about: `${PENTA_ABOUT} Three level layers, with the side cuts through the middle. Shape and cuts are fitted to two photos.`,
      };
    case 'shengshou-4-layer-pentahedron':
      return {
        ...pentahedron({ side: 4.3, half: 0.965, end: 35, level: [0.4935, 0, -0.4935], deep: [through(0.357), through(0)], colors: SHENGSHOU, look: SMOOTH }),
        kind: 'Pentahedron', meta: 'ShengShou · 77 mm · 2024', scramble: 30, example: "(2U F 2F U') x 2",
        about: `${PENTA_ABOUT} Four level layers and two layers on every side. Shape and cuts are fitted to three photos.`,
      };
    case 'mf8-pentahedron':
      return {
        ...pentahedron({ side: 1.95, half: 0.905, end: Infinity, level: [0.3025, -0.3025], deep: [curved(0.374)], colors: MF8, look: MF8_LOOK }),
        kind: 'Pentahedron', meta: 'mf8 · Daqing Bao · 2012', scramble: 22, example: "(U F E') x 2",
        about: `${PENTA_ABOUT} The side cuts are parts of balls that leave a small triangle in the middle of each end. Shape and cuts are fitted to three photos.`,
      };
    case 'mf8-5-layer-pentahedron':
      return {
        ...pentahedron({ side: 1.94, half: 1.081, end: 33, level: [0.9175, 0.303, -0.303, -0.9175], deep: [curved(0.3805)], colors: MF8, look: MF8_LOOK }),
        kind: 'Pentahedron', meta: 'mf8 · Daqing Bao', scramble: 28, example: "(2U F U' E) x 2",
        about: `${PENTA_ABOUT} Five level layers, the outer two thin. The curved side cuts meet in one point on each end. Shape and cuts are fitted to two photos.`,
      };
    case 'j2-triangular-prism':
      return {
        ...pentahedron({ side: Infinity, half: 0.934, end: Infinity, level: [0], deep: [through(0.3015)], colors: ['#f4f4f2', '#ffe100', '#c4152d', '#3a5fd0', '#35c56b'], look: { plastic: BLACK, border: 0.05, corner: 0.03, round: 0.04, ridge: 0.06 } }),
        views: { corner: { dir: aim(18, 38), up: Y }, face: { dir: Y, up: [0, 0, -1] }, edge: { dir: aim(60), up: Y } },
        kind: 'Triangular prism', meta: 'ZePuzzles · 5.6 cm', scramble: 18, example: '(U F) x 3',
        about: 'A flat triangular prism two layers deep. The halves turn by 120°, and each side turns by 180° with its two corners, front and back. It never changes shape. Shape and cuts are fitted to two photos.',
      };
    case 'jumble-prism-1':
      return {
        ...jumblePrism(['#ffee00', '#0a5fa8', '#ff2a24']),
        kind: 'Jumbling prism', meta: 'Oskar van Deventer & Bram Cohen · mf8 · 66 mm', example: 'UF2- UR- DR2+',
        about: 'Six corners turn, each cut off by the plane through its three neighbours. No corner has a turn that brings the shape back at once: it stops where its cuts line up with a neighbour, and those stops lie at odd angles. Eleven pieces show: two ends, three large triangles and six small ones.',
      };
    case 'jumble-prism-2':
      return {
        ...jumblePrism(['#f4f4f2', '#ff7a14', '#12c41c']),
        kind: 'Jumbling prism', meta: 'Oskar van Deventer & Bram Cohen · mf8 · 66 mm', example: 'UF2- UR- DR2+',
        about: 'The Jumble Prism I in other colours, with the same eleven pieces and the same mechanism. Six corners turn, and only by jumbling: they stop where their cuts line up with a neighbour, at odd angles.',
      };
    case 'shengshou-4-layer-pyramid-tower':
      return {
        ...tower(4, 0.145, [capAt(0.2305, 0.172), nose]),
        kind: 'Pyramid tower', meta: 'ShengShou · 9.3 cm · 92 g', scramble: 26, example: "(F R' 2F) x 2",
        about: `${TOWER_ABOUT} Four pieces an edge. The two inner layers leave a star open in the middle of each face, where the mechanism shows white. Dome and cuts are fitted to two photos.`,
      };
    case 'shengshou-5-layer-pyramid-tower':
      return {
        ...tower(5, 0.15, [capAt(0.3435, 0.176), capAt(-0.165, 0.285)]),
        kind: 'Pyramid tower', meta: 'ShengShou · 8 cm', scramble: 32, example: "(F R' 2F) x 2",
        about: `${TOWER_ABOUT} Five pieces an edge, and a triangle in the middle of each face. Dome and cuts are fitted to two photos.`,
      };
    case 'shengshou-6-layer-pyramid-tower':
      return {
        ...tower(6, 0.148, [capAt(0.325, 0.1546), capAt(0.0099, 0.4386), nose]),
        kind: 'Pyramid tower', meta: 'ShengShou · 9.3 cm · 147 g', scramble: 40, example: "(F 2R' 3F) x 2",
        about: `${TOWER_ABOUT} Six pieces an edge, with an open star in the middle of each face, where the mechanism shows white. Dome and cuts are fitted to two photos.`,
      };
    case 'shengshou-7-layer-pyramid-tower':
      return {
        ...tower(7, 0.165, [capAt(0.3424, 0.164), capAt(0.0717, 0.264), capAt(-0.217, 0.35)]),
        kind: 'Pyramid tower', meta: 'ShengShou · 10.2 cm · 142 g', scramble: 46, example: "(F 2R' 3F) x 2",
        about: `${TOWER_ABOUT} Seven pieces an edge, and a small triangle in the middle of each face. Dome and cuts are fitted to two photos.`,
      };
    case 'yj-star-barrel':
      return {
        ...starBarrel(1.005, 0.355, ['#eef0f6', '#f2dc14'], ['#3ddc28', '#1f86f0', '#12a7ad', '#f77a2a', '#e25ab4']),
        kind: 'Star barrel', meta: 'YongJun · 63 × 63 × 63 mm · 98 g', scramble: 34, example: "(F2 U R2 U') x 3",
        about: "A round prism as high as it is wide, cut along the lines of a five-pointed star. The three level layers turn by 72° and the five sides by 180°. A side also stops at 90°, where the barrel is out of shape: then the level layers and the sides next to it are blocked, and only one more side can do the same. Five more pieces lie hidden inside, the middles of the sides.",
      };
    case 'rhomdo-plus': {
      const cut = RHOMDO.map(({ n }) => plane(n, RHOMDO_DEPTH));
      return {
        body: RHOMDO.map(({ n }, i) => ({ s: plane(n, 1), color: i })),
        colors: ['#7c5cc4', '#f7e3b8', '#a9adb3', '#f0343c', '#8fd06a', '#f07ab4', '#f2c811', '#f5f6f8', '#8cc4f2', '#1f63c8', '#0c8f3f', '#ff7a12'],
        cuts: [...cut.map((s) => ({ s })), ...rhomdoSplits()],
        grips: RHOMDO.map(({ name, label, n, group }, i) => grip(name, `${label} ${group === 'Trapezoids' ? 'trapezoid' : 'rhombus'}`, group, n, [[cut[i], 1]], 180)),
        group: PRISM_GROUP,
        look: { plastic: BLACK, border: 0.025, corner: 0.026, round: 0.016, ridge: 0.026 },
        views: { corner: { dir: aim(20, 24), up: Y }, face: { dir: aim(0, TILT), up: Y }, edge: { dir: aim(0), up: Y } },
        jumbles: true, algorithms: RHOMDO_ALGORITHMS, rounds: 11, scramble: 12, walk: 32,
        kind: 'Jumbling dodecahedron', meta: 'Eric Vergo · mf8 · 9 cm', example: 'DR BL2- DR BL2+',
        about: "A dodecahedron of six rhombi and six trapezoids, Eric Vergo's Rhomdo, whose twelve faces all turn. Only the rhombi keep the shape, by a half turn; every other turn jumbles. The Plus splits most edge pieces once more, just where a neighbour's cut comes to lie after a turn of 70.5° or 109.5°.",
      };
    }
  }
}

const NAMES: Record<PrismId, string> = {
  'shengshou-2-layer-pentahedron': 'ShengShou 2-Layer Pentahedron',
  'shengshou-3-layer-pentahedron': 'ShengShou 3-Layer Pentahedron',
  'shengshou-4-layer-pentahedron': 'ShengShou 4-Layer Pentahedron',
  'mf8-pentahedron': 'mf8 Pentahedron',
  'mf8-5-layer-pentahedron': 'mf8 5-Layer Pentahedron',
  'j2-triangular-prism': 'J2 Triangular Prism',
  'jumble-prism-1': 'Jumble Prism I',
  'jumble-prism-2': 'Jumble Prism II',
  'shengshou-4-layer-pyramid-tower': 'ShengShou 4-Layer Pyramid Tower',
  'shengshou-5-layer-pyramid-tower': 'ShengShou 5-Layer Pyramid Tower',
  'shengshou-6-layer-pyramid-tower': 'ShengShou 6-Layer Pyramid Tower',
  'shengshou-7-layer-pyramid-tower': 'ShengShou 7-Layer Pyramid Tower',
  'rhomdo-plus': 'mf8 Rhomdo Plus',
  'yj-star-barrel': 'YJ Star Barrel',
};

export function specOf(id: PrismId): Spec {
  return { id, name: NAMES[id], ...build(id) };
}
