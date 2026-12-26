/**
 * The pieces. The mechanism is a Teraminx whose middle strips are cut down until they hide under their
 * neighbours: the inner cuts of the two faces at the ends of an edge meet at its middle, so between the
 * stickered pieces only a thin black star is left on every face.
 *
 * On each face a 3x3 block of stickers sits at every vertex. Its rows and columns are the layers of the two
 * other faces there, so a sticker is named by its rows (1 the rim, 3 the innermost):
 *
 *  - corner    20   3 stickers, rows (1, 1)
 *  - wing      60   2 stickers, rows (1, 2): beside a corner
 *  - midwing   60   2 stickers, rows (1, 3): beside the middle of an edge
 *  - xouter    60   1 sticker, rows (2, 2)
 *  - obliqueA  60   1 sticker, rows (2, 3)
 *  - obliqueB  60   1 sticker, rows (3, 2): its mirror image, which no turn carries it to
 *  - xinner    60   1 sticker, rows (3, 3): beside the star
 *  - armouter  60   no sticker: in one outer and one second layer
 *  - arminner  60   no sticker: in one outer and one third layer; the root of an arm of the star
 *  - cap       12   no sticker: in one outer layer only; the knob in the middle of the star
 *
 * The 30 middle edges of the Teraminx (in two outer layers and nothing else) are left out. The inner cuts
 * leave them a sliver that is thinner than the gap between two pieces wherever the star reaches (it stops
 * below the faces), so there is nothing of them to draw: on the real puzzle too only a seam shows there.
 *
 * A piece is named by its level (geometry.ts levelOf) on every face whose layers hold it. Under the
 * pieces, inside every outer cut, is the hidden mechanism: it never shows and is drawn as one dark core.
 * tests/elitekilominx/engine.test.ts checks on the surface that no other set of levels reaches it, and how thin those
 * slivers are.
 */

import { type Vec3, add, cross, dot, normalize, scale } from '../puzzle/vec';
import { FACES, FACE_COUNT, type Level, adjacent } from './geometry';

export type PieceKind =
  | 'corner'
  | 'wing'
  | 'midwing'
  | 'xouter'
  | 'obliqueA'
  | 'obliqueB'
  | 'xinner'
  | 'armouter'
  | 'arminner'
  | 'cap';
export const STICKERED_KINDS: readonly PieceKind[] = ['corner', 'wing', 'midwing', 'xouter', 'obliqueA', 'obliqueB', 'xinner'];
export const PIECE_KINDS: readonly PieceKind[] = [...STICKERED_KINDS, 'armouter', 'arminner', 'cap'];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  corner: 20,
  wing: 60,
  midwing: 60,
  xouter: 60,
  obliqueA: 60,
  obliqueB: 60,
  xinner: 60,
  armouter: 60,
  arminner: 60,
  cap: 12,
};

export interface Piece {
  readonly kind: PieceKind;
  /** The faces whose layers hold the piece: held[l] are those it has level l on, ascending (held[0] is empty). */
  readonly held: readonly (readonly number[])[];
  /** The faces it has a sticker on: its outer layers, or none for the pieces of the black star. */
  readonly stickers: readonly number[];
  /** Unit direction from the centre of the puzzle to about the middle of the piece. */
  readonly dir: Vec3;
}

/** The level of a piece on face f. */
export const pieceLevel = (p: Piece, f: number): Level => Math.max(0, p.held.findIndex((faces) => faces.includes(f))) as Level;

/** How far towards a face each level pulls the middle of a piece, for its direction. */
const PULL = [0, 0.4, 0.7, 1] as const;

const FACE_LIST = [...Array(FACE_COUNT).keys()];
const around = (f: number): number[] => FACE_LIST.filter((g) => adjacent(f, g));

function make(kind: PieceKind, levels: readonly (readonly [face: number, level: Level])[]): Piece {
  const held = [0, 1, 2, 3].map((l) => levels.filter(([, level]) => l > 0 && level === l).map(([f]) => f).sort((a, b) => a - b));
  const dir = normalize(levels.reduce<Vec3>((sum, [f, l]) => add(sum, scale(FACES[f].n, PULL[l])), [0, 0, 0]));
  return { kind, held, stickers: STICKERED_KINDS.includes(kind) ? held[3] : [], dir };
}

function build(): Piece[] {
  const out: Piece[] = [];
  const edges = FACE_LIST.flatMap((a) => around(a).filter((b) => b > a).map((b): [number, number] => [a, b]));
  /** The two faces at the ends of the edge between a and b. */
  const ends = (a: number, b: number) => around(a).filter((c) => adjacent(b, c));
  /** Every face with each of its vertices: the two other faces there, the first one clockwise before the second. */
  const blocks = FACE_LIST.flatMap((f) =>
    around(f).flatMap((a) => ends(f, a).filter((b) => dot(cross(FACES[a].n, FACES[b].n), FACES[f].n) > 0).map((b): [number, number, number] => [f, a, b])),
  );
  for (const [f, a, b] of blocks) if (f < a && f < b) out.push(make('corner', [[f, 3], [a, 3], [b, 3]]));
  for (const [kind, level] of [['wing', 2], ['midwing', 1]] as const) {
    for (const [a, b] of edges) for (const c of ends(a, b)) out.push(make(kind, [[a, 3], [b, 3], [c, level]]));
  }
  for (const [kind, i, j] of [['xouter', 2, 2], ['obliqueA', 2, 1], ['obliqueB', 1, 2], ['xinner', 1, 1]] as const) {
    for (const [f, a, b] of blocks) out.push(make(kind, [[f, 3], [a, i], [b, j]]));
  }
  for (const [kind, level] of [['armouter', 2], ['arminner', 1]] as const) {
    for (const f of FACE_LIST) for (const g of around(f)) out.push(make(kind, [[f, 3], [g, level]]));
  }
  for (const f of FACE_LIST) out.push(make('cap', [[f, 3]]));
  return out;
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const STICKERED_COUNT = PIECES.filter((p) => p.stickers.length > 0).length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
