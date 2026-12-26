/**
 * The pieces. The mechanism is a Petaminx (9 layers) whose middle strips are cut down until they pinch out
 * at the middles of the edges: the innermost cuts of the two faces at the ends of an edge meet there, so
 * each edge shows eight stickers and the strips are left as a black star round a small coloured cap.
 *
 *  - corner   20   3 stickers: in the outer layers of the three faces at a vertex
 *  - wing1-3 180   2 stickers, 60 of each: in the outer layers of two faces and the 2nd, 3rd or 4th layer of
 *                  one at the end of their edge
 *  - x1-x3   180   1 sticker, 60 of each: in the same layer (2nd, 3rd, 4th) of the two neighbours at a corner
 *  - o12a ... 360  1 sticker, 60 of each: in two different layers of them; each comes in two mirror images
 *  - cap      12   1 sticker: in one outer layer only; the pentagon in the middle of the star
 *  - arm1-3  180   no sticker: in one outer layer and one inner layer; the arms of the star
 *  - tip      30   no sticker: in two outer layers; the point of two arms, over an edge
 *
 * A piece is named by the layer it is in on every face whose layers hold it (Piece.layers). Under the
 * pieces, inside every outer cut, is the hidden mechanism: it never shows and is drawn as one dark core.
 * tests/kilominx8/engine.test.ts checks on the cut surfaces that no other set of layers reaches the outside.
 */

import { type Vec3, add, cross, dot, mat3Vec, normalize, scale } from '../puzzle/vec';
import { LAYERS } from './config';
import { FACES, FACE_COUNT, GROUP, adjacent, faceOfPoint } from './geometry';

export const PIECE_KINDS = [
  'corner',
  'wing1', 'wing2', 'wing3',
  'x1', 'x2', 'x3',
  'o12a', 'o12b', 'o13a', 'o13b', 'o23a', 'o23b',
  'cap',
  'arm1', 'arm2', 'arm3',
  'tip',
] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];

export const COUNT: Readonly<Record<PieceKind, number>> = Object.fromEntries(
  PIECE_KINDS.map((k) => [k, k === 'corner' ? 20 : k === 'cap' ? 12 : k === 'tip' ? 30 : 60]),
) as Record<PieceKind, number>;

/** The kinds with stickers, which reach the faces; the black star's pieces stop below them. */
export const isStickered = (kind: PieceKind): boolean => kind !== 'tip' && !kind.startsWith('arm');

/** Not in any layer of a face. */
export const NONE = -1;

export interface Piece {
  readonly kind: PieceKind;
  /** For every face, the layer of it that holds the piece (0 the outer one), or NONE. */
  readonly layers: readonly number[];
  /** The faces it has a sticker on: its outer layers, or none for the star's pieces. */
  readonly stickers: readonly number[];
  /** Unit direction from the centre of the puzzle to about the middle of the piece. */
  readonly dir: Vec3;
}

function make(kind: PieceKind, held: readonly (readonly [face: number, layer: number])[]): Piece {
  const layers = new Array<number>(FACE_COUNT).fill(NONE);
  for (const [f, l] of held) layers[f] = l;
  const outer = held.filter(([, l]) => l === 0).map(([f]) => f);
  const dir = normalize(
    held.map(([f, l]) => scale(FACES[f].n, [1, 0.62, 0.42, 0.24][l])).reduce<Vec3>((s, n) => add(s, n), [0, 0, 0]),
  );
  return { kind, layers, stickers: isStickered(kind) ? outer.sort((a, b) => a - b) : [], dir };
}

function build(): Piece[] {
  const faces = [...Array(FACE_COUNT).keys()];
  const around = (f: number): number[] => faces.filter((g) => adjacent(f, g));
  const inner = Array.from({ length: LAYERS - 1 }, (_, i) => i + 1);
  const out: Piece[] = [];
  for (const f of faces) {
    out.push(make('cap', [[f, 0]]));
    for (const g of around(f)) {
      if (g > f) out.push(make('tip', [[f, 0], [g, 0]]));
      for (const l of inner) out.push(make(`arm${l}` as PieceKind, [[f, 0], [g, l]]));
      // the corner of f between g and the next neighbour, going round the face
      const h = around(f).find((x) => adjacent(g, x) && dot(cross(FACES[g].n, FACES[x].n), FACES[f].n) > 0)!;
      if (f < g && f < h) out.push(make('corner', [[f, 0], [g, 0], [h, 0]]));
      for (const l of inner) {
        if (f < g) {
          for (const end of around(f).filter((x) => adjacent(g, x))) {
            out.push(make(`wing${l}` as PieceKind, [[f, 0], [g, 0], [end, l]]));
          }
        }
        for (const m of inner) {
          const kind = l === m ? `x${l}` : l < m ? `o${l}${m}a` : `o${m}${l}b`;
          out.push(make(kind as PieceKind, [[f, 0], [g, l], [h, m]]));
        }
      }
    }
  }
  return out.sort((a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind));
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
export const STICKERED_PIECES = PIECES.filter((p) => p.stickers.length > 0).length;

export interface Kind {
  readonly kind: PieceKind;
  /** Indices into PIECES, the first of which the others are copies of. */
  readonly pieces: readonly number[];
  /** For each of them, the rotation (index into GROUP) that carries the first onto it. */
  readonly home: readonly number[];
}

/** Every kind is one orbit of the 60 rotations, so each piece is its kind's first one turned into place. */
export const KINDS: readonly Kind[] = (() => {
  // AT[g][f]: the face that rotation g carries face f to
  const at = GROUP.map((m) => FACES.map((f) => faceOfPoint(mat3Vec(m, f.n))));
  return PIECE_KINDS.map((kind): Kind => {
    const pieces = PIECES.map((_, i) => i).filter((i) => PIECES[i].kind === kind);
    const first = PIECES[pieces[0]].layers;
    const home = pieces.map((i) => {
      const g = at.findIndex((to) => first.every((l, f) => PIECES[i].layers[to[f]] === l));
      if (g < 0) throw new Error(`piece ${i} is not a turned copy of the first ${kind}`);
      return g;
    });
    return { kind, pieces, home };
  });
})();
