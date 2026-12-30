/** Oskar van Deventer's Sloppy Cube: a 3x3x3 whose six layers turn about axes that do not quite meet at right angles. */

import { type Vec3, dot, mat3Vec, normalize } from '../../puzzle/vec';
import { SLOPPY_ALGORITHMS } from '../algorithms';
import { CUBE, CUBE_GROUP, type Family, STICKERS, grip } from '../kit';
import type { Grip } from '../spec';
import { plane } from '../surface';

/**
 * Six half-axes that three-fold turns about (-1, -1, 1) and half turns lay on each other. Nine of the twelve neighbouring pairs are
 * 87° apart; that leaves no choice but these two numbers. The other three pairs come to 99.8°, opposite ones to 170.7°.
 * Measured with tools/sloppy/axes.py: the six directions one by one, then together.
 */
const [A, B] = [0.03002466, 0.08535171];
const AXES: ReadonlyArray<readonly [name: string, label: string, n: Vec3]> = [
  ['U', 'top', [-A, 1, -B]],
  ['D', 'bottom', [-B, -1, -A]],
  ['F', 'front', [A, -B, 1]],
  ['B', 'back', [B, -A, -1]],
  ['R', 'right', [1, B, A]],
  ['L', 'left', [-1, A, B]],
];
const RAYS = AXES.map(([, , n]) => normalize(n));
/** The cuts are flat, a third of the way out as on any 3x3x3. */
const DEPTH = 1 / 3;

export const SLOPPY: Family = {
  'oskar-sloppy-3x3x3': () => ({
    ...CUBE,
    name: 'Sloppy 3×3×3',
    kind: 'Jumbling 3×3×3',
    meta: 'Oskar van Deventer · 60 mm',
    about: 'Its axes meet at 87° instead of 90°, so no turn ever quite lines up: every layer has only jumbling stops. The cube form of the Melty D, made by Calvin’s Puzzle.',
    cuts: RAYS.map((n) => ({ s: plane(n, DEPTH) })),
    grips: AXES.map(([name, label], i): Grip => grip(name, `${label} layer`, 'Faces', RAYS[i], [[plane(RAYS[i], DEPTH), 1]], 0)),
    group: CUBE_GROUP.filter((g) => RAYS.every((r) => RAYS.some((q) => dot(mat3Vec(g, r), q) > 1 - 1e-9))),
    look: { ...STICKERS, border: 0.045, corner: 0.03 },
    jumbles: true,
    scramble: 0,
    algorithms: SLOPPY_ALGORITHMS,
    rounds: 7,
    walk: 24,
    example: 'U2- L2- D2+ L- U2+ L2- D2-',
  }),
};
