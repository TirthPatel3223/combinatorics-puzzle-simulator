/**
 * The 182 pieces and 252 stickers of the AJ Bauhinia Dodecahedron II. Every piece is the part of the solid
 * inside one set of caps and outside all the others:
 *
 *   corner    20   a corner's own cap and those of its three neighbours (3 stickers)
 *   edge      30   the caps of the edge's two ends (2 stickers)
 *   petal     60   three corners in a row on a face; the large piece behind the middle one
 *   triangle  60   four of a face's corners; around the centre
 *   centre    12   all five corners of a face
 */

import { type Mat3, type Vec3, add, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { CENTER_DIST, CUT_RADIUS } from './config';
import { AXES, AXIS_FACES, DODECA_ROTATIONS, EDGE_NEIGHBOURS, FACE_NORMAL } from './geometry';

export type PieceKind = 'corner' | 'edge' | 'petal' | 'triangle' | 'centre';

export interface PieceShape {
  readonly name: PieceKind;
  /** Caps the piece is inside. */
  readonly inside: readonly number[];
  /** Caps it is outside; those that come nowhere near it are left out. */
  readonly outside: readonly number[];
  /** Faces carrying stickers. */
  readonly faces: readonly number[];
  /** Marks the piece's place: a direction that only this piece's own symmetries keep. */
  readonly seed: Vec3;
}

export interface PiecePlacement {
  readonly shape: number;
  readonly orientation: Mat3;
  readonly center: Vec3;
  readonly colors: readonly number[];
}

/** The corners of face f in order round it. */
export function ringOf(f: number): number[] {
  const on = (i: number) => AXIS_FACES[i].includes(f);
  const ring = [AXES.findIndex((_, i) => on(i))];
  while (ring.length < 5) ring.push(EDGE_NEIGHBOURS[ring[ring.length - 1]].find((j) => on(j) && !ring.includes(j))!);
  return ring;
}

export const SHAPES: readonly PieceShape[] = (() => {
  const face = 0;
  const [a, b, c, d, e] = ringOf(face);
  const make = (name: PieceKind, inside: readonly number[], faces: readonly number[]): PieceShape => {
    const seed = normalize(inside.map((k) => AXES[k]).reduce(add));
    // Caps more than about 107° from the piece's middle cannot touch it (their spheres end at 49° from the axis).
    const outside = AXES.flatMap((x, k) => (!inside.includes(k) && dot(x, seed) > -0.3 ? [k] : []));
    return { name, inside, outside, faces, seed };
  };
  return [
    make('corner', [a, ...EDGE_NEIGHBOURS[a]], AXIS_FACES[a]),
    make('edge', [a, b], AXIS_FACES[a].filter((f) => AXIS_FACES[b].includes(f))),
    make('petal', [a, b, c], [face]),
    make('triangle', [a, b, c, d], [face]),
    make('centre', [a, b, c, d, e], [face]),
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
  return DODECA_ROTATIONS.flatMap((g) => {
    const p = mat3Vec(g, s.seed);
    if (seen.some((q) => length(sub(p, q)) < 1e-6)) return [];
    seen.push(p);
    return [{ shape, orientation: g, center: p, colors: s.faces.map((f) => faceOfNormal(mat3Vec(g, FACE_NORMAL[f]))) }];
  });
});
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);

/** The caps that really cut each shape: their axes, for finding the angles where cuts line up again. */
export const SHAPE_CUTS: readonly (readonly Vec3[])[] = SHAPES.map((s) => [...s.inside, ...s.outside].map((k) => AXES[k]));

/** Is a point inside the cap of an axis? */
export const inCap = (p: Vec3, axis: Vec3): boolean =>
  dot(p, p) - 2 * CENTER_DIST * dot(p, axis) + CENTER_DIST * CENTER_DIST < CUT_RADIUS * CUT_RADIUS;
