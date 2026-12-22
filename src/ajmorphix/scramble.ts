/**
 * Scrambling for the AJ Clover Mastermorphix Plus.
 *
 *   1. Algorithms (algorithms.ts), each in a random symmetry, forwards or backwards. They come back to the
 *      tetrahedron with pieces moved, and are picked until few stickers are on their own face and few
 *      solved neighbours are still together.
 *   2. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts), which breaks the shape up.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from './algorithms';
import { FACE_NORMAL, TETRA_ROTATIONS } from './geometry';
import { formatMove, nameTurn } from './notation';
import { FRAME, PIECES, type PieceKind, SHAPES, faceOfNormal } from './pieces';
import { AjMorphixModel, AjMorphixState, type Turn, type TurnDir } from './state';

export interface NamedTurn extends Turn {
  readonly name: string;
}

export interface PortableTurn {
  readonly axis: number;
  readonly angle: number;
  readonly rot: Mat3;
  readonly name: string;
}

export interface Scramble {
  readonly turns: NamedTurn[];
  readonly text: string;
  /** Number of turns before the jumbling walk: at this point the puzzle is a mixed tetrahedron. */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/** Shown as examples in the panel: one turn, two turns, and algorithms that end in the tetrahedron. */
export const EXAMPLES: ReadonlyArray<readonly [label: string, text: string]> = [
  ['One turn', 'GR+'],
  ...ALGORITHMS.filter((a) => ['Edge cycle', 'Centre cycle'].includes(a.name)).map((a) => [a.name, a.text] as const),
];

/** Algorithms weighed against each other at each step of the mixing stage. */
const CANDIDATES = 14;
/** The mixing stage plays at least this many algorithms and at most that many. */
export const MIN_ALGORITHMS = 8;
export const MAX_ALGORITHMS = 16;
/** It is mixed well enough at this share of stickers on their own face (chance alone gives 25%)... */
export const MIXED_HOME = 0.3;
/** ...and this share of solved neighbours still together, for the kind of neighbours split up least. */
export const MIXED_JOINED = 0.34;
/** Most turns of the jumbling walk at the end of a scramble, and the least where it is not cut short. */
export const JUMBLE_MOVES = 45;
const JUMBLE_MIN = 20;
/** Jumbling walks tried; the one that breaks the puzzle up most is played. */
const JUMBLE_WALKS = 2;
/** The jumbling walk never leaves fewer than this many of the 12 discs free. */
export const MIN_FREE = 4;
const JUMBLE_RULES = stopRules<Turn, AjMorphixState>(
  TETRA_ROTATIONS,
  PIECES.flatMap((_, i) => (i === FRAME ? [] : [i])),
  (s) => s.freeAxes(),
);

export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const bondsOf = (a: PieceKind, b: PieceKind): Array<readonly [number, number]> => {
  const of = (k: PieceKind) => PIECES.flatMap((p, i) => (SHAPES[p.shape].name === k ? [i] : []));
  const near = (i: number, j: number) => dot(normalize(PIECES[i].center), normalize(PIECES[j].center));
  return of(a).map((i) => [i, of(b).reduce((x, y) => (near(i, y) > near(i, x) ? y : x))]);
};
/** Pieces that sit side by side inside a lens or at a face's centre when solved. */
export const BONDS = [bondsOf('half', 'middle'), bondsOf('petal', 'strip'), bondsOf('strip', 'centre')];
/** The pieces that can change places. */
const TRAVELLERS = PIECES.flatMap((p, i) => (i === FRAME || SHAPES[p.shape].name === 'arm' ? [] : [i]));

/** How mixed a tetrahedron-shaped puzzle is: the share of stickers on their own face, and of each kind of BONDS still together. */
export function mixing(state: AjMorphixState): { home: number; joined: number[] } {
  let home = 0;
  let all = 0;
  for (const i of TRAVELLERS) {
    const p = PIECES[i];
    const m = state.matrix(i);
    SHAPES[p.shape].faces.forEach((f, k) => {
      all++;
      if (faceOfNormal(mat3Vec(m, FACE_NORMAL[f])) === p.colors[k]) home++;
    });
  }
  const together = ([a, b]: readonly [number, number]) => length(sub(mat3Vec(state.deltaMatrix(a), PIECES[b].center), state.center(b))) < 1e-3;
  return { home: home / all, joined: BONDS.map((list) => list.filter(together).length / list.length) };
}

export function scramble(model: AjMorphixModel, rng: () => number = Math.random): Scramble {
  const state = AjMorphixState.solved(model);
  const turns: NamedTurn[] = [];
  const play = (turn: Turn, dir: TurnDir) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  };
  const any = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];

  for (let n = 0; n < MAX_ALGORITHMS; n++) {
    let best: { turns: Turn[]; rank: number } | null = null;
    for (let c = 0; c < CANDIDATES; c++) {
      const list = algorithmTurns(model, any(ALGORITHMS), any(SYMMETRIES), rng() < 0.5);
      // Two turns of one disc in a row are really one.
      if (turns.length && turns[turns.length - 1].axis === list[0].axis) continue;
      const next = state.clone();
      for (const t of list) next.apply(t, false);
      const m = mixing(next);
      const rank = Math.max(m.home, MIXED_HOME) + m.joined.reduce((sum, j) => sum + Math.max(j, MIXED_JOINED), 0) / 3 + 0.02 * rng();
      if (!best || rank < best.rank) best = { turns: list, rank };
    }
    if (!best) continue;
    for (const t of best.turns) play(t, t.angle > 0 ? 1 : -1);
    const m = mixing(state);
    if (n + 1 >= MIN_ALGORITHMS && m.home <= MIXED_HOME && m.joined.every((j) => j <= MIXED_JOINED)) break;
  }
  const mixed = turns.length;

  // The jumbling walk, which breaks the puzzle into small chunks (see puzzle/jumble.ts).
  const options = { moves: JUMBLE_MOVES, minMoves: JUMBLE_MIN, minFree: MIN_FREE, walks: JUMBLE_WALKS };
  for (const { turn, dir } of jumbleWalk(state, JUMBLE_RULES, rng, options, turns[mixed - 1]?.axis).moves) play(turn, dir);

  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new AjMorphixModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ axis: t.axis, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: AjMorphixModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ axis: t.axis, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
