/**
 * The pieces. The real puzzle is a Megaminx mechanism with its edges and centres left bare black and
 * cuts shaped so that they barely reach the surface; the corners are what you solve.
 *
 *  - corner   20   3 stickers: in the three layers at a vertex
 *  - edge     30   no sticker: in two adjacent layers; the five arms of the black star on each face
 *  - centre   12   no sticker: in one layer only; the cap in the middle of the star
 *
 * A piece is named by the set of faces whose layer it lies in. The core inside is in no layer and never
 * moves, so it is not a piece here. tests/kilominx/engine.test.ts checks on the cut surfaces that no
 * other set of layers has any volume.
 */

import { type Vec3, add, normalize } from '../puzzle/vec';
import { FACES, FACE_COUNT, adjacent } from './geometry';

export type PieceKind = 'corner' | 'edge' | 'centre';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'edge', 'centre'];

export const COUNT: Readonly<Record<PieceKind, number>> = { corner: 20, edge: 30, centre: 12 };

export interface Piece {
  readonly kind: PieceKind;
  /** The faces whose layers hold the piece, ascending. */
  readonly layers: readonly number[];
  /** The faces it has a sticker on: its three layers for a corner, none otherwise. */
  readonly stickers: readonly number[];
  /** Unit direction from the centre of the puzzle to the middle of the piece. */
  readonly dir: Vec3;
}

const direction = (faces: readonly number[]): Vec3 =>
  normalize(faces.reduce<Vec3>((s, f) => add(s, FACES[f].n), [0, 0, 0]));

function build(): Piece[] {
  const sets: number[][] = [];
  for (let a = 0; a < FACE_COUNT; a++) {
    for (let b = a + 1; b < FACE_COUNT; b++) {
      for (let c = b + 1; c < FACE_COUNT; c++) if (adjacent(a, b) && adjacent(b, c) && adjacent(a, c)) sets.push([a, b, c]);
    }
  }
  for (let a = 0; a < FACE_COUNT; a++) for (let b = a + 1; b < FACE_COUNT; b++) if (adjacent(a, b)) sets.push([a, b]);
  for (let a = 0; a < FACE_COUNT; a++) sets.push([a]);
  return sets.map((layers): Piece => {
    const kind: PieceKind = layers.length === 3 ? 'corner' : layers.length === 2 ? 'edge' : 'centre';
    return { kind, layers, stickers: kind === 'corner' ? layers : [], dir: direction(layers) };
  });
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
