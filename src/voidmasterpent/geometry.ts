/**
 * The frame, the twelve faces and the 60 rotations are the other dodecahedra's (src/gigaminx/geometry:
 * U on top, F in front, R to its right); the cuts and moves are this puzzle's.
 *
 * Along every axis the two planes n·x = ±CUT make three layers. A move turns one of them about a face's
 * axis by k fifths, clockwise seen from outside that face:
 *
 *   R    {R, layer 0}   the face's layer (n·x > CUT): more than half of the puzzle less the middle
 *   2R   {R, layer 1}   the middle layer (|n·x| < CUT), a slice
 *
 * The opposite face's layer is its own face turn. 2R is also 2L' for L the face opposite to R.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Vec } from '../puzzle/vec';
import { FACES, FACE_COUNT, GROUP, groupIndex } from '../gigaminx/geometry';
import { CUT } from './config';

export {
  type Face,
  FACES,
  FACE_COUNT,
  FACE_NAMES,
  GROUP,
  GROUP_SIZE,
  MUL,
  SOLID_HALFSPACES,
  adjacent,
  faceIndex,
  faceOfPoint,
  groupIndex,
  opposite,
} from '../gigaminx/geometry';

export interface Move {
  readonly face: number;
  /** Clockwise fifths seen from outside the face: -2, -1, 1 or 2. */
  readonly k: number;
  /** 0 the face's layer, 1 the middle layer of its axis. */
  readonly layer: number;
}

export const invertMove = (m: Move): Move => ({ ...m, k: -m.k });

/** Right-handed angle about the face's outward normal that the carried pieces turn by. */
export const moveAngle = (m: Move): number => (-m.k * 2 * Math.PI) / 5;

/** Which layer of face f's axis holds a point: 0 face f's, 1 the middle, 2 the opposite face's. */
export function slabOf(p: Vec3, f: number, cut: number = CUT): number {
  const t = dot(FACES[f].n, p);
  return t > cut ? 0 : t > -cut ? 1 : 2;
}

/** TURN[f][k + 2]: the group element that turns by k clockwise fifths about face f (k = 0 is identity). */
const TURN: readonly (readonly number[])[] = Array.from({ length: FACE_COUNT }, (_, f) =>
  [-2, -1, 0, 1, 2].map((k) => groupIndex(axisAngleMat3(FACES[f].n, (-k * 2 * Math.PI) / 5))),
);

/** Group element applied to the pieces a move carries. */
export const moveElement = (m: Move): number => TURN[m.face][m.k + 2];

/** The matrix of that element. */
export const moveRotation = (m: Move): Mat3 => GROUP[moveElement(m)];

/** Does the move carry a piece whose representative point is p? */
export const carries = (p: Vec3, m: Pick<Move, 'face' | 'layer'>): boolean => slabOf(p, m.face) === m.layer;

export const turnPoint = (p: Vec3, m: Move): Vec3 => mat3Vec(moveRotation(m), p);
