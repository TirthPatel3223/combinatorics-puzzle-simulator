/**
 * The 152 visible pieces and 192 stickers of the MF8 & Vergo Pentagram, plus the 50 hidden ones underneath.
 * A piece is the part of the dodecahedron inside one set of caps and outside all the others:
 *
 *   corner    20   a corner's own cap and those of its three neighbours (3 stickers)
 *   triangle  60   three corners in a row on a face: the flat triangle behind the middle one
 *   tip       60   four of a face's corners: a point of the pentagram
 *   centre    12   all five corners of a face: the pentagon in the middle
 *   edge      30   the caps of an edge's two ends; hidden, it only touches the surface at one point
 *   axle      20   a corner's own cap only; hidden, it stays on its axis
 */

import { type Plane, complement, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Mat3, type Vec3, add, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { CUT_DEPTH } from './config';
import { AXES, AXIS_FACES, DODECA_ROTATIONS, EDGE_NEIGHBOURS, FACE_NORMAL } from './geometry';

export type PieceKind = 'corner' | 'triangle' | 'tip' | 'centre' | 'edge' | 'axle';

export interface Sticker {
  /** The face it lies on in the canonical shape. */
  readonly face: number;
  /** Its cell's polygon on that face, counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface PieceShape {
  readonly name: PieceKind;
  /** Caps the piece is inside. */
  readonly inside: readonly number[];
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  /** Axes of the cuts that bound it, for finding the angles where cuts line up again. */
  readonly cuts: readonly Vec3[];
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
  const [a, b, c, d, e] = ringOf(0);
  const make = (name: PieceKind, inside: readonly number[]): PieceShape => {
    const cutPlane = (k: number): Plane => halfSpace(AXES[k], CUT_DEPTH);
    const planes = [...FACE_NORMAL.map((n) => halfSpace(n, 1)), ...AXES.map((_, k) => (inside.includes(k) ? complement(cutPlane(k)) : cutPlane(k)))];
    const poly = polyhedronFromPlanes(planes);
    if (!poly) throw new Error(`the ${name} has no volume`);
    const stickers: Sticker[] = [];
    const cuts: Vec3[] = [];
    for (const f of poly.faces) {
      const face = FACE_NORMAL.findIndex((n) => dot(n, f.plane.n) > 1 - 1e-9);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
      else cuts.push(AXES.find((x) => Math.abs(dot(x, f.plane.n)) > 1 - 1e-9 && dot(x, f.plane.n) * f.plane.d > 0)!);
    }
    return { name, inside, poly, stickers, cuts, seed: normalize(inside.map((k) => AXES[k]).reduce(add)) };
  };
  return [
    make('corner', [a, ...EDGE_NEIGHBOURS[a]]),
    make('triangle', [a, b, c]),
    make('tip', [a, b, c, d]),
    make('centre', [a, b, c, d, e]),
    make('edge', [a, b]),
    make('axle', [a]),
  ];
})();

/** Index of the face whose normal is closest to n. */
export function faceOfNormal(n: Vec3): number {
  let best = 0;
  for (let f = 1; f < FACE_NORMAL.length; f++) if (dot(n, FACE_NORMAL[f]) > dot(n, FACE_NORMAL[best])) best = f;
  return best;
}

/** Every piece, the visible ones first. */
export const ALL_PIECES: readonly PiecePlacement[] = SHAPES.flatMap((s, shape) => {
  const seen: Vec3[] = [];
  return DODECA_ROTATIONS.flatMap((g) => {
    const p = mat3Vec(g, s.seed);
    if (seen.some((q) => length(sub(p, q)) < 1e-6)) return [];
    seen.push(p);
    return [{ shape, orientation: g, center: p, colors: s.stickers.map((k) => faceOfNormal(mat3Vec(g, FACE_NORMAL[k.face]))) }];
  });
});
/** The visible pieces. */
export const PIECES: readonly PiecePlacement[] = ALL_PIECES.filter((p) => p.colors.length > 0);
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);
