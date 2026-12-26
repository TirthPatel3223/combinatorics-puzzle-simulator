/**
 * The pieces: every cell the ten cut planes leave of the cube. All are convex.
 *
 * 102 pieces, 150 stickers (25 on every face: 13 diamonds and 12 triangles):
 *
 *  - tip      8   3 stickers (the small triangle in each corner of a face): turns on its own
 *  - corner   8   3 stickers (the diamond beside the tip on each of its three faces)
 *  - edge    24   2 stickers (the two triangles beside an edge's middle: two pieces per cube edge)
 *  - centre   6   1 sticker (the middle diamond)
 *  - bar     24   1 sticker (the diamond beside the centre)
 *  - square  24   1 sticker (the diamond between two bars)
 *  - core     8   no sticker: hidden at the middle, but it turns with its layers
 */

import { CUBE_HALFSPACES } from '../puzzle/variants';
import { FACE_NORMALS, type StickerDef, cubeFaceOf } from '../puzzle/pieces';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, add, dot, scale } from '../puzzle/vec';
import { COMPY, TIP } from './config';

export type PieceKind = 'tip' | 'corner' | 'edge' | 'centre' | 'bar' | 'square' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['tip', 'corner', 'edge', 'centre', 'bar', 'square', 'core'];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  tip: 8,
  corner: 8,
  edge: 24,
  centre: 6,
  bar: 24,
  square: 24,
  core: 8,
};

export interface Piece {
  readonly kind: PieceKind;
  readonly poly: ConvexPolyhedron;
  /** Polygons on the cube surface, in the solved place. */
  readonly stickers: readonly StickerDef[];
  /** The centroid: a point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
}

/** One normal per body diagonal. */
export const DIAGONALS: readonly Vec3[] = [
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [-1, 1, 1],
];

/** The five cuts split a diagonal into six layers. */
const LEVELS = [-Infinity, -TIP, -COMPY, 0, COMPY, TIP, Infinity];
const LAYERS = LEVELS.length - 1;

function layerPlanes(d: Vec3, layer: number): Plane[] {
  const out: Plane[] = [];
  const lo = LEVELS[layer];
  const hi = LEVELS[layer + 1];
  if (hi !== Infinity) out.push(halfSpace(d, hi));
  if (lo !== -Infinity) out.push(halfSpace(scale(d, -1), -lo));
  return out;
}

/** A one-sticker piece's kind, from where its sticker sits along the two face diagonals. */
function faceKind(sticker: StickerDef): PieceKind {
  const n = FACE_NORMALS[sticker.face];
  const centre = scale(
    sticker.polygon.reduce((a, p) => add(a, p), [0, 0, 0] as Vec3),
    1 / sticker.polygon.length,
  );
  // in-face coordinates, then their sum and difference: the grooves are lines of constant u or v
  const [p, q] = [0, 1, 2].filter((k) => n[k] === 0).map((k) => centre[k]);
  const [a, b] = [Math.abs(p + q), Math.abs(p - q)].sort((x, y) => x - y);
  const pitch = 2 * (COMPY - 1);
  if (b < pitch / 2) return 'centre';
  return a < pitch / 2 ? 'bar' : 'square';
}

function buildPieces(): Piece[] {
  const pieces: Piece[] = [];
  for (let code = 0; code < LAYERS ** DIAGONALS.length; code++) {
    const cuts = DIAGONALS.flatMap((d, i) => layerPlanes(d, Math.floor(code / LAYERS ** i) % LAYERS));
    const poly = polyhedronFromPlanes([...CUBE_HALFSPACES, ...cuts], 1e-6);
    if (!poly) continue;
    const stickers: StickerDef[] = [];
    for (const f of poly.faces) {
      const face = cubeFaceOf(f.plane);
      if (face) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    const kind: PieceKind =
      stickers.length === 0
        ? 'core'
        : stickers.length === 3
          ? stickers[0].polygon.length === 3
            ? 'tip'
            : 'corner'
          : stickers.length === 2
            ? 'edge'
            : faceKind(stickers[0]);
    pieces.push({ kind, poly, stickers, rep: poly.centroid });
  }
  // Grouped by kind, in the order of PIECE_KINDS.
  return pieces.sort((a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind));
}

export const PIECES: readonly Piece[] = buildPieces();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);

/** Which solved piece holds the point (inside the cube), or -1 outside every one. */
export function pieceAt(point: Vec3): number {
  return PIECES.findIndex((p) => p.poly.faces.every((f) => dot(f.plane.n, point) <= f.plane.d));
}
