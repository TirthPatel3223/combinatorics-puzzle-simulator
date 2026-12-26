/**
 * Scrambling for the VeryPuzzle Clover Octahedron.
 *
 *   1. Swaps: six half turns that leave the octahedron and come back to it with the pieces on one half of an
 *      edge and its vertex changed over. Played at random places all over, they reach every arrangement the octahedron can have.
 *   2. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts), which ends out of shape on every
 *      side. It is also the only thing that moves petals and blades.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { AXES, FACE_NORMAL, OCTA_ROTATIONS } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { PIECES, type PieceKind, SHAPES, faceOfNormal } from './pieces';
import { seededRng } from './rng';
import { CloverOctModel, CloverOctState, type Turn, halfTurn } from './state';

export interface NamedTurn extends Turn {
  readonly name: string;
}

export interface Scramble {
  readonly turns: readonly NamedTurn[];
  readonly text: string;
  /** Number of turns before the jumbling walk: at this point the puzzle is a mixed octahedron. */
  readonly mixed: number;
}

/** Trades the vertex U, with the two edge tips on the ridges to R and L, for the lens on the edge to R. Found by tools/cloveroctahedron/search.gen.ts. */
export const SWAP = 'UR UL UR LU UL LU';
/** Three vertices change places and everything else stays. */
export const VERTEX_CYCLE = 'RU UR RU RF FR RF RU UR RU RF FR RF';

/** Shown as examples in the panel. */
export const EXAMPLES: ReadonlyArray<readonly [label: string, text: string]> = [
  ['One jumble', 'UF+ UR+'],
  ['Swap', SWAP],
  ['Vertex cycle', VERTEX_CYCLE],
];

/** Fewest swaps in a scramble. More do not mix it any better (tools/cloveroctahedron/mixing.gen.ts). */
export const SWAPS = 16;
/** They go on until at most this share of the pieces that can change places is in its own; by chance it is 24 %. */
export const MIX_PLACED = 0.2;

/** Most turns of the jumbling walk at the end of a scramble, and the least. */
export const JUMBLE_MOVES = 100;
export const JUMBLE_MIN = 40;
/** The walk should leave at least this share of the stickers on every one of the 8 sides on pieces out of shape. */
export const JUMBLE_SIDE = 0.5;
/** The jumbling walk never leaves fewer than this many of the 24 discs free. */
export const MIN_FREE = 4;
/** Walks tried; the best one is played. */
const JUMBLE_WALKS = 6;
const JUMBLE_RULES = stopRules<Turn, CloverOctState>(
  OCTA_ROTATIONS,
  PIECES.map((_, i) => i),
  (s) => s.freeAxes(),
);

export { seededRng };

const kindOf = (i: number): PieceKind => SHAPES[PIECES[i].shape].name;
const neighbours = (a: PieceKind, b: PieceKind) => {
  const all = PIECES.flatMap((p, i) =>
    kindOf(i) === a ? PIECES.flatMap((q, j) => (kindOf(j) === b ? [{ i, j, cos: dot(normalize(p.center), normalize(q.center)) }] : [])) : [],
  );
  const most = Math.max(...all.map((x) => x.cos));
  return all.filter((x) => x.cos > most - 1e-6);
};

/** Pieces side by side when solved, kind by kind. */
export const PAIRS = (
  [
    ['tip', 'edge tip'],
    ['edge tip', 'petal'],
    ['petal', 'blade'],
    ['blade', 'lens'],
    ['petal', 'centre'],
    ['blade', 'centre'],
  ] as const
).map(([a, b]) => ({ name: `${a} and ${b}`, list: neighbours(a, b) }));

/** Share of the pairs of each kind that are still together: turned by the same rotation, so by the same matrix of the orientation table. */
export const joinedShares = (state: CloverOctState): Record<string, number> =>
  Object.fromEntries(PAIRS.map((p) => [p.name, p.list.filter(({ i, j }) => state.deltaMatrix(i) === state.deltaMatrix(j)).length / p.list.length]));

const isPlaced = (state: CloverOctState, i: number) => length(sub(state.center(i), PIECES[i].center)) < 1e-3;

/** Share of the pieces of a kind that are in their own place. */
export function placedShare(state: CloverOctState, kinds: readonly PieceKind[]): number {
  const all = PIECES.flatMap((_, i) => (kinds.includes(kindOf(i)) ? [i] : []));
  return all.filter((i) => isPlaced(state, i)).length / all.length;
}

/** The kinds that can change places in the octahedron. Petals, blades and centres are always home there. */
export const MOVABLE: readonly PieceKind[] = ['tip', 'edge tip', 'lens'];

/** The least jumbled side of the puzzle: the share of its stickers that are on pieces out of shape. 0 = a whole face. */
export function calmestSide(state: CloverOctState): number {
  const out = FACE_NORMAL.map(() => 0);
  const all = FACE_NORMAL.map(() => 0);
  PIECES.forEach((p, i) => {
    const m = state.matrix(i);
    for (const f of SHAPES[p.shape].faces) {
      const side = faceOfNormal(mat3Vec(m, FACE_NORMAL[f]));
      all[side]++;
      if (state.isOut(i)) out[side]++;
    }
  });
  return Math.min(...out.map((n, f) => (all[f] ? n / all[f] : 1)));
}

const SWAP_AXES = parseSequence(SWAP).map((m) => m.axis);
/** The discs of a swap, seen after turning or mirroring the whole puzzle: half turns look the same either way round. */
const swapAt = (g: Mat3, mirror: boolean): number[] =>
  SWAP_AXES.map((k) => {
    const [x, y, z] = AXES[k];
    const a = mat3Vec(g, mirror ? [-x, y, z] : [x, y, z]);
    return AXES.findIndex((b) => dot(a, b) > 1 - 1e-6);
  });

export function scramble(model: CloverOctModel, rng: () => number = Math.random): Scramble {
  const state = CloverOctState.solved(model);
  const turns: NamedTurn[] = [];
  const play = ({ turn, dir }: StopTurn<Turn>) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  };
  const last = () => turns[turns.length - 1]?.axis;

  for (let n = 0; n < SWAPS || placedShare(state, MOVABLE) > MIX_PLACED; ) {
    const discs = swapAt(OCTA_ROTATIONS[Math.floor(rng() * OCTA_ROTATIONS.length)], rng() < 0.5);
    if (discs[0] === last()) continue;
    for (const k of discs) play({ turn: halfTurn(model, k, -1), dir: -1 });
    n++;
  }
  const mixed = turns.length;

  const options = { moves: JUMBLE_MOVES, minMoves: JUMBLE_MIN, minFree: MIN_FREE, patience: JUMBLE_MOVES };
  const walks = Array.from({ length: JUMBLE_WALKS }, () => {
    const { moves, state: end, score } = jumbleWalk(state, JUMBLE_RULES, rng, options, last());
    return { moves, cost: score + Math.max(0, JUMBLE_SIDE - calmestSide(end)) };
  });
  walks.reduce((a, b) => (b.cost < a.cost ? b : a)).moves.forEach(play);
  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

/** A scramble from its own text, which is all the worker sends. */
export function readScramble(model: CloverOctModel, text: string): NamedTurn[] {
  const state = CloverOctState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`${formatMove(move)} is blocked`);
    state.apply(turn, false);
    return { ...turn, name: formatMove(move) };
  });
}
