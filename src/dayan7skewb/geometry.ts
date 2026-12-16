/**
 * The cube, its eight turning corners and their turn depths.
 *
 * Axes: x to the right (R), y up (U), z to the front (F). A corner turns a third of a revolution about
 * the body diagonal through it. With s = (corner's vertex)·p, which runs from 3 at that vertex to -3
 * at the opposite one, the cuts are at s = TIP, COMPY, 0, -COMPY and -TIP, which gives three layers from
 * each vertex to the centre:
 *
 *   layer 1  s > TIP           the corner's tip, a small pyramid        (trivial: it turns on its own)
 *   layer 2  COMPY < s < TIP   the ring under it
 *   layer 3  0 < s < COMPY     the thick layer down to the centre cut
 *
 * A turn carries a run of those layers, and so there are six depths (see DEPTH_RANGE). The other three
 * layers of a diagonal are the opposite corner's.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Vec } from '../puzzle/vec';
import { COMPY, TIP } from './config';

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

/**
 * Which layers a turn carries, counted from the corner: tip (1), ring (2), slice (3), compy (1-2, the
 * Compy Cube's corner turn), inner (2-3, everything but the tip) and half (1-3, the Skewb turn).
 */
export type Depth = 'half' | 'compy' | 'inner' | 'slice' | 'ring' | 'tip';
export const DEPTHS: readonly Depth[] = ['half', 'compy', 'inner', 'slice', 'ring', 'tip'];

/** The range of s a depth carries: lo < s < hi. */
export const DEPTH_RANGE: Readonly<Record<Depth, readonly [number, number]>> = {
  half: [0, Infinity],
  compy: [COMPY, Infinity],
  inner: [0, TIP],
  slice: [0, COMPY],
  ring: [COMPY, TIP],
  tip: [TIP, Infinity],
};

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
  const [lo, hi] = DEPTH_RANGE[depth];
  return s > lo && s < hi;
}

/** Where a turn takes the point p (which must be inside the turning layers). */
export const turnPoint = (p: Vec3, move: Move): Vec3 => mat3Vec(moveRotation(move), p);
