/**
 * The pieces: eight turning pieces (the octants of a small black octahedron, no stickers) and eight tips standing on
 * them. A tip is a three-sided pyramid with its point cut off; its sides lie in the planes of the three neighbouring
 * corners and carry their colours, and the cut carries the colour of its own corner. 32 stickers in 4 colours.
 */

import { halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, normalize, scale } from '../puzzle/vec';
import { BASE_SUM, CAP_SUM } from './config';
import { CORNERS, colorOf } from './geometry';

export interface Sticker {
  readonly color: number;
  readonly cap: boolean;
  readonly normal: Vec3;
  /** Counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Piece {
  readonly tip: boolean;
  readonly corner: number;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
}

const sum = (signs: Vec3, d: number) => halfSpace(normalize(signs), d / Math.sqrt(3));
const flipped = (s: Vec3): Vec3[] => [0, 1, 2].map((i) => s.map((v, j) => (i === j ? -v : v)) as unknown as Vec3);

export function buildPieces(base = BASE_SUM, cap = CAP_SUM): Piece[] {
  const make = (tip: boolean) =>
    CORNERS.map(({ signs }, corner): Piece => {
      const planes = tip
        ? [...flipped(signs).map((s) => sum(s, 1)), sum(signs, cap), sum(scale(signs, -1), -base)]
        : [sum(signs, base), ...[0, 1, 2].map((i) => halfSpace([0, 1, 2].map((j) => (i === j ? -signs[i] : 0)) as unknown as Vec3, 0))];
      const poly = polyhedronFromPlanes(planes, 1e-9)!;
      const stickers: Sticker[] = [];
      if (tip) {
        for (const c of CORNERS) {
          // The foot, on the turning piece, faces the opposite corner and has no sticker.
          if (dot(c.signs, signs) === -3) continue;
          const face = poly.faces.find((f) => dot(f.plane.n, c.dir) > 1 - 1e-9);
          if (face) stickers.push({ color: colorOf(c.signs), cap: c.signs === signs, normal: c.dir, polygon: face.verts.map((i) => poly.vertices[i]) });
        }
      }
      return { tip, corner, poly, stickers };
    });
  return [...make(false), ...make(true)];
}

/** 0-7 the turning pieces, 8-15 the tips, both in the order of CORNERS. */
export const PIECES: readonly Piece[] = buildPieces();
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
