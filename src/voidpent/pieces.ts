/**
 * The 32 pieces in their solved places: centres 0-11 (piece i is face i's), then the 20 corners. A sticker's
 * `home` is both the colour it has and the side of the puzzle it belongs on: a centre's ring on its own
 * face, a corner's three triangles on their faces, and each of a centre's five wall dots on the neighbour
 * that wall looks towards.
 */

import { type Vec3, normalize } from '../puzzle/vec';
import { FACES, FACE_COUNT, VERTICES, neighbours } from './geometry';

export type PieceKind = 'centre' | 'corner';

export interface Sticker {
  readonly kind: 'ring' | 'tip' | 'dot';
  readonly home: number;
}

export interface Piece {
  readonly kind: PieceKind;
  /** The centre's face, or the corner's three faces. */
  readonly faces: readonly number[];
  /** A point of the piece, for telling which half it is in. */
  readonly rep: Vec3;
  readonly stickers: readonly Sticker[];
}

export const PIECES: readonly Piece[] = [
  ...Array.from({ length: FACE_COUNT }, (_, f): Piece => ({
    kind: 'centre',
    faces: [f],
    rep: FACES[f].n,
    stickers: [{ kind: 'ring', home: f }, ...neighbours(f).map((g): Sticker => ({ kind: 'dot', home: g }))],
  })),
  ...VERTICES.map((v): Piece => ({
    kind: 'corner',
    faces: v.faces,
    rep: normalize(v.at),
    stickers: v.faces.map((f): Sticker => ({ kind: 'tip', home: f })),
  })),
];

export const PIECE_COUNT = PIECES.length;
/** Stickers on the faces (rings and corner triangles). */
export const FACE_STICKERS = PIECES.reduce((n, p) => n + p.stickers.filter((s) => s.kind !== 'dot').length, 0);
/** The round stickers inside. */
export const DOT_STICKERS = PIECES.reduce((n, p) => n + p.stickers.filter((s) => s.kind === 'dot').length, 0);
