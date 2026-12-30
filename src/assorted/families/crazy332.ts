/**
 * Lee's (JuMo's) Crazy 3×3×2s in other bodies: a mirror block in one colour and a ghost cube in six. Both turn like the DianSheng Crazy
 * 3×3×2 (crazy.ts): the two circles are one block, which goes with the layer that holds the glued corner.
 * Sizes are fitted to the shop's photos by tools/twisted/fit_crazy.py: docs/twisted-mirrors.md.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, length, mat3Transpose, mat3Vec, normalize } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, BLUE, CUBE, CUBE_VIEWS, D, FACES, GREEN, ORANGE, RED, WHITE, X, Y, YELLOW, Z, at, cutsOf, grip, groupOf, neg } from '../kit';
import type { Cut, Grip, Spec } from '../spec';
import { cylinder, plane } from '../surface';

/**
 * Lengths in halves of the body's width. `cut`: from the middle of the mechanism to its upright cuts; `r`: radius of the circles;
 * `middle`: the mechanism's middle seen from the body's; `half`: half the body along right, up and front. `tilt`: the mechanism's
 * rotation in the body, an axis times radians; `askew`: how far the lower layer has to turn before its cuts meet the others, in degrees.
 */
export const CRAZY_332 = {
  mirror: { cut: 0.263, r: 0.596, middle: [0.119, -0.09, -0.055] as readonly number[], half: [1, 0.663, 1.01] as readonly number[] },
  ghost: { cut: 0.247, r: 0.578, middle: [0.06, -0.08, 0.029] as readonly number[], tilt: [0.2536, 0.0173, -0.4019] as readonly number[], askew: -21 },
};
const vec = (v: readonly number[]): Vec3 => [v[0], v[1], v[2]];
const ONE: readonly Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
const walls = FACES.filter(({ n }) => !n[1]);

/** The turns of a 3×3×2: its big layers, its sides by halves, and the two slices through the middle. */
const turns = (c: number): Grip[] => [
  ...FACES.filter(({ n }) => n[1]).map(({ name, label, n }) => grip(name, `${label} layer`, 'Big layers', n, [[plane(n, 0), 1]], 90, 2)),
  ...walls.map(({ name, label, n }) => grip(name, `${label} side`, 'Sides', n, [[plane(n, c), 1]], 180, 2)),
  ...([['M', 'left', X], ['S', 'front', Z]] as const).map(([name, side, n]) => ({
    ...grip(name, `middle slice, turning like the ${side}`, 'Slices', name === 'S' ? n : neg(n), [[plane(n, c), -1], [plane(neg(n), c), -1]], 90, 1),
    slice: true,
  })),
];
/** The even 3×3×2 with the same cuts: it decides what is in a layer. */
const plain = (cuts: readonly Cut[]): NonNullable<Spec['under']> => ({
  body: FACES.map(({ n }, i) => ({ s: plane(n, n[1] ? 2 / 3 : 1), color: i })),
  cuts,
  group: groupOf([axisAngleMat3(Y, 90 * D)]),
});
/** What parts the two circles: a slice on end, then half a turn of a big layer. */
const PARTING = ["M U2 M'", "M' U2 M", "S U2 S'", "S' U2 S", "M D2 M'", "M' D2 M", "S D2 S'", "S' D2 S"];

const mirror = (): Draft => {
  const { cut, r, middle, half } = CRAZY_332.mirror;
  const cuts = cutsOf(plane(Y, 0), ...walls.map(({ n }) => plane(n, cut)), cylinder([0, 0, 0], Y, r));
  const m = vec(middle);
  return {
    ...CUBE,
    name: 'Lee Mirror Crazy 3×3×2', kind: 'Crazy mirror cube', meta: 'Lee · JuMo · 7.1 × 7.1 × 5.75 cm', example: "M U2 M'",
    about: 'A 3×3×2 in one colour whose layers all differ in thickness, with a circle through both big faces. The circles always go with the layer that holds one glued corner. With a middle slice turned up by a quarter, the top can still make half a turn: that parts the two circles. Only the shape tells when it is solved.',
    body: FACES.map(({ n }) => ({ s: plane(n, Math.abs(dot(n, vec(half))) - dot(n, m)), color: 0 })),
    colors: ['#d9a53a'],
    offset: m,
    group: ONE,
    cuts,
    grips: turns(cut),
    under: plain(cuts),
    carry: { corner: at('DBL'), still: 'all' },
    look: { plastic: BLACK, border: 0.04, corner: 0.03, round: 0.024, ridge: 0.036 },
    shifts: true, scramble: 30, phrases: PARTING, rounds: 8,
    views: CUBE_VIEWS,
  };
};

const ghost = (): Draft => {
  const { cut, r, middle, tilt, askew } = CRAZY_332.ghost;
  const t = vec(tilt);
  // From the body to the mechanism, whose axis stands upright here.
  const back = mat3Transpose(length(t) > 1e-9 ? axisAngleMat3(normalize(t), length(t)) : ONE[0]);
  const m = vec(middle);
  const own = (v: Vec3): Vec3 => mat3Vec(back, v);
  const lean = axisAngleMat3(Y, askew * D);
  const [level, circle] = [0, 1];
  const cuts: Cut[] = [
    { s: plane(Y, 0) },
    { s: cylinder([0, 0, 0], Y, r) },
    ...walls.map(({ n }): Cut => ({ s: plane(n, cut), within: [[level, 1]] })),
    ...walls.map(({ n }): Cut => ({ s: plane(n, cut), within: [[level, -1], [circle, -1]] })),
    ...walls.map(({ n }): Cut => ({ s: plane(mat3Vec(lean, n), cut), within: [[level, -1], [circle, 1]] })),
  ];
  const [name, degrees] = ['d', Math.abs(askew)];
  const view = (dir: Vec3, up: Vec3) => ({ dir: own(dir), up: own(up) });
  return {
    name: 'Lee Ghost Crazy 3×3×2', kind: 'Crazy ghost cube', meta: 'Lee · JuMo · 8 cm', example: `d${askew < 0 ? '' : "'"} R U R`,
    about: `A cube in six colours round a crazy 3×3×2 that is tilted and stands off its middle. The outer parts of the lower layer are turned away from the rest, so at first only the big layers move: turn the lower one by ${degrees}° (d) and all cuts line up. The two circles go with the upper layer, which holds one glued corner. The pieces all differ, so the shape tells where each belongs.`,
    body: FACES.map(({ n }, i) => ({ s: plane(own(n), 1 - dot(n, m)), color: i })),
    colors: [WHITE, YELLOW, ORANGE, RED, GREEN, BLUE],
    offset: own(m),
    group: ONE,
    cuts,
    grips: [...turns(cut), { ...grip(name, `bottom layer by ${degrees}°`, 'Line up', neg(Y), [[plane(Y, 0), -1]], degrees, 0), cycle: 360 / gcd(360, degrees) }],
    under: plain(cuts),
    carry: { corner: at('UBL'), still: 'all' },
    look: { plastic: BLACK, border: 0.035, corner: 0.025, round: 0.022, ridge: 0.036 },
    shifts: true, scramble: 30, phrases: PARTING, rounds: 8,
    tips: true,
    opening: askew < 0 ? 'd' : "d'",
    views: { corner: view(CUBE_VIEWS.corner.dir, Y), face: view(Z, Y), edge: view(CUBE_VIEWS.edge.dir, Y) },
  };
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const CRAZY_BODIES: Family = { 'lee-mirror-crazy-3x3x2': mirror, 'lee-ghost-crazy-3x3x2': ghost };
