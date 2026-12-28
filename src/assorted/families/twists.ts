/** 3x3x3s in twisted towers, Eitan's stickered ones and MFJS's metal DNA cubes, and a Windmill Cube with round cuts. */

import { type Mat3, type Vec3, axisAngleMat3, mat3Vec, normalize, scale } from '../../puzzle/vec';
import { CUBE, D, type Draft, FACES, type Family, PLAIN, STICKERS, X, Y, Z, aim, cutsOf, groupOf, layers, neg } from '../kit';
import type { Face, Grip, Look, Side, Spec } from '../spec';
import { type Surf, ball, plane, twist } from '../surface';

/**
 * What the photos settled. `layer`: from the mechanism's centre to every cut, the tower being 2 high; `turn`: of the upright
 * cuts against the tower's top, in degrees; `up`: the mechanism's centre above the tower's middle. Curvy Windmill: the
 * cuts are balls, `layer` deep and of the radius `round`.
 */
export const TWISTS = {
  'eitans-twist-cube': { layer: 0.34, turn: 0, up: 0 },
  'eitans-fishertwist-cube': { layer: 0.35, turn: 45, up: 0 },
  'mfjs-dna-3x3': { layer: 0.335, turn: 0, up: 0.22 },
  'mfjs-fisher-dna-cube': { layer: 0.335, turn: 45, up: 0.215 },
  'mfjs-windmill-dna-cube': { layer: 0.335, turn: 30, up: 0.21 },
};
export const CURVY = { layer: 0.3, round: 2.4 };

/** The layers of a 3x3x3 whose mechanism is turned by m in its body, and its cuts. */
function mechanism(m: Mat3, make: (n: Vec3) => Surf): Pick<Spec, 'cuts' | 'grips'> {
  // A ball stands round the layer that it cuts off, so that layer is inside it; a plane has it on its outer side.
  const side = (s: Surf, i: Side): Side => (s.kind === 'ball' ? (-i as Side) : i);
  const grips = layers((n) => make(mat3Vec(m, n))).map((g): Grip => ({ ...g, axis: normalize(mat3Vec(m, g.axis)), region: g.region.map(([s, i]) => [s, side(s, i)] as const) }));
  return { cuts: cutsOf(...FACES.map(({ n }) => make(mat3Vec(m, n)))), grips };
}

type Shape = Pick<Draft, 'body' | 'cuts' | 'grips' | 'group' | 'offset' | 'views' | 'scramble' | 'shifts' | 'kind' | 'example'>;
/** The tower twisted by a quarter turn; `colors` tells the colour of its top, its bottom and its four sides, each beginning at the bottom on the right, in front, on the left and behind. */
function tower({ layer, turn, up }: (typeof TWISTS)['mfjs-dna-3x3'], colors: readonly number[]): Shape {
  const sides = [[X, Z], [Z, neg(X)], [neg(X), neg(Z)], [neg(Z), X]] as const;
  return {
    kind: '3x3x3', example: "R U R' U'", shifts: true, scramble: 25,
    body: [{ s: plane(Y, 1 - up), color: colors[0] }, { s: plane(neg(Y), 1 + up), color: colors[1] }, ...sides.map(([x, z], i): Face => ({ s: twist(x, z, -up), color: colors[2 + i] }))],
    ...mechanism(axisAngleMat3(Y, turn * D), (n) => plane(n, layer)),
    group: groupOf([axisAngleMat3(Y, 90 * D), ...(up || turn % 45 ? [] : [axisAngleMat3(X, 180 * D)])]),
    ...(up ? { offset: [0, up, 0] as Vec3 } : {}),
    views: { corner: { dir: aim(38, 32), up: Y }, face: { dir: aim(45), up: Y }, edge: { dir: Z, up: Y } },
  };
}

const EITAN = ['#f07a35', '#d3202c', '#1586d8', '#f4f4f1', '#1f9a45', '#d9d21c'];
const eitans = (id: 'eitans-twist-cube' | 'eitans-fishertwist-cube', name: string, about: string): Draft => ({
  name, meta: "Eitan Cher · Calvin's Puzzle", about, ...tower(TWISTS[id], [0, 1, 2, 3, 4, 5]), colors: EITAN, look: { ...STICKERS, border: 0.056 },
});

/** Solved by shape alone. */
const dna = (id: 'mfjs-dna-3x3' | 'mfjs-fisher-dna-cube' | 'mfjs-windmill-dna-cube', name: string, about: string, color: string, fade?: Look['fade']): Draft => ({
  name, meta: 'MoYu · MFJS', about: `${about} Its layers are of three thicknesses, so all pieces differ and every turn of a side changes the shape. In one ${fade ? 'run of colours' : 'colour'}: it is solved by shape${fade ? ' and shade' : ''}.`,
  ...tower(TWISTS[id], [0, 0, 0, 0, 0, 0]), colors: [color], look: { ...PLAIN, round: 0.022, ridge: 0.035, through: true, metal: true, ...(fade ? { fade } : {}) },
});

/** From the thick layer at the bottom to the thin one on top. */
const SUNRISE = (up: number): Look['fade'] => ([[-1, '#8fd3ec'], [-0.62, '#d9c6ea'], [-0.2, '#ee3fae'], [0.3, '#f02c98'], [0.62, '#f2b39a'], [1, '#ead27c']] as const).map(([y, c]) => [y - up, c] as const);

/** The mechanism of an Axis Cube: turned by 60 degrees about the diagonal through the upper front left corner. */
const AXIS = axisAngleMat3(normalize([-1, 1, 1]), 60 * D);
const curvyWindmill = (): Draft => ({
  ...CUBE,
  name: 'Curvy Windmill Cube', kind: '3x3x3', meta: 'LanLan · Troy Robinson', example: "R U R' U'", shifts: true, scramble: 25,
  about: 'An Axis Cube with round cuts, invented as the Spax Cube: a 3×3×3 turned by 60 degrees about a diagonal of the cube, each of its cuts a part of a ball. The six middles are alike, and there are two kinds of corners and two of edges. Every turn changes the shape.',
  colors: ['#e01b1b', '#f07a1c', '#f0dc12', '#f6f6f3', '#1c50d8', '#1ea64a'],
  group: groupOf([axisAngleMat3(normalize([-1, 1, 1]), 120 * D), axisAngleMat3(normalize([1, 1, 0]), 180 * D)]),
  ...mechanism(AXIS, (n) => ball(scale(n, CURVY.layer + CURVY.round), CURVY.round)),
  look: { ...STICKERS, border: 0.056 },
});

export const TWISTED: Family = {
  'eitans-twist-cube': () => eitans('eitans-twist-cube', "Eitan's Twist Cube", 'A 3×3×3 twisted by a quarter turn between top and bottom, with coloured stickers. Every turn of a side changes the shape.'),
  'eitans-fishertwist-cube': () => eitans('eitans-fishertwist-cube', "Eitan's FisherTwist Cube", 'A Fisher Cube twisted by a quarter turn between top and bottom: the upright cuts run at 45 degrees to the sides. Every turn of a side changes the shape.'),
  'lanlan-curvy-windmill-cube': curvyWindmill,
  'mfjs-dna-3x3': () => dna('mfjs-dna-3x3', 'DNA 3×3', 'A metal-coated 3×3×3 twisted by a quarter turn, its mechanism above the middle.', '#e8409f', SUNRISE(TWISTS['mfjs-dna-3x3'].up)),
  'mfjs-fisher-dna-cube': () => dna('mfjs-fisher-dna-cube', 'Fisher DNA Cube', 'A metal-coated Fisher Cube twisted by a quarter turn: the upright cuts run at 45 degrees to the sides, and the mechanism sits above the middle.', '#1c7fe0'),
  'mfjs-windmill-dna-cube': () => dna('mfjs-windmill-dna-cube', 'Windmill DNA Cube', 'A metal-coated Windmill Cube twisted by a quarter turn: the upright cuts run at 30 degrees to the sides, and the mechanism sits above the middle.', '#e0202a'),
};
