/**
 * The 290 pieces and 416 stickers of the VeryPuzzle Clover Octahedron Fragmentation.
 *
 * Every piece is what lies inside some cut cones and outside others. Besides the 24 real discs there are the
 * extra cuts that give the puzzle its name. Each is the cone a neighbouring disc cuts by once some disc has
 * been turned 94.5°, 132.7° or 180°, and exists only inside the discs it was carried by.
 *
 *   tip         6   a vertex, in all four of its discs (4 stickers)
 *   edge tip   24   beside a tip on the ridge, in three discs (2)
 *   petal      24   the large piece on a face near a vertex, in two discs
 *   sliver     48   beside a petal, also in one of the two extra cuts there
 *   kite       24   between two slivers, in both extra cuts
 *   horn       24   the long piece across a ridge, in its own disc only (2)
 *   saddle     24   the next one along the ridge (2)
 *   leaf bar   24   the middle of the leaf between horn and saddle (2)
 *   leaf tip   48   the two ends of that leaf
 *   lens bar   12   the middle of the lens where the two discs of an edge overlap (2)
 *   lens tip   24   the two ends of that lens
 *   centre      8   a face's star, in no disc: these never move
 *
 * A disc carries 20 pieces.
 */

import { rotation } from '../curvy/orient';
import { type Mat3, type Vec3, add, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { AXIS_TILT } from './config';
import { AXES, FACE_NORMAL, OCTA_ROTATIONS, SIDE_COS, coneDistance } from './geometry';

export type PieceKind =
  | 'tip' | 'edge tip' | 'petal' | 'sliver' | 'kite' | 'horn' | 'saddle' | 'leaf bar' | 'leaf tip' | 'lens bar' | 'lens tip' | 'centre';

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

/** The cuts near the disc A on the edge from x to y, near x. */
export const CUTS = (() => {
  const c = Math.cos(AXIS_TILT);
  const s = Math.sin(AXIS_TILT);
  const side = Math.acos(SIDE_COS);
  /** How far round A its side neighbours are from the ring neighbour B. */
  const round = Math.PI - Math.atan(1 / c);
  /** A direction `d` from A, `t` round it: 0 = along the edge towards y, a quarter = towards z. */
  const from = (d: number, t: number): Vec3 =>
    add(add([c * Math.cos(d), s * Math.cos(d), 0], [-s * Math.sin(d) * Math.cos(t), c * Math.sin(d) * Math.cos(t), 0]), [0, 0, Math.sin(d) * Math.sin(t)]);
  const flip = (v: Vec3): Vec3 => [v[0], v[1], -v[2]];
  const A: Vec3 = [c, s, 0];
  const B: Vec3 = [s, c, 0];
  const back: Vec3 = [c, -s, 0];
  const S: Vec3 = [c, 0, s];
  /** A side neighbour carried 132.7° round A: the border between horn and leaf. */
  const X = from(side, 0);
  /** `back` carried 94.5° round A, which is also a side neighbour of S; and its mirror image, round S. */
  const K = from(Math.PI / 4, 2 * round - Math.PI);
  const L: Vec3 = [K[0], K[2], K[1]];
  /** The side neighbours carried 180° round A: they cut the lens of A and B. */
  const P = from(side, Math.PI - round);
  /** The leaf is a copy of the lens, moved back along the edge. */
  const slide = rotation([0, 0, 1], Math.cos(side - Math.PI / 4), Math.sin(side - Math.PI / 4));
  const Y = mat3Vec(slide, A);
  const Q = mat3Vec(slide, P);
  return { A, B, back, S, S2: flip(S), X, Y, K, L, P, P2: flip(P), Q, Q2: flip(Q) };
})();

export const SHAPES: readonly PieceShape[] = (() => {
  const { A, B, back, S, S2, X, Y, K, L, P, P2, Q, Q2 } = CUTS;
  const face = (x: number, y: number, z: number) => FACE_NORMAL.findIndex((n) => n[0] * x > 0 && n[1] * y > 0 && n[2] * z > 0);
  const front = face(1, 1, 1);
  const rear = face(1, 1, -1);
  const flip = (v: Vec3): Vec3 => [v[0], v[1], -v[2]];
  const both = [front, rear];
  const make = (name: PieceKind, inside: readonly Vec3[], outside: readonly Vec3[], faces: readonly number[], seed: Vec3): PieceShape => ({
    name,
    inside,
    outside,
    faces,
    seed: normalize(seed),
  });
  return [
    make('tip', [A, back, S, S2], [], [front, rear, face(1, -1, -1), face(1, -1, 1)], [1, 0, 0]),
    make('edge tip', [A, S, S2], [back], both, [0.8, 0.2, 0]),
    make('petal', [A, S], [back, S2, K, L], [front], add(A, S)),
    make('sliver', [A, S, K], [L], [front], add(add(A, S), K)),
    make('sliver', [A, S2, flip(K)], [flip(L)], [rear], flip(add(add(A, S), K))),
    make('kite', [A, S, K, L], [], [front], [1.6, 1, 1]),
    make('horn', [A], [S, S2, X, B], both, [2, 1, 0]),
    make('saddle', [A, X], [B, Y, S, S2], both, [1, 0.8, 0]),
    make('leaf bar', [A, X, Y, Q, Q2], [B], both, [1, 0.55, 0]),
    make('leaf tip', [A, X, Y, Q], [Q2, B], [front], add([1, 0.55, 0], [0, 0, 0.3])),
    make('leaf tip', [A, X, Y, Q2], [Q, B], [rear], add([1, 0.55, 0], [0, 0, -0.3])),
    make('lens bar', [A, B, P, P2], [], both, [1, 1, 0]),
    make('lens tip', [A, B, P], [P2], [front], [1, 1, 0.4]),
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
