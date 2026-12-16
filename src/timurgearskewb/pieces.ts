/**
 * The pieces: the 14 cells the four cut planes leave of the cube, all convex.
 *
 *  - centre  6   the sun gear: one big star sticker
 *  - corner  8   four plain corners (3 big stickers) and four geared ones, whose gear turns on its own
 *
 * A geared corner is two parts: the carrier (the cell, turning with its half) with the three edge tabs
 * (two stickers each) and three small blocks fixed to it, and the gear that sits in it and turns about the corner's diagonal in
 * steps of 60°. The gear carries the three big triangles of the cap; the blocks and the tabs stay on the
 * carrier: twelve stickers in all. That the
 * tabs stay with the carrier and the gear turns against them is how the tutorial reads (martywolfman
 * _ZJnndwwO9Y 2:30-3:00, 5:00-6:40): "rotate the gear until the white parts of its edge pieces are
 * on top" and a gear that is a step out is "oriented wrongly".
 */

import { CUBE_HALFSPACES } from '../puzzle/variants';
import { FACE_IDS, FACE_NORMALS } from '../puzzle/pieces';
import { halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, scale } from '../puzzle/vec';
import { CORNERS } from './geometry';

export type PieceKind = 'centre' | 'corner';

/** A sticker's place in the solved puzzle, by the outward normal of the face it lies on. */
export interface StickerSpec {
  readonly normal: Vec3;
  /** On the geared corner's gear (turns with it), not on the cell. */
  readonly onGear: boolean;
}

export interface Piece {
  readonly kind: PieceKind;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly StickerSpec[];
  /** Index into CORNERS for a corner; -1 for a centre. */
  readonly corner: number;
  /** The geared corner's index among the four (0-3), else -1. */
  readonly gear: number;
  /** A point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
}

/** One normal per body diagonal. */
export const DIAGONALS: readonly Vec3[] = [
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [-1, 1, 1],
];

/** Stickers on a sun: the star. */
export const CENTRE_STICKERS = 1;
/**
 * Stickers on a geared corner: three triangles on the cap (the gear), three small single-colour blocks on the
 * face diagonals between the cap and the sun, and three edge tabs with a sticker on each of their two faces.
 */
export const GEAR_STICKERS = 12;

/** The cell of the points on the side `signs` of the four planes (signs per DIAGONALS entry). */
function cell(signs: readonly number[]): ConvexPolyhedron | null {
  const cuts = DIAGONALS.map((d, i) => halfSpace(scale(d, -signs[i]), 0));
  return polyhedronFromPlanes([...CUBE_HALFSPACES, ...cuts], 1e-6);
}

function buildPieces(): Piece[] {
  const sign = (v: number) => (v >= 0 ? 1 : -1);
  const out: Piece[] = [];
  // Centres, in the order of FACE_IDS: the face's own point decides the side of every plane.
  for (const f of FACE_IDS) {
    const n = FACE_NORMALS[f];
    const poly = cell(DIAGONALS.map((d) => sign(d[0] * n[0] + d[1] * n[1] + d[2] * n[2])));
    if (!poly) throw new Error(`no centre cell for ${f}`);
    out.push({
      kind: 'centre',
      poly,
      stickers: Array.from({ length: CENTRE_STICKERS }, () => ({ normal: n, onGear: false })),
      corner: -1,
      gear: -1,
      rep: poly.centroid,
    });
  }
  // Corners, in the order of CORNERS.
  let gears = 0;
  for (let c = 0; c < CORNERS.length; c++) {
    const v = CORNERS[c].vertex;
    const poly = cell(DIAGONALS.map((d) => sign(d[0] * v[0] + d[1] * v[1] + d[2] * v[2])));
    if (!poly) throw new Error(`no corner cell for ${CORNERS[c].name}`);
    const faces: Vec3[] = [
      [v[0], 0, 0],
      [0, v[1], 0],
      [0, 0, v[2]],
    ];
    const geared = CORNERS[c].geared;
    const stickers: StickerSpec[] = geared
      ? [
          ...faces.map((normal) => ({ normal, onGear: true })),
          // a small block on each face, between the cap and the sun
          ...faces.map((normal) => ({ normal, onGear: false })),
          // an edge tab lies on the edge between two faces and has a sticker on each
          ...[0, 1, 2].flatMap((k) => faces.filter((_, i) => i !== k).map((normal) => ({ normal, onGear: false }))),
        ]
      : faces.map((normal) => ({ normal, onGear: false }));
    out.push({ kind: 'corner', poly, stickers, corner: c, gear: geared ? gears++ : -1, rep: poly.centroid });
  }
  return out;
}

export const PIECES: readonly Piece[] = buildPieces();
export const PIECE_COUNT = PIECES.length;
export const CENTRE_PIECES: readonly number[] = [0, 1, 2, 3, 4, 5];
/** Piece index of the corner `c` (index into CORNERS). */
export const cornerPiece = (c: number): number => 6 + c;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
