/**
 * Calvin's wheel cubes: eight corners that turn on ball-shaped cuts, and on every face a round wheel. The cuts of the four
 * corners cross a wheel, and the same four again halfway between, so after an eighth of a turn the corners turn again.
 * On the Tornado and the Lantern some neighbouring parts of the wheels are one piece.
 */

import { type Mat3, type Vec3, axisAngleMat3, mat3Vec, scale } from '../../puzzle/vec';
import { type Draft, type Family, CORNERS, CUBE, D, FACES, STICKERS, at, grip, keptBy, word } from '../kit';
import type { Cut } from '../spec';
import { type Surf, ball, cone, gap } from '../surface';

/** A corner's ball: its centre lies this far along each axis, and it just touches its neighbours. */
export const STAR_BALL = 0.85;
/** The rim of a wheel, on a cone from the middle of the cube so that no two wheels meet. */
export const RIM = 0.985;
const rim = (n: Vec3): Surf => cone(n, Math.atan(RIM) / D);
const cornerBall = (c: string): Surf => ball(scale(at(c), STAR_BALL), STAR_BALL);

/** The eight balls across a face's wheel by the direction of their middles, in steps of 45 degrees clockwise from `zero`, the way up on the face. */
const FRAMES = FACES.map(({ name, n }) => ({ name, n, zero: (name === 'U' ? [0, 0, -1] : name === 'D' ? [0, 0, 1] : [0, 1, 0]) as Vec3 }));
const spin = (n: Vec3, k: number): Mat3 => axisAngleMat3(n, -k * 45 * D);

/** Which of a wheel's parts are glued: for a step `k` ball k + `by` does not cut what is inside ball k. */
export type Glue = Partial<Record<(typeof FACES)[number]['name'], ReadonlyArray<readonly [k: number, by: 1 | -1]>>>;

function wheelCuts(glue: Glue): Cut[] {
  const rims: Cut[] = FRAMES.map(({ n }) => ({ s: rim(n) }));
  const balls: Cut[] = [];
  FRAMES.forEach(({ name, n, zero }, f) => {
    const middle = (k: number): Vec3 => {
      const v = mat3Vec(spin(n, k), zero);
      return [STAR_BALL * (n[0] + Math.SQRT2 * v[0]), STAR_BALL * (n[1] + Math.SQRT2 * v[1]), STAR_BALL * (n[2] + Math.SQRT2 * v[2])];
    };
    const own = Array.from({ length: 8 }, (_, k) => ball(middle(k), STAR_BALL));
    const held = glue[name] ?? [];
    own.forEach((s, k) => {
      const over = held.filter(([j, by]) => (j + by + 8) % 8 === k).map(([j]) => own[j]);
      balls.push({ s, within: [[f, -1]], ...(over.length ? { where: (p: Vec3) => !over.some((q) => gap(q, p) < 0) } : {}) });
    });
  });
  // Outside the wheels every corner has its ball once.
  const outside = (p: Vec3) => FRAMES.every(({ n }) => gap(rim(n), p) > 0);
  return [...rims, ...balls, ...CORNERS.map((c): Cut => ({ s: cornerBall(c), where: outside }))];
}

const wheelCube = (d: Pick<Draft, 'name' | 'meta' | 'about' | 'example'> & Partial<Draft>, glue: Glue): Draft => ({
  ...CUBE, kind: 'Wheel cube', cuts: wheelCuts(glue), group: keptBy(CUBE.group, wheelCuts(glue)), look: { ...STICKERS, border: 0.042, corner: 0.03 }, crumb: 6e-4, scramble: 40,
  grips: [
    ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[cornerBall(c), -1]], 120, 2)),
    ...FACES.map(({ name, label, n }) => grip(name, `${label} wheel`, 'Wheels', n, [[rim(n), -1]], 45, 1)),
  ],
  ...d,
});

/** Two triangles across from each other hang on the petal before them. */
const TORNADO: Glue = Object.fromEntries(FACES.map(({ name }) => [name, [[1, -1], [5, -1]]]));
/** Two leaves on each upright face, towards the faces beside it. */
const LANTERN: Glue = Object.fromEntries(['F', 'B', 'R', 'L'].map((name) => [name, [[2, 1], [2, -1], [6, 1], [6, -1]]]));

export const WHEELS: Family = {
  'tornado-wheel-cube': () => wheelCube({ name: 'Tornado Wheel Cube', meta: 'Calvin’s Puzzle', bandaged: true, example: "UFR U2 UFR'", about: 'On every wheel two of the small triangles are joined to a petal. Turned by an odd number of eighths, such a pair lies across the cut of a corner and holds it: line the circles up before a corner turns.' }, TORNADO),
  'lantern-wheel-cube': () => wheelCube({ name: 'Lantern Wheel Cube', meta: 'Calvin’s Puzzle', bandaged: true, example: "F R UFR", about: 'Four of the wheels carry two whole leaves. In the solved cube every leaf lies across the cuts of two corners, so at first only the wheels turn: an eighth of a turn frees a corner.' }, LANTERN),
  'multi-star-wheel-cube': () => wheelCube({ name: 'Multi-Star Wheel Cube', meta: 'Calvin’s Puzzle', example: "UFR U UFR'", about: 'Eight corners turn, and so does a wheel on every face. A wheel stops every 45 degrees, and in every one of its places the corners are free.' }, {}),
};
