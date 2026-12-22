/**
 * The pieces. The mechanism is a Gigaminx whose middle strips are cut down until they hide under their
 * neighbours (David Gugl's idea): the inner cuts of the two faces at the ends of an edge meet at its
 * middle, so between the stickered pieces only a thin black star is left on every face.
 *
 *  - corner   20   3 stickers: in the outer layers of the three faces at a vertex
 *  - wing     60   2 stickers: in the outer layers of two faces and the second layer of one
 *  - centre   60   1 sticker: in one outer layer and two second layers
 *  - tip      30   no sticker: in two outer layers; the point of an arm, over an edge
 *  - arm      60   no sticker: in one outer layer and one second layer; the root of an arm
 *  - cap      12   no sticker: in one outer layer only; the knob in the middle of the star
 *
 * A piece is named by its level (geometry.ts levelOf) on every face whose layers hold it. Under the
 * pieces, inside every flat cut, is the hidden mechanism: it never shows and is drawn as one dark core.
 * tests/masterkilominx/engine.test.ts checks on the cut surfaces that no other set of levels reaches
 * the outside.
 */

import { type Vec3, add, normalize, scale } from '../puzzle/vec';
import { FACES, FACE_COUNT, adjacent } from './geometry';

export type PieceKind = 'corner' | 'wing' | 'centre' | 'tip' | 'arm' | 'cap';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'wing', 'centre', 'tip', 'arm', 'cap'];

export const COUNT: Readonly<Record<PieceKind, number>> = { corner: 20, wing: 60, centre: 60, tip: 30, arm: 60, cap: 12 };

export interface Piece {
  readonly kind: PieceKind;
  /** The faces whose outer layer holds the piece, ascending. */
  readonly outer: readonly number[];
  /** The faces whose second layer holds the piece, ascending. */
  readonly second: readonly number[];
  /** The faces it has a sticker on: its outer layers for a corner, wing or centre, none otherwise. */
  readonly stickers: readonly number[];
  /** Unit direction from the centre of the puzzle to about the middle of the piece. */
  readonly dir: Vec3;
}

/** The level of a piece on face f: 2, 1 or 0 (in neither layer). */
export const pieceLevel = (p: Piece, f: number): 0 | 1 | 2 => (p.outer.includes(f) ? 2 : p.second.includes(f) ? 1 : 0);

const direction = (outer: readonly number[], second: readonly number[]): Vec3 =>
  normalize([
    ...outer.map((f) => FACES[f].n),
    ...second.map((f) => scale(FACES[f].n, 0.45)),
  ].reduce<Vec3>((s, n) => add(s, n), [0, 0, 0]));

const FACE_LIST = [...Array(FACE_COUNT).keys()];
const around = (f: number): number[] => FACE_LIST.filter((g) => adjacent(f, g));

function build(): Piece[] {
  const make = (kind: PieceKind, outer: number[], second: number[] = []): Piece => {
    const o = [...outer].sort((a, b) => a - b);
    const s = [...second].sort((a, b) => a - b);
    const stickered = kind === 'corner' || kind === 'wing' || kind === 'centre';
    return { kind, outer: o, second: s, stickers: stickered ? o : [], dir: direction(o, s) };
  };
  const out: Piece[] = [];
  // the vertices: three faces, any two of them adjacent
  const vertices: [number, number, number][] = [];
  for (const a of FACE_LIST) {
    for (const b of around(a).filter((b) => b > a)) {
      for (const c of around(a).filter((c) => c > b && adjacent(b, c))) vertices.push([a, b, c]);
    }
  }
  const edges: [number, number][] = FACE_LIST.flatMap((a) => around(a).filter((b) => b > a).map((b): [number, number] => [a, b]));
  for (const v of vertices) out.push(make('corner', v));
  // a wing: an edge and one of its two ends, the third face there
  for (const [a, b] of edges) for (const c of around(a).filter((c) => adjacent(b, c))) out.push(make('wing', [a, b], [c]));
  // a centre: a vertex seen from one of its three faces
  for (const v of vertices) for (const f of v) out.push(make('centre', [f], v.filter((g) => g !== f)));
  for (const e of edges) out.push(make('tip', e));
  for (const f of FACE_LIST) for (const g of around(f)) out.push(make('arm', [f], [g]));
  for (const f of FACE_LIST) out.push(make('cap', [f]));
  return out;
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
