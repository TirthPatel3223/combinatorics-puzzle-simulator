/**
 * Scrambling for the VeryPuzzle Clover Octahedron Fragmentation.
 *
 *   1. Algorithms (algorithms.ts), each from a random side, forwards or backwards. They leave the octahedron
 *      and come back to it with tips, edge tips, lenses, leaves and saddles in other places.
 *   2. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts). It moves all the other pieces
 *      too, and leaves the puzzle broken up on every side.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from './algorithms';
import { FACE_NORMAL, OCTA_ROTATIONS } from './geometry';
import { formatMove, nameTurn } from './notation';
import { PIECES, SHAPES, faceOfNormal } from './pieces';
import { seededRng } from './rng';
import { CloverOctModel, CloverOctState, type Turn } from './state';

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
  /** Number of turns before the jumbling walk: at this point the puzzle is a mixed octahedron. */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/** Shown as examples in the panel. */
export const EXAMPLES: ReadonlyArray<readonly [label: string, text: string]> = [
  ['One jumble', 'UF+'],
  ...ALGORITHMS.filter((a) => /^(Lens cycle|Tip cycle with edges)$/.test(a.name)).map((a) => [a.name, a.text] as const),
];

/** Algorithms played; each is used once before any comes back. */
export const ALGORITHM_COUNT = 14;
/** Most turns of the jumbling walk at the end of a scramble, and the least. */
export const JUMBLE_MOVES = 120;
export const JUMBLE_MIN = 60;
/** The walk ends at the first shape past that which is this broken up (`intactness`)... */
export const JUMBLE_INTACT = 0.12;
/** ...and has at least this share of the stickers on every one of its 8 sides on pieces out of shape. */
export const JUMBLE_SIDE = 0.45;
/** Walks tried before the best so far has to do. */
const JUMBLE_WALKS = 16;
const JUMBLE_HEAT = 0.03;
/** The jumbling walk never leaves fewer than this many of the 24 discs free. */
export const MIN_FREE = 4;
const JUMBLE_RULES = stopRules<Turn, CloverOctState>(
  OCTA_ROTATIONS,
  PIECES.map((_, i) => i),
  (s) => s.freeAxes(),
);

export { seededRng };

/** Pieces of different kinds that sit side by side when solved: each piece with the nearest ones of another kind. */
export const BONDS: readonly (readonly [number, number])[] = PIECES.flatMap((p, i) => {
  const cos = PIECES.map((q) => (q.shape === p.shape ? -1 : dot(normalize(p.center), normalize(q.center))));
  const most = Math.max(...cos);
  return cos.flatMap((c, j) => (c > most - 1e-6 ? [[i, j] as const] : []));
});

/** How mixed an octahedron-shaped puzzle is: shares of pieces in their own place, of stickers on their own face, and of BONDS still together. */
export function mixing(state: CloverOctState): { placed: number; home: number; joined: number } {
  let placed = 0;
  let home = 0;
  let all = 0;
  PIECES.forEach((p, i) => {
    if (length(sub(state.center(i), p.center)) < 1e-3) placed++;
    const m = state.matrix(i);
    SHAPES[p.shape].faces.forEach((f, k) => {
      all++;
      if (faceOfNormal(mat3Vec(m, FACE_NORMAL[f])) === p.colors[k]) home++;
    });
  });
  const together = ([a, b]: readonly [number, number]) => length(sub(mat3Vec(state.deltaMatrix(a), PIECES[b].center), state.center(b))) < 1e-3;
  return { placed: placed / PIECES.length, home: home / all, joined: BONDS.filter(together).length / BONDS.length };
}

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

export function scramble(model: CloverOctModel, rng: () => number = Math.random): Scramble {
  const state = CloverOctState.solved(model);
  const turns: NamedTurn[] = [];
  const play = ({ turn, dir }: StopTurn<Turn>) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  };
  const last = () => turns[turns.length - 1].axis;

  let bag: number[] = [];
  for (let n = 0; n < ALGORITHM_COUNT; n++) {
    if (!bag.length) bag = ALGORITHMS.map((_, k) => k);
    const [k] = bag.splice(Math.floor(rng() * bag.length), 1);
    const inverse = rng() < 0.5;
    let list: Turn[];
    do list = algorithmTurns(model, ALGORITHMS[k], SYMMETRIES[Math.floor(rng() * SYMMETRIES.length)], inverse);
    while (turns.length && list[0].axis === last());
    for (const turn of list) play({ turn, dir: turn.angle > 0 ? 1 : -1 });
  }
  const mixed = turns.length;

  const options = {
    moves: JUMBLE_MOVES,
    minMoves: JUMBLE_MIN,
    minFree: MIN_FREE,
    walks: JUMBLE_WALKS,
    patience: JUMBLE_MOVES,
    heat: JUMBLE_HEAT,
    accept: (s: CloverOctState, score: number) => score <= JUMBLE_INTACT && calmestSide(s) >= JUMBLE_SIDE,
  };
  jumbleWalk(state, JUMBLE_RULES, rng, options, last()).moves.forEach(play);
  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new CloverOctModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ axis: t.axis, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: CloverOctModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ axis: t.axis, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
