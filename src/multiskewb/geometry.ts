/**
 * The cube, its eight turning corners and what a turn does.
 *
 * Axes: x to the right (R), y up (U), z to the front (F). A corner turns a third of a revolution about
 * the body diagonal through it, carrying the layer beyond its cut: on the shell the part past the
 * plane, and with it the part of the inner ball inside the corner's cone.
 */

import { type Mat3, type Vec3, axisAngleMat3, mat3Vec } from '../puzzle/vec';
import type { FaceId } from './config';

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
  /** Signs of the cube vertex. */
  readonly vertex: Vec3;
}

function corner(name: string): Corner {
  return { name, vertex: [name[2] === 'R' ? 1 : -1, name[0] === 'U' ? 1 : -1, name[1] === 'F' ? 1 : -1] };
}

export const CORNERS: readonly Corner[] = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'].map(corner);

/** The corner whose vertex is `v` (signs ±1). */
export const cornerAt = (v: Vec3): number =>
  CORNERS.findIndex((c) => c.vertex[0] * v[0] > 0 && c.vertex[1] * v[1] > 0 && c.vertex[2] * v[2] > 0);

/** +1 clockwise, -1 counter-clockwise, both seen from outside the turning corner. */
export type TurnDir = 1 | -1;

export interface Move {
  readonly corner: number;
  readonly dir: TurnDir;
}

export const invertMove = (m: Move): Move => ({ corner: m.corner, dir: m.dir > 0 ? -1 : 1 });

/** Right-handed angle of a move about the outward diagonal of its corner (clockwise is negative). */
export const moveAngle = (m: Move): number => (-m.dir * 2 * Math.PI) / 3;

const round = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;

/** [clockwise, counter-clockwise] rotation matrix of every corner: all are signed permutations. */
const ROTATIONS: readonly (readonly [Mat3, Mat3])[] = CORNERS.map((c) => [
  round(axisAngleMat3(c.vertex, (-2 * Math.PI) / 3)),
  round(axisAngleMat3(c.vertex, (2 * Math.PI) / 3)),
]);

export const moveRotation = (m: Move): Mat3 => ROTATIONS[m.corner][m.dir > 0 ? 0 : 1];

/** Where a turn takes the point p (which must be inside the turning layer). */
export const turnPoint = (p: Vec3, move: Move): Vec3 => mat3Vec(moveRotation(move), p);
