/**
 * The cube, its six face layers, its eight turning corners and their two depths.
 *
 * Axes: x to the right (R), y up (U), z to the front (F). A face turn is a quarter turn of the layer
 * beyond its face plane. A corner turn is a third of a revolution about the body diagonal through the
 * corner, carrying what is inside its tip sphere (short) or its deep sphere (long).
 */

import { type Mat3, type Vec3, axisAngleMat3, distance, dot, mat3Vec, normalize, scale } from '../puzzle/vec';
import { DEEP_RADIUS, FACE_PLANE, type FaceId, SPHERE_CENTRE, TIP_RADIUS } from './config';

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
  /** Centre of the corner's two cut spheres. */
  readonly centre: Vec3;
}

function corner(name: string): Corner {
  const vertex: Vec3 = [name[2] === 'R' ? 1 : -1, name[0] === 'U' ? 1 : -1, name[1] === 'F' ? 1 : -1];
  return { name, vertex, centre: scale(vertex, SPHERE_CENTRE) };
}

export const CORNERS: readonly Corner[] = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'].map(corner);

export type Depth = 'tip' | 'deep';
export const DEPTH_RADIUS: Readonly<Record<Depth, number>> = { tip: TIP_RADIUS, deep: DEEP_RADIUS };

/** +1 clockwise, -1 counter-clockwise, both seen from outside the turning face or corner. */
export type TurnDir = 1 | -1;

export type Move =
  | { readonly kind: 'face'; readonly face: FaceId; readonly dir: TurnDir }
  | { readonly kind: 'corner'; readonly corner: number; readonly depth: Depth; readonly dir: TurnDir };

export const invertMove = (m: Move): Move => ({ ...m, dir: m.dir > 0 ? -1 : 1 } as Move);

/** The outward axis a move turns about (a face normal or a corner's vertex direction). */
export const moveAxis = (m: Move): Vec3 =>
  m.kind === 'face' ? FACE_NORMAL[m.face] : normalize(CORNERS[m.corner].vertex);

/** Right-handed angle of a move about its outward axis (clockwise is negative). */
export const moveAngle = (m: Move): number => (-m.dir * 2 * Math.PI) / (m.kind === 'face' ? 4 : 3);

const round = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;

/** The rotation of a move, exact: every turn maps the grid onto itself. */
export const moveRotation = (m: Move): Mat3 => round(axisAngleMat3(moveAxis(m), moveAngle(m)));

/** The place a move carries a point. */
export const turnPoint = (p: Vec3, m: Move): Vec3 => mat3Vec(moveRotation(m), p);

/** Is the point inside the part that the move turns? */
export function inRegion(p: Vec3, m: Move): boolean {
  if (m.kind === 'face') return dot(FACE_NORMAL[m.face], p) > FACE_PLANE;
  return distance(p, CORNERS[m.corner].centre) < DEPTH_RADIUS[m.depth];
}

/** The 12 face and 32 corner turns (both directions, both corner depths). */
export const ALL_MOVES: readonly Move[] = [
  ...(['U', 'D', 'F', 'B', 'R', 'L'] as const).flatMap((face) =>
    ([1, -1] as const).map((dir): Move => ({ kind: 'face', face, dir })),
  ),
  ...CORNERS.flatMap((_, corner) =>
    (['tip', 'deep'] as const).flatMap((depth) =>
      ([1, -1] as const).map((dir): Move => ({ kind: 'corner', corner, depth, dir })),
    ),
  ),
];
