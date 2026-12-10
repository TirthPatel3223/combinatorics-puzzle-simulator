/**
 * The 116 moving pieces: six shapes, each repeated by rotations of the cube.
 *
 * A shape is the part of the cube (outside the core) that is inside some cut balls and outside
 * others. Every piece lies in 1, 2 or 3 balls, and no two pieces lie in the same set of balls.
 */

import { type Mat3, type Vec3, dot, mat3Vec } from '../puzzle/vec';
import type { CubeFaceId } from './config';
import { AXES, type AxisName, CUBE_ROTATIONS, FACE_NORMAL, axisIndex, findAxis } from './geometry';

export type PieceKind = 'corner' | 'wing' | 'midge' | 'wedge' | 'petal' | 'leaf';

export interface PieceShape {
  readonly kind: PieceKind;
  /** Axes whose ball contains the piece. */
  readonly inside: readonly number[];
  /** Axes whose ball the piece touches from outside (its other curved walls). */
  readonly outside: readonly number[];
  /** Cube faces the shape reaches: one sticker each. */
  readonly faces: readonly CubeFaceId[];
}

function shape(kind: PieceKind, inside: AxisName[], outside: AxisName[], faces: CubeFaceId[]): PieceShape {
  return { kind, inside: inside.map(axisIndex), outside: outside.map(axisIndex), faces };
}

/** One representative of each shape, on the F face. */
export const SHAPES: readonly PieceShape[] = [
  shape('corner', ['Fur', 'Ufr', 'Ruf'], [], ['F', 'U', 'R']),
  shape('wing', ['Fur', 'Ufr'], ['Ful', 'Ruf'], ['F', 'U']),
  shape('midge', ['Ful', 'Ufr'], ['Fur', 'Ufl'], ['F', 'U']),
  shape('wedge', ['Fur', 'Ful', 'Ufr'], [], ['F', 'U']),
  shape('petal', ['Fur'], ['Ful', 'Fdr', 'Ufr', 'Ruf', 'Rdf'], ['F']),
  shape('leaf', ['Fur', 'Ful'], ['Ufr'], ['F']),
];

export interface Sticker {
  /** The face of the shape's own frame the sticker lies on. */
  readonly face: CubeFaceId;
  /** Its colour: the cube face it is on when solved. */
  readonly color: CubeFaceId;
}

export interface Piece {
  readonly shape: number;
  /** Index into CUBE_ROTATIONS: carries the shape to the piece's solved place. */
  readonly home: number;
  /** Bit i set: the piece is inside ball i when solved. */
  readonly homeMask: number;
  readonly stickers: readonly Sticker[];
}

export function faceOfNormal(n: Vec3, eps = 1e-6): CubeFaceId | null {
  for (const f of Object.keys(FACE_NORMAL) as CubeFaceId[]) {
    if (dot(n, FACE_NORMAL[f]) > 1 - eps) return f;
  }
  return null;
}

/** The axis that rotation r carries axis i to. */
function turnedAxis(r: Mat3, i: number): number {
  const j = findAxis(mat3Vec(r, AXES[i]));
  if (j < 0) throw new Error('rotation does not permute the axes');
  return j;
}

export const PIECES: readonly Piece[] = (() => {
  const out: Piece[] = [];
  SHAPES.forEach((s, shapeIndex) => {
    const seen = new Set<number>();
    CUBE_ROTATIONS.forEach((r, home) => {
      let mask = 0;
      for (const i of s.inside) mask |= 1 << turnedAxis(r, i);
      if (seen.has(mask)) return;
      seen.add(mask);
      out.push({
        shape: shapeIndex,
        home,
        homeMask: mask,
        stickers: s.faces.map((face) => ({ face, color: faceOfNormal(mat3Vec(r, FACE_NORMAL[face]))! })),
      });
    });
  });
  return out;
})();
