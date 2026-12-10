/**
 * The cube, its eight turning corners and their three turn depths.
 *
 * Axes: x to the right (R), y up (U), z to the front (F). A corner turns a third of a revolution about
 * the body diagonal through it. With s = (corner's vertex)·p, which runs from 3 at that vertex to -3
 * at the opposite one, the cuts are at s = CUT, 0 and -CUT:
 *
 *   tip    s > CUT       the outer layer of the corner            (written ufr)
 *   slice  0 < s < CUT   the thin layer under it, on its own      (written 2UFR)
 *   half   s > 0         both: the cut through the centre, the plain Skewb turn  (written UFR)
 *
 * The other two layers of a diagonal are the opposite corner's slice and tip.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Vec } from '../puzzle/vec';
import { CUT } from './config';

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

export type Depth = 'half' | 'slice' | 'tip';
export const DEPTHS: readonly Depth[] = ['half', 'slice', 'tip'];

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

/** Is the point inside the layer(s) that turning `corner` to `depth` carries? */
export function inPart(p: Vec3, c: number, depth: Depth): boolean {
  const s = dot(CORNERS[c].vertex, p);
  return depth === 'tip' ? s > CUT : depth === 'half' ? s > 0 : s > 0 && s < CUT;
}

/** Where a turn takes the point p (which must be inside the turning layers). */
export const turnPoint = (p: Vec3, move: Move): Vec3 => mat3Vec(moveRotation(move), p);
