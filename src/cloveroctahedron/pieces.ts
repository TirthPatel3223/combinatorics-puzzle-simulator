/**
 * The 98 pieces and 176 stickers of the VeryPuzzle Clover Octahedron. Every piece is what lies inside some of
 * the 24 cut cones and outside the others.
 *
 *   tip         6   a vertex, in all four of its discs (4 stickers)
 *   edge tip   24   beside a tip on the ridge, in three discs (2)
 *   petal      24   on a face near a vertex, in two discs side by side
 *   blade      24   the large piece across a ridge, in its own disc only (2)
 *   lens       12   the middle of a ridge, where the two discs of an edge overlap (2)
 *   centre      8   a face's star, in no disc: these never move
 *
 * A disc carries 8 pieces: a tip, three edge tips, two petals, a blade and a lens.
 */

import { type Mat3, type Vec3, add, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { AXIS_TILT } from './config';
import { AXES, FACE_NORMAL, OCTA_ROTATIONS, coneDistance } from './geometry';

export type PieceKind = 'tip' | 'edge tip' | 'petal' | 'blade' | 'lens' | 'centre';

export interface PieceShape {
  readonly name: PieceKind;
  /** Axes of the cones the piece is inside. */
  readonly inside: readonly Vec3[];
  /** Axes of the cones it is outside; those that come nowhere near it are left out. */
  readonly outside: readonly Vec3[];
  /** Faces carrying stickers. */
  readonly faces: readonly number[];
  /** Set for the centres: the rest of what is outside every disc belongs to the other seven faces. */
  readonly ownOctant?: boolean;
  /** Marks the piece's place: a direction that only this piece's own symmetries keep. */
  readonly seed: Vec3;
}

export interface PiecePlacement {
  readonly shape: number;
  readonly orientation: Mat3;
  readonly center: Vec3;
  readonly colors: readonly number[];
}

export const SHAPES: readonly PieceShape[] = (() => {
  // The disc on the edge from x to y, near x, and the four it overlaps: the other one on that edge, the one
  // straight across the vertex x, and those to the vertices z and -z.
  const c = Math.cos(AXIS_TILT);
  const s = Math.sin(AXIS_TILT);
  const A: Vec3 = [c, s, 0];
  const B: Vec3 = [s, c, 0];
  const across: Vec3 = [c, -s, 0];
  const S: Vec3 = [c, 0, s];
  const S2: Vec3 = [c, 0, -s];
  const face = (x: number, y: number, z: number) => FACE_NORMAL.findIndex((n) => n[0] * x > 0 && n[1] * y > 0 && n[2] * z > 0);
  const front = face(1, 1, 1);
  const rear = face(1, 1, -1);
  const make = (name: PieceKind, inside: readonly Vec3[], outside: readonly Vec3[], faces: readonly number[], seed: Vec3): PieceShape => ({
    name,
    inside,
    outside,
    faces,
    seed: normalize(seed),
  });
  return [
    make('tip', [A, across, S, S2], [], [front, rear, face(1, -1, -1), face(1, -1, 1)], [1, 0, 0]),
    make('edge tip', [A, S, S2], [across], [front, rear], [0.8, 0.2, 0]),
    make('petal', [A, S], [across, S2], [front], add(A, S)),
    make('blade', [A], [B, across, S, S2], [front, rear], [2, 1, 0]),
    make('lens', [A, B], [], [front, rear], [1, 1, 0]),
    { ...make('centre', [], AXES, [front], [1, 1, 1]), ownOctant: true },
  ];
})();

/** Index of the face whose normal is closest to n. */
export function faceOfNormal(n: Vec3): number {
  let best = 0;
  for (let f = 1; f < FACE_NORMAL.length; f++) if (dot(n, FACE_NORMAL[f]) > dot(n, FACE_NORMAL[best])) best = f;
  return best;
}

export const PIECES: readonly PiecePlacement[] = SHAPES.flatMap((s, shape) => {
  const seen: Vec3[] = [];
  return OCTA_ROTATIONS.flatMap((g) => {
    const p = mat3Vec(g, s.seed);
    if (seen.some((q) => length(sub(p, q)) < 1e-6)) return [];
    seen.push(p);
    return [{ shape, orientation: g, center: p, colors: s.faces.map((f) => faceOfNormal(mat3Vec(g, FACE_NORMAL[f]))) }];
  });
});
/** Pieces, counting the eight centres, which are one frame with the core. */
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);

/** Every cone that cuts each shape, for finding the angles where cuts line up again. */
export const SHAPE_CUTS: readonly (readonly Vec3[])[] = SHAPES.map((s) => [...s.inside, ...s.outside]);

/** Is a point inside the cone about an axis? */
export const inCap = (p: Vec3, axis: Vec3): boolean => coneDistance(p, axis) < 0;

/** Is a point (in the shape's own frame) inside all the shape's cuts? */
export const inShape = (s: PieceShape, p: Vec3): boolean =>
  s.inside.every((a) => inCap(p, a)) && s.outside.every((a) => !inCap(p, a)) && (!s.ownOctant || Math.min(p[0], p[1], p[2]) > 0);
