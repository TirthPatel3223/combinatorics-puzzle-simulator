/**
 * AJ's prisms and pyramids: cuboid and cube mechanisms inside bodies that are not boxes. A cubie is 2/3, and lengths
 * below are written in cubies where they were measured so. How every number was read off photos is told in
 * docs/aj-prisms-and-pyramids.md.
 */

import { type Vec3, add, dot, normalize, scale } from '../puzzle/vec';
import type { GridModId } from './ids';
import { type Cuts, type Draft, STRAIGHT, type Views, X, Y, Z, cube, gripsOf, look, neg, plain, turned } from './kit';
import type { Block, Face, Grip, Look, Triple } from './spec';
import { plane } from './surface';

/** One cubie of the mechanism. */
const U = 2 / 3;

const black = (border: number, corner = 0.03): Look => ({ plastic: '#17181b', border, corner, inner: corner, round: 0.022 });
const white = (border: number, corner = 0.03): Look => ({ plastic: '#e4e4e0', border, corner, inner: corner, round: 0.022 });

// ---------------------------------------------------------------------------------------------------------- prisms
//
// A prism stands on the long diagonal of the grid. Its sides are square to the lines through two edges of a cube.

const AXIS = normalize([1, 1, 1]);
const M: readonly Vec3[] = [[1, -1, 0], [0, 1, -1], [-1, 0, 1]];
/** The three sides of a triangular prism, counter-clockwise seen from its upper end. */
const THREE: readonly Vec3[] = M;
/** The six sides of a hexagonal prism, in the same order. */
const HEXAGON: readonly Vec3[] = [M[0], neg(M[2]), M[1], neg(M[0]), M[2], neg(M[1])];

/** A direction as seen with the prism upright: `turn` degrees round from the first side, `high` degrees up. */
function around(front: Vec3, turn: number, high: number): Vec3 {
  const d = turned(AXIS, turn, normalize(front));
  const [c, s] = [Math.cos((high * Math.PI) / 180), Math.sin((high * Math.PI) / 180)];
  return add(scale(d, c), scale(AXIS, s));
}
const upright = (front: Vec3, turn: number, high: number, edge = 60): Views => ({
  corner: { dir: around(front, turn, high), up: AXIS },
  face: { dir: normalize(front), up: AXIS },
  edge: { dir: around(front, edge, 8), up: AXIS },
});

interface Prism {
  readonly sides: readonly Vec3[];
  /** From the middle to a side, and to an end, in cubies. */
  readonly radius: number;
  readonly half: number;
  /** The middle of the body, in cubies from the middle of the mechanism. */
  readonly middle?: Triple;
  /** One colour for each side, then the upper end and the lower. */
  readonly colors: readonly string[];
}

function prismBody({ sides, radius, half, middle = [0, 0, 0] }: Prism): Face[] {
  const at = scale(middle, U);
  const face = (n: Vec3, d: number, color: number): Face => ({ s: plane(n, d * U + dot(normalize(n), at)), color });
  return [...sides.map((n, i) => face(n, radius, i)), face(AXIS, half, sides.length), face(neg(AXIS), half, sides.length + 1)];
}

/** A cuboid of so many layers from left to right, bottom to top and back to front, in a prism. */
function prismOf(layers: Triple, prism: Prism, skin: Look, about: string, views: Views): Draft {
  const cuts = layers.map((n) => Array.from({ length: n - 1 }, (_, i) => (i - (n - 2) / 2) * U)) as unknown as Cuts;
  // A layer whose section is a square turns a quarter at a time, one whose section is not turns half round.
  const degrees = [0, 1, 2].map((k) => (layers[(k + 1) % 3] === layers[(k + 2) % 3] ? 90 : 180)) as unknown as Triple;
  return {
    ...plain(STRAIGHT, cuts, { degrees }),
    meta: 'AJ',
    about,
    bodies: [{ faces: prismBody(prism) }],
    colors: prism.colors,
    middle: scale(prism.middle ?? [0, 0, 0], U),
    look: skin,
    views,
    example: '[R, U]',
    source: PHOTOS,
  };
}

const PHOTOS = 'Modelled on photos of the puzzle; the sources are in the notes of this project.';

const SHIFTS = 'Most turns change the shape.';

const C = { red: '#c4202b', orange: '#f07c1f', yellow: '#efd21f', green: '#2f9e44', blue: '#1f63c4', purple: '#6d3aa8', maroon: '#8e1b3c', gray: '#7d746a', pink: '#dd8fb4', brown: '#c97152', white: '#ecebe6' };

/** Tower Triangle Prism: a 2×2×3. The third side is unseen; red is a guess. */
export const TOWER: Prism = { sides: THREE.map(neg), radius: 1.677, half: 1.45, middle: [-0.02, 0.148, -0.1], colors: [C.blue, C.yellow, C.red, C.green, C.orange] };
/** Triangle Domino: a 2×3×3. */
export const DOMINO: Prism = { sides: THREE, radius: 1.207, half: 1.19, middle: [0, 0.154, -0.167], colors: [C.green, C.orange, C.purple, C.yellow, C.blue] };
/** Triangular Prism: a 3×3×3. The colour of the lower end is a guess. */
export const TRIANGLE: Prism = { sides: THREE.map(neg), radius: Math.SQRT2, half: 1.47, colors: [C.red, C.orange, C.yellow, C.green, C.blue] };
/** Master Triangular Prism: a 4×4×4, its colours as in a video of it. */
export const MASTER_TRIANGLE: Prism = { sides: THREE.map(neg), radius: 3 / Math.SQRT2, half: 2.25, colors: [C.orange, C.red, C.yellow, C.blue, C.green] };
/** Master Hexagonal Prism: a 4×4×4 (the white end up). */
export const HEX: Prism = { sides: HEXAGON, radius: 3 / Math.SQRT2, half: 2.14, colors: [C.green, C.purple, C.red, C.blue, C.pink, C.brown, C.white, C.yellow] };
/** Master Hexagonal Prism III: the same, as long as the long diagonal of the cube inside. */
export const HEX_III: Prism = { sides: HEXAGON, radius: 3 / Math.SQRT2, half: 2 * Math.sqrt(3), colors: [C.green, C.gray, C.maroon, C.orange, C.purple, C.red, C.yellow, C.blue] };

// --------------------------------------------------------------------------------------------------- Domino Pyramid

/**
 * A 3×3×2 whose two layers lie level in a square pyramid, its grid at 45° to the edges of the base. In cubies: the base
 * is 4.42 wide and flush with the bottom of the mechanism, and the tip stands 3.16 above it.
 */
export const PYRAMID = { half: 2.21, tall: 3.16 };

function dominoPyramid(): Draft {
  const a = PYRAMID.half * U;
  const tip = (PYRAMID.tall - 1) * U;
  const cuts: Cuts = [[-U / 2, U / 2], [0], [-U / 2, U / 2]];
  // The sides face the four corners of the grid: front right, back right, back left, front left.
  const sides = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([x, z]) => {
    const out: Vec3 = [x * Math.SQRT1_2, 0, z * Math.SQRT1_2];
    return normalize([out[0] * PYRAMID.tall, PYRAMID.half, out[2] * PYRAMID.tall]);
  });
  const faces: Face[] = sides.map((n, color) => ({ s: plane(n, n[1] * tip), color }));
  faces.push({ s: plane(neg(Y), U), color: 4 });
  const front = look(45, 0);
  return {
    ...plain(STRAIGHT, cuts, { degrees: [180, 90, 180] }),
    meta: 'AJ Lu',
    about: `A 3×3×2 in a square pyramid, its grid turned 45° to the base. The two level layers turn by quarters and keep the shape; the sides turn half round and do not. Built from a LanLan 2×3×3, ${Math.round((2 * a / U) * 19)} mm along the base.`,
    bodies: [{ faces }],
    colors: ['#f58220', '#1478c0', '#e86aa8', '#35b558', '#f0d021'],
    middle: [0, (tip - U) / 2, 0],
    look: black(0.045),
    views: {
      corner: { dir: look(24, 26), up: Y },
      face: { dir: normalize(add(front, scale(Y, PYRAMID.half / PYRAMID.tall))), up: Y },
      edge: { dir: look(0, 12), up: Y },
    },
    example: 'R U F U\'',
    source: PHOTOS,
  };
}

// -------------------------------------------------------------------------------------------------------- AJ Pyramid

/**
 * AJ's tetrahedron on the mechanism of the Duo Axis Cube, a 3×3×5: every cell of a 3×3×3 is halved along one of the
 * three axes. Here each cell is named by its place (0, 1, 2 along x, y, z) with the axis that halves it; '-' for one
 * that is whole. The centres of the x axis are halved, so its thin layers can turn; those of y and z are whole.
 */
const HALVED: Readonly<Record<string, 'x' | 'y' | 'z' | '-'>> = {
  '000': 'x', '001': 'x', '002': 'y', '010': 'z', '011': 'x', '012': 'z', '020': 'z', '021': 'x', '022': 'x',
  '100': 'y', '101': '-', '102': 'z', '110': '-', '112': '-', '120': 'y', '121': '-', '122': 'y',
  '200': 'x', '201': 'y', '202': 'x', '210': 'x', '211': 'x', '212': 'z', '220': 'z', '221': 'y', '222': 'z',
};
/** The cuts of the 3×3 core at ±1/3 and those of the thin layers at ±2/3. */
const LEVELS = [-Infinity, -U, -U / 2, U / 2, U, Infinity];

function halves(): Block[] {
  // The fine layers of each third, and where its halves meet.
  const whole: readonly (readonly [number, number])[] = [[0, 2], [2, 3], [3, 5]];
  const split: Readonly<Record<number, number>> = { 0: 1, 2: 4 };
  return Object.entries(HALVED).flatMap(([cell, axis]): Block[] => {
    const at = [...cell].map(Number);
    let boxes: (readonly [number, number])[][] = [at.map((c) => whole[c])];
    const k = 'xyz'.indexOf(axis);
    // A centre is halved along its own axis, into a piece that shows and one that is buried.
    if (k >= 0 && split[at[k]] !== undefined) {
      const [lo, hi] = whole[at[k]];
      boxes = [[lo, split[at[k]]], [split[at[k]], hi]].map((part) => boxes[0].map((span, i) => (i === k ? (part as [number, number]) : span)));
    }
    return boxes.map((b): Block => ({ lo: b.map(([l]) => LEVELS[l]) as unknown as Triple, hi: b.map(([, h]) => LEVELS[h]) as unknown as Triple, body: 0 }));
  });
}

/** The four vertices of the tetrahedron, seen from its middle. Each side lies opposite one of them. */
const TIPS: readonly Vec3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
/** From the middle to a side: the cuts at 1/3 and 2/3 then fall where the photos show them. */
export const TETRA_SIDE = 5 / 3 / Math.sqrt(3);

function ajPyramid(): Draft {
  const core: Cuts = [[-U / 2, U / 2], [-U / 2, U / 2], [-U / 2, U / 2]];
  const thin = (name: string, label: string, lo: number, hi: number, axis: Vec3): Grip => ({ name, label, group: 'Thin layers', k: 0, lo, hi, axis, degrees: 90 });
  const tip = normalize(TIPS[0]);
  // Standing on the green side, the edge between the orange and the yellow side to the front.
  const front = normalize([2, -1, -1]);
  return {
    axes: STRAIGHT,
    cuts: [[-U, -U / 2, U / 2, U], core[1], core[2]],
    blocks: halves(),
    grips: [
      ...gripsOf(STRAIGHT, core),
      thin('1R', 'outer half of the right layer', U, Infinity, X),
      thin('2R', 'inner half of the right layer', U / 2, U, X),
      thin('1L', 'outer half of the left layer', -Infinity, -U, neg(X)),
      thin('2L', 'inner half of the left layer', -U, -U / 2, neg(X)),
    ],
    meta: 'AJ Lu',
    about: 'A tetrahedron on the mechanism of the Duo Axis Cube, a 3×3×5: every cell of a 3×3 is halved, one way or another. All faces of the 3×3 turn at any time; a half of the right or left layer turns only when all nine cells of that side are halved across it. Most turns change the shape.',
    // Orange, yellow, blue and green, each opposite one of the tips.
    bodies: [{ faces: [3, 2, 1, 0].map((v, color): Face => ({ s: plane(neg(TIPS[v]), TETRA_SIDE), color })) }],
    colors: ['#ff8c1a', '#e8df1e', '#1450c8', '#1fae2c'],
    look: black(0.048),
    views: {
      corner: { dir: add(scale(turned(tip, 14, front), 0.95), scale(tip, 0.31)), up: tip },
      face: { dir: normalize(neg(TIPS[3])), up: tip },
      edge: { dir: X, up: normalize(add(Y, Z)) },
    },
    example: '[R, U]',
    source: PHOTOS,
  };
}

// ---------------------------------------------------------------------------------------------------------------- all

const TALL = 'It stands on the long diagonal of the grid, so every cut runs slantwise across its faces.';

export const AJ = {
  'aj-tower-triangle-prism': () => prismOf([3, 2, 2], TOWER, black(0.045), `A 2×2×3 in a triangular prism. ${TALL} The layers of the long axis turn by quarters, the others half round. ${SHIFTS}`, upright(TOWER.sides[2], 30, 30)),
  'aj-triangle-domino': () => prismOf([2, 3, 3], DOMINO, white(0.04), `A 3×3×2 in a flat triangular prism. ${TALL} The two 3×3 layers turn by quarters, the others half round. ${SHIFTS}`, upright(DOMINO.sides[0], 34, 40)),
  'aj-triangular-prism': () => prismOf([3, 3, 3], TRIANGLE, white(0.04), `A 3×3 in a triangular prism. ${TALL} Every layer always turns. ${SHIFTS}`, upright(TRIANGLE.sides[0], 34, 30)),
  'aj-master-triangular-prism': () => {
    const draft = prismOf([4, 4, 4], MASTER_TRIANGLE, white(0.04), `A 4×4 in a triangular prism. ${TALL} Every layer always turns. ${SHIFTS}`, upright(MASTER_TRIANGLE.sides[0], 34, 30));
    return { ...draft, ...plain(STRAIGHT, cube(4, U)), example: '[2R, U]' };
  },
  'aj-master-hexagonal-prism': () => {
    const draft = prismOf([4, 4, 4], HEX, black(0.042), `A 4×4 in a six-sided prism, the long diagonal of the cube upright. Every layer always turns. ${SHIFTS}`, upright(HEX.sides[0], 30, 24, 30));
    return { ...draft, ...plain(STRAIGHT, cube(4, U)), example: '[2R, U]' };
  },
  'aj-master-hexagonal-prism-iii': () => {
    const draft = prismOf([4, 4, 4], HEX_III, white(0.042), `The longer Master Hexagonal Prism: as long as the long diagonal of the 4×4 inside, so that each end shows only four pieces. Every layer always turns. ${SHIFTS}`, upright(HEX_III.sides[0], 30, 24, 30));
    return { ...draft, ...plain(STRAIGHT, cube(4, U)), example: '[2R, U]' };
  },
  'aj-domino-pyramid': dominoPyramid,
  'aj-pyramid': ajPyramid,
} satisfies Partial<Record<GridModId, () => Draft>>;
