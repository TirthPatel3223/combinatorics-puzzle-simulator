/**
 * The cube and its eight turning corners.
 *
 * Axes: x to the right (R), y up (U), z to the front (F). It is a Skewb: four planes through the centre,
 * each square to a body diagonal, cut it into 8 corners and 6 centres. A corner turns the half of the
 * cube that holds it by a third of a revolution about the diagonal through it.
 *
 * The corners come in two tetrads (the signs of a vertex multiply to +1 or -1). The four whose product is
 * -1 are the GEARED corners: each carries a six-tooth gear that spins as its diagonal is turned.
 * A turn about a diagonal is the same relative motion whichever of its two halves is held, so turning
 * either end clockwise makes the geared corner on that diagonal turn the same way.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Vec } from '../puzzle/vec';

export interface Corner {
  /** Named by its three faces, e.g. UFR. */
  readonly name: string;
  /** Signs of the cube vertex. */
  readonly vertex: Vec3;
  /** The geared corner of a diagonal: the tetrad whose signs multiply to -1. */
  readonly geared: boolean;
  /** 0-3: the body diagonal (opposite corners share it). */
  readonly diagonal: number;
}

function corner(name: string): Corner {
  const vertex: Vec3 = [name[2] === 'R' ? 1 : -1, name[0] === 'U' ? 1 : -1, name[1] === 'F' ? 1 : -1];
  const s = Math.sign(vertex[0]);
  return {
    name,
    vertex,
    geared: vertex[0] * vertex[1] * vertex[2] < 0,
    diagonal: (vertex[1] * s > 0 ? 0 : 2) + (vertex[2] * s > 0 ? 0 : 1),
  };
}

export const CORNERS: readonly Corner[] = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'].map(corner);

/** The geared corner on each diagonal. */
export const GEARED_CORNER: readonly number[] = [0, 1, 2, 3].map((d) =>
  CORNERS.findIndex((c) => c.geared && c.diagonal === d),
);

/** +1 clockwise, -1 counter-clockwise, both seen from outside the turning corner. */
export type TurnDir = 1 | -1;

export interface Move {
  readonly corner: number;
  readonly dir: TurnDir;
}

export const invertMove = (m: Move): Move => ({ ...m, dir: m.dir > 0 ? -1 : 1 });

/** Right-handed angle of a move about the outward vertex of its corner (clockwise is negative). */
export const moveAngle = (m: Move): number => (-m.dir * 2 * Math.PI) / 3;

const round = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;

/** [clockwise, counter-clockwise] rotation matrix of every corner: all are signed permutations. */
const ROTATIONS: readonly (readonly [Mat3, Mat3])[] = CORNERS.map((c) => [
  round(axisAngleMat3(c.vertex, (-2 * Math.PI) / 3)),
  round(axisAngleMat3(c.vertex, (2 * Math.PI) / 3)),
]);

export const moveRotation = (m: Move): Mat3 => ROTATIONS[m.corner][m.dir > 0 ? 0 : 1];

/** Is the point on the turning corner's side of the cut through the centre? */
export const inHalf = (p: Vec3, corner: number): boolean => dot(CORNERS[corner].vertex, p) > 0;

/** Where a turn takes the point p (which must be in the turning half). */
export const turnPoint = (p: Vec3, move: Move): Vec3 => mat3Vec(moveRotation(move), p);
