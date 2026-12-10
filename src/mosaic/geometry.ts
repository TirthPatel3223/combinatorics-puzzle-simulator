/**
 * The cube, its eight turning corners and their two turn depths.
 *
 * Axes: x to the right (R), y up (U), z to the front (F). A corner turns a third of a revolution about
 * the body diagonal through it. A tip turn carries what is inside the shallow sphere around the
 * corner, a deep turn what is inside the deep one.
 */

import { type Mat3, type Vec3, axisAngleMat3, distance, mat3Vec } from '../puzzle/vec';
import { DEEP_RADIUS, type FaceId, TIP_RADIUS } from './config';

export const FACE_NORMAL: Readonly<Record<FaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

/** The face whose outward normal is (nearly) `n`. */
export function faceOfNormal(n: Vec3): FaceId {
  if (n[1] > 0.5) return 'U';
  if (n[1] < -0.5) return 'D';
  if (n[2] > 0.5) return 'F';
  if (n[2] < -0.5) return 'B';
  return n[0] > 0 ? 'R' : 'L';
}

export interface Corner {
  /** Named by its three faces, e.g. UFR. */
  readonly name: string;
  /** Signs of the cube vertex, which is also the centre of the corner's cut spheres. */
  readonly vertex: Vec3;
}

function corner(name: string): Corner {
  return { name, vertex: [name[2] === 'R' ? 1 : -1, name[0] === 'U' ? 1 : -1, name[1] === 'F' ? 1 : -1] };
}

export const CORNERS: readonly Corner[] = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'].map(corner);

export type Depth = 'tip' | 'deep';
export const DEPTH_RADIUS: Readonly<Record<Depth, number>> = { tip: TIP_RADIUS, deep: DEEP_RADIUS };

/** +1 clockwise, -1 counter-clockwise, both seen from outside the turning corner. */
export type TurnDir = 1 | -1;

export interface Move {
  readonly corner: number;
  readonly depth: Depth;
  readonly dir: TurnDir;
}

export const invertMove = (m: Move): Move => ({ ...m, dir: m.dir > 0 ? -1 : 1 });

/** Right-handed angle of a move about the outward diagonal of its corner (clockwise is negative). */
export const moveAngle = (m: Move): number => (-m.dir * 2 * Math.PI) / 3;

const round = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;

/** [clockwise, counter-clockwise] rotation matrix of every corner: all are signed permutations. */
const ROTATIONS: readonly (readonly [Mat3, Mat3])[] = CORNERS.map((c) => [
  round(axisAngleMat3(c.vertex, (-2 * Math.PI) / 3)),
  round(axisAngleMat3(c.vertex, (2 * Math.PI) / 3)),
]);

export const moveRotation = (m: Move): Mat3 => ROTATIONS[m.corner][m.dir > 0 ? 0 : 1];

/** Is the point inside the part that turning `corner` to `depth` carries? */
export const inPart = (p: Vec3, c: number, depth: Depth): boolean =>
  distance(p, CORNERS[c].vertex) < DEPTH_RADIUS[depth];

/** Where a turn takes the point p (which must be inside the turning sphere). */
export const turnPoint = (p: Vec3, move: Move): Vec3 => mat3Vec(moveRotation(move), p);
