/**
 * The pieces: every cell the twelve cut planes leave of the cube. All are convex.
 *
 * 156 pieces, 150 stickers (25 on every face):
 *
 *  - corner   8   3 stickers (the small triangle in each corner of a face)
 *  - edge    24   2 stickers (the small triangles beside an edge's middle: two pieces per cube edge)
 *  - centre   6   1 sticker (the big square)
 *  - bar     24   1 sticker (the long strip beside the centre)
 *  - rim     24   1 sticker (the strip beyond the bar)
 *  - square  24   1 sticker (the small square between two bars)
 *  - core    46   no sticker: hidden inside, but they turn with their layers and fill the cut faces
 */

import { CUBE_HALFSPACES } from '../puzzle/variants';
import { FACE_NORMALS, type StickerDef, cubeFaceOf } from '../puzzle/pieces';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, add, dot, scale } from '../puzzle/vec';
import { CUT } from './config';

export type PieceKind = 'corner' | 'edge' | 'centre' | 'bar' | 'rim' | 'square' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'edge', 'centre', 'bar', 'rim', 'square', 'core'];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  corner: 8,
  edge: 24,
  centre: 6,
  bar: 24,
  rim: 24,
  square: 24,
  core: 46,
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

/** The three cuts split a diagonal into four layers. */
const LEVELS = [-Infinity, -CUT, 0, CUT, Infinity];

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
  // in-face coordinates, then their sum and difference: the cut lines are lines of constant u or v
  const [p, q] = [0, 1, 2].filter((k) => n[k] === 0).map((k) => centre[k]);
  const [a, b] = [Math.abs(p + q), Math.abs(p - q)].sort((x, y) => x - y);
  const middle = 1 - CUT;
  if (b < middle) return 'centre';
  if (a > middle) return 'square';
  return b < 1 ? 'bar' : 'rim';
}

function buildPieces(): Piece[] {
  const pieces: Piece[] = [];
  for (let code = 0; code < 4 ** DIAGONALS.length; code++) {
    const cuts = DIAGONALS.flatMap((d, i) => layerPlanes(d, Math.floor(code / 4 ** i) % 4));
    const poly = polyhedronFromPlanes([...CUBE_HALFSPACES, ...cuts], 1e-6);
    if (!poly) continue;
    const stickers: StickerDef[] = [];
    for (const f of poly.faces) {
      const face = cubeFaceOf(f.plane);
      if (face) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    const kind: PieceKind =
      stickers.length === 0 ? 'core' : stickers.length === 3 ? 'corner' : stickers.length === 2 ? 'edge' : faceKind(stickers[0]);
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
