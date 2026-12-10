/**
 * The 12 turning axes and 24 cut spheres of the LanLan Master Clover Cube.
 *
 * Puzzle frame (Western BOY: +x = R red, +y = U white, +z = F green, cube [-1, 1]^3).
 * Axes: UF, UR, UB, UL, FR, FL, BR, BL, DF, DR, DB, DL.
 *
 * A "cut" is one sphere: cut index = layer * 12 + axis, with layer 0 the shallow (outer) layer and
 * layer 1 the deep one. Turning a cut turns everything inside its sphere, so a deep turn carries
 * the shallow layer along (like a wide turn on a big cube).
 */

import { generateGroup } from '../puzzle/group';
import { type Mat3, type Vec3, dot, scale } from '../puzzle/vec';
import { BIG_RADIUS, CENTER_DIST, SMALL_RADIUS } from './config';

export const FACE_NAMES = ['F', 'B', 'U', 'D', 'R', 'L'] as const;
export type FaceName = (typeof FACE_NAMES)[number];

export const FACE_NORMAL: readonly Vec3[] = [
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
];

export const AXIS_NAMES = [
  'UF', 'UR', 'UB', 'UL',
  'FR', 'FL', 'BR', 'BL',
  'DF', 'DR', 'DB', 'DL',
] as const;
export type AxisName = (typeof AXIS_NAMES)[number];
export const AXIS_COUNT = AXIS_NAMES.length; // 12

const S = Math.SQRT1_2;

export const AXES: readonly Vec3[] = [
  [0, S, S], [S, S, 0], [0, S, -S], [-S, S, 0],
  [S, 0, S], [-S, 0, S], [S, 0, -S], [-S, 0, -S],
  [0, -S, S], [S, -S, 0], [0, -S, -S], [-S, -S, 0],
];

/** 0 = shallow (outer) layer, 1 = deep layer. */
export type Layer = 0 | 1;
export const LAYERS: readonly Layer[] = [0, 1];
export const LAYER_RADIUS: readonly number[] = [SMALL_RADIUS, BIG_RADIUS];
export const CUT_COUNT = AXIS_COUNT * 2; // 24

export const cutIndex = (axis: number, layer: Layer): number => layer * AXIS_COUNT + axis;
export const cutAxis = (cut: number): number => cut % AXIS_COUNT;
export const cutLayer = (cut: number): Layer => (cut < AXIS_COUNT ? 0 : 1);

export interface CutSphere {
  readonly center: Vec3;
  readonly radius: number;
}

export const CUT_SPHERES: readonly CutSphere[] = Array.from({ length: CUT_COUNT }, (_, k) => ({
  center: scale(AXES[cutAxis(k)], CENTER_DIST),
  radius: LAYER_RADIUS[cutLayer(k)],
}));

const R90X: Mat3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const R90Y: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];

/** The 24 proper cube rotations. */
export const CUBE_ROTATIONS: readonly Mat3[] = generateGroup([R90X, R90Y]).elements;

/** The 4 axes at 60° to each axis: the edges that share a face and a corner with it. */
export const NEIGHBOURS: readonly (readonly number[])[] = AXES.map((a, i) =>
  AXES.map((b, j) => (i !== j && dot(a, b) > 0.35 ? j : -1)).filter((j) => j >= 0),
);

/** Index of the axis closest to v. */
export function findAxis(v: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < AXIS_COUNT; i++) {
    const d = dot(v, AXES[i]);
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  }
  return best;
}
