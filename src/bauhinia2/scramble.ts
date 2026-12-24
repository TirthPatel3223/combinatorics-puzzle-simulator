/**
 * Scrambling for the AJ Bauhinia Dodecahedron II, the way owners do it by hand:
 *
 *   1. Random 120° turns. They keep the dodecahedron and can never block, and they carry every kind of
 *      piece all over the puzzle.
 *   2. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts), which breaks the shape up.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, length, mat3Vec, sub } from '../puzzle/vec';
import { AXIS_COUNT, DODECA_ROTATIONS, FACE_NORMAL, NEIGHBOURS } from './geometry';
import { formatMove, nameTurn } from './notation';
import { PIECES, SHAPES, faceOfNormal } from './pieces';
import { BauhiniaModel, BauhiniaState, type Turn, type TurnDir, thirdTurn } from './state';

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
  /** Number of turns before the jumbling walk: at this point the puzzle is a mixed dodecahedron. */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/** Shown as examples in the panel. */
export const EXAMPLES: ReadonlyArray<readonly [label: string, text: string]> = [
  ['One jumble', 'A+'],
  ['Commutator', "A B A' B'"],
];

/** 120° turns that mix the dodecahedron (tools/bauhinia2/mixing.gen.ts shows where more stop helping). */
export const MIX_MOVES = 120;
/** Most turns of the jumbling walk at the end of a scramble, and the least where it is not cut short. */
export const JUMBLE_MOVES = 45;
const JUMBLE_MIN = 20;
/** Jumbling walks tried; the one that breaks the puzzle up most is played. */
const JUMBLE_WALKS = 2;
/** The jumbling walk never leaves fewer than this many of the 20 corners free. */
export const MIN_FREE = 3;
const JUMBLE_RULES = stopRules<Turn, BauhiniaState>(
  DODECA_ROTATIONS,
  PIECES.map((_, i) => i),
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

/** How mixed a dodecahedron-shaped puzzle is: shares of pieces in their own place and of stickers on their own face. */
export function mixing(state: BauhiniaState): { placed: number; home: number } {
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
  return { placed: placed / PIECES.length, home: home / all };
}

/** `count` random 120° turns, none of which cancels or joins up with an earlier one. */
export function randomThirds(model: BauhiniaModel, count: number, rng: () => number): StopTurn<Turn>[] {
  const out: StopTurn<Turn>[] = [];
  // Corners turned since the last turn that touched them: turning one of those again would be one turn.
  let spent = new Set<number>();
  while (out.length < count) {
    const axis = Math.floor(rng() * AXIS_COUNT);
    if (spent.has(axis)) continue;
    const dir: TurnDir = rng() < 0.5 ? 1 : -1;
    out.push({ turn: thirdTurn(model, axis, dir), dir });
    spent = new Set([...spent].filter((k) => !NEIGHBOURS[axis].includes(k)).concat(axis));
  }
  return out;
}

export function scramble(model: BauhiniaModel, rng: () => number = Math.random): Scramble {
  const state = BauhiniaState.solved(model);
  const turns: NamedTurn[] = [];
  const play = ({ turn, dir }: StopTurn<Turn>) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  };
  randomThirds(model, MIX_MOVES, rng).forEach(play);
  const mixed = turns.length;
  const options = { moves: JUMBLE_MOVES, minMoves: JUMBLE_MIN, minFree: MIN_FREE, walks: JUMBLE_WALKS };
  jumbleWalk(state, JUMBLE_RULES, rng, options, turns[mixed - 1].axis).moves.forEach(play);
  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new BauhiniaModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ axis: t.axis, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: BauhiniaModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ axis: t.axis, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
