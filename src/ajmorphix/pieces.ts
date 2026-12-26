/**
 * Pieces and stickers of the AJ Clover Mastermorphix Plus.
 *
 * Neighbouring discs overlap in a lens (12 on the faces, 6 across the edges), and every lens is cut in
 * three by its two end spheres. A face's three lenses share one end, the small triangle in the middle.
 *
 *   frame    1   the four corners and the centre they are fixed to: outside every disc, never moves
 *   arm     12   what is left of a disc without its three lenses; in no other disc, so it only spins
 *   centre   4   the middle triangle of a face, in all three of its discs
 *   strip   12   the band between a centre and a petal
 *   petal   12   the outer end of a face lens
 *   half    12   either end of an edge lens (two stickers)
 *   middle   6   the part between them: two small triangles joined over the edge
 */

import { type Mat3, type Vec3, add, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { AXES, AXIS_FACES, CUT_SPHERES, FACE_NORMAL, NEIGHBOURS, TETRA_ROTATIONS, lensEnds, sphereOn } from './geometry';

export type PieceKind = 'frame' | 'arm' | 'centre' | 'strip' | 'petal' | 'half' | 'middle';

export interface PieceShape {
  readonly name: PieceKind;
  /** Indices into CUT_SPHERES the piece is inside. */
  readonly inside: readonly number[];
  /** Indices into CUT_SPHERES the piece is outside. Spheres that never reach it are left out. */
  readonly outside: readonly number[];
  /** Faces carrying stickers (indices into FACE_NAMES). */
  readonly faces: readonly number[];
  /** Marks the piece's place: a direction inside it (zero for the frame). */
  readonly seed: Vec3;
}

export interface PiecePlacement {
  readonly shape: number;
  readonly orientation: Mat3;
  readonly center: Vec3;
  readonly colors: readonly number[];
}

export const SHAPES: readonly PieceShape[] = (() => {
  // Everything is built round axis A = GB: B1, B2 share its face, E lies across its edge.
  const A = 0;
  const [face, other] = AXIS_FACES[A];
  const E = NEIGHBOURS[A].find((j) => AXIS_FACES[j][0] === other)!;
  const [B1, B2] = NEIGHBOURS[A].filter((j) => j !== E);
  const ends = (j: number) => lensEnds(A, j).map(sphereOn);
  const plus = ends(B1).find((k) => k !== B2)!;
  const [e1, e2] = ends(E);
  const mid = (...ks: number[]): Vec3 => normalize(ks.map((k) => CUT_SPHERES[k].axis).reduce(add));
  return [
    { name: 'frame', inside: [], outside: AXES.map((_, k) => k), faces: [0, 1, 2, 3], seed: [0, 0, 0] },
    { name: 'arm', inside: [A], outside: [B1, B2, E], faces: [face], seed: AXES[A] },
    { name: 'centre', inside: [A, B1, B2], outside: [], faces: [face], seed: FACE_NORMAL[face] },
    { name: 'strip', inside: [A, B1], outside: [B2, plus], faces: [face], seed: mid(A, B1) },
    { name: 'petal', inside: [A, B1, plus], outside: [], faces: [face], seed: mid(A, B1, plus) },
    { name: 'half', inside: [A, E, e1], outside: [], faces: [face, other], seed: mid(A, E, e1) },
    { name: 'middle', inside: [A, E], outside: [e1, e2], faces: [face, other], seed: mid(A, E) },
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
  return TETRA_ROTATIONS.flatMap((g) => {
    const p = mat3Vec(g, s.seed);
    if (seen.some((q) => length(sub(p, q)) < 1e-6)) return [];
    seen.push(p);
    return [{ shape, orientation: g, center: p, colors: s.faces.map((f) => faceOfNormal(mat3Vec(g, FACE_NORMAL[f]))) }];
  });
});
export const PIECE_COUNT = PIECES.length;
/** The one piece that never moves. */
export const FRAME = PIECES.findIndex((p) => SHAPES[p.shape].name === 'frame');
/** Colour stickers: the frame has three on every face, one at each corner. */
export const STICKER_COUNT = PIECES.reduce((n, p, i) => n + p.colors.length * (i === FRAME ? 3 : 1), 0);

/** The axes of the spheres bounding each shape, for finding the angles where cuts line up again. */
export const SHAPE_CUTS: readonly (readonly Vec3[])[] = SHAPES.map((s) =>
  [...s.inside, ...s.outside].map((k) => CUT_SPHERES[k].axis),
);
