/**
 * The 12 turning axes and the cut spheres of the AJ Clover Mastermorphix Plus.
 *
 * The tetrahedron has its vertices on four alternate corners of the cube [-1, 1]^3, so its six edges
 * lie across the cube's six faces. Beside each edge, on each of its two faces, is one disc: everything
 * inside a sphere centred on that disc's axis. The four corners are in no disc and never move, so a
 * face is known by the colour of its corners, and a disc by two of them: `GR` is the disc on the green
 * face beside the red one.
 */

import { generateGroup } from '../puzzle/group';
import { type Mat3, type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';
import { AXIS_TILT, CENTER_DIST, CUT_RADIUS } from './config';

/**
 * Green, blue, yellow, red. Seen from outside, green, red, yellow run clockwise round their corner, as
 * on the photos.
 */
export const FACE_NAMES = ['G', 'B', 'Y', 'R'] as const;
export type FaceName = (typeof FACE_NAMES)[number];
export const FACE_WORDS: Readonly<Record<FaceName, string>> = { G: 'green', B: 'blue', Y: 'yellow', R: 'red' };

const FACE_SIGNS: readonly Vec3[] = [
  [1, -1, 1],
  [-1, 1, 1],
  [-1, -1, -1],
  [1, 1, -1],
];
export const FACE_NORMAL: readonly Vec3[] = FACE_SIGNS.map(normalize);
/** The four tetrahedron vertices (cube corners), vertex k is opposite face k. */
export const TET_VERTICES: readonly Vec3[] = FACE_SIGNS.map((n) => scale(n, -1));

/** The (face, neighbouring face) pair of every axis. */
export const AXIS_FACES: readonly (readonly [number, number])[] = FACE_NAMES.flatMap((_, f) =>
  FACE_NAMES.flatMap((__, g) => (g === f ? [] : [[f, g] as const])),
);
export const AXIS_NAMES: readonly string[] = AXIS_FACES.map(([f, g]) => FACE_NAMES[f] + FACE_NAMES[g]);
export const AXIS_COUNT = AXIS_FACES.length; // 12

/** The face's sign vector, stretched along the coordinate its edge with the other face lies on. */
export const AXES: readonly Vec3[] = AXIS_FACES.map(([f, g]) =>
  normalize(FACE_SIGNS[f].map((v, k) => (v === FACE_SIGNS[g][k] ? v * AXIS_TILT : v)) as unknown as Vec3),
);

/** Cosine between neighbouring axes: 7/11, 50.48°. */
export const NEIGHBOUR_COS = dot(AXES[0], AXES[1]);

/** The 3 axes nearest to each axis: the other two of its face, and the one across its edge. */
export const NEIGHBOURS: readonly (readonly number[])[] = AXES.map((a, i) =>
  AXES.flatMap((b, j) => (i !== j && Math.abs(dot(a, b) - NEIGHBOUR_COS) < 1e-9 ? [j] : [])),
);

export interface CutSphere {
  /** Unit vector from the puzzle centre to the sphere's centre. */
  readonly axis: Vec3;
  readonly center: Vec3;
  readonly radius: number;
}
const sphere = (axis: Vec3): CutSphere => ({ axis, center: scale(axis, CENTER_DIST), radius: CUT_RADIUS });

/**
 * The two spheres that cut the ends off the lens where discs i and j overlap: the ones as far from both
 * axes as the axes are from each other. The first lies on the side of `axes[i] x axes[j]`.
 *
 * On a face one of the two is the face's third disc; the other, and both of an edge's, are the cuts the
 * Plus adds. They make all 18 lenses alike, so a lens turned into another's place is cut the same way.
 */
export function lensEnds(i: number, j: number): readonly [Vec3, Vec3] {
  const b = add(AXES[i], AXES[j]);
  const w = cross(AXES[i], AXES[j]);
  const along = scale(b, NEIGHBOUR_COS / (1 + NEIGHBOUR_COS));
  const side = scale(w, Math.sqrt(1 - dot(along, along)) / length(w));
  return [add(along, side), sub(along, side)];
}

/** The 12 disc spheres (index = axis), then the 24 extra lens cuts of the Plus. Only the first 12 turn. */
export const CUT_SPHERES: readonly CutSphere[] = (() => {
  const out = AXES.map(sphere);
  for (let i = 0; i < AXIS_COUNT; i++) {
    for (const j of NEIGHBOURS[i]) {
      if (j < i) continue;
      for (const e of lensEnds(i, j)) if (out.every((s) => length(sub(s.axis, e)) > 1e-6)) out.push(sphere(e));
    }
  }
  return out;
})();

/** Index in CUT_SPHERES of the sphere on the unit vector `axis`. */
export function sphereOn(axis: Vec3): number {
  const k = CUT_SPHERES.findIndex((s) => length(sub(s.axis, axis)) < 1e-6);
  if (k < 0) throw new Error('No cut sphere on that axis');
  return k;
}

const R180X: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, -1];
/** 120° about (1,1,1): x -> y -> z -> x. */
const R120: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];

/** The 12 proper rotations of the tetrahedron. */
export const TETRA_ROTATIONS: readonly Mat3[] = generateGroup([R180X, R120]).elements;
