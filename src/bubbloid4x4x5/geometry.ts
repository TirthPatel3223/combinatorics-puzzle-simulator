/**
 * The box, its eight turning corners and their rotations.
 *
 * Axes: x to the right (R), y up (U, the long axis), z to the front (F). A corner turns a third of a
 * revolution about the diagonal of its own S-cube, and carries everything inside the ball of radius
 * 2+√2 around the box vertex. The four top corners share one S-cube, so they turn about the four
 * diagonals through its centre (0, ½, 0); the bottom four share the cube centred at (0, -½, 0).
 */

import { type Mat3, type Vec3, axisAngleMat3, distance, mat3Vec, sub, add } from '../puzzle/vec';
import { A, CUT_RADIUS, type FaceId, H } from './config';

export const HALF: Vec3 = [A, H, A];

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
  readonly sign: Vec3;
  /** Box vertex: the centre of the corner's cut sphere. */
  readonly vertex: Vec3;
  /** A point of the turning axis: the centre of the corner's S-cube. */
  readonly origin: Vec3;
}

function corner(name: string): Corner {
  const sign: Vec3 = [name[2] === 'R' ? 1 : -1, name[0] === 'U' ? 1 : -1, name[1] === 'F' ? 1 : -1];
  return {
    name,
    sign,
    vertex: [sign[0] * A, sign[1] * H, sign[2] * A],
    origin: [0, sign[1] / 2, 0],
  };
}

export const CORNERS: readonly Corner[] = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'].map(corner);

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
  round(axisAngleMat3(c.sign, (-2 * Math.PI) / 3)),
  round(axisAngleMat3(c.sign, (2 * Math.PI) / 3)),
]);

export const moveRotation = (m: Move): Mat3 => ROTATIONS[m.corner][m.dir > 0 ? 0 : 1];

/** An affine placement x -> m x + t. */
export interface Pose {
  readonly m: Mat3;
  readonly t: Vec3;
}

/** Is the point inside the part that turning `corner` carries? */
export const inCorner = (p: Vec3, c: number): boolean => distance(p, CORNERS[c].vertex) < CUT_RADIUS;

/** Where a turn takes the point p (which must be inside the turning ball). */
export function turnPoint(p: Vec3, move: Move): Vec3 {
  const o = CORNERS[move.corner].origin;
  return add(mat3Vec(moveRotation(move), sub(p, o)), o);
}
