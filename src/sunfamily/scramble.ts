/**
 * The scramble: real turns from solved. First short algorithms that part solved neighbours, chosen by a
 * search (parting.ts), then the jumbling walk all jumbling puzzles here end with (src/puzzle/jumble.ts).
 * tools/sunfamily/mixing.gen.ts measures the result.
 */

import { jumbleWalk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { SCRAMBLE } from './config';
import { blockLabels } from './mixing';
import { partNeighbours } from './parting';
import { type Model, type Move, SunState } from './state';

export interface ScrambleStep {
  readonly move: Move;
  /** The pieces the turn carries (saves finding them again). */
  readonly moving: readonly number[];
}

const STEPS = [1, -1, 2, -2, 3, -3, 4, -4, 5];

export function scramble(model: Model, seed: number, options: Partial<Record<keyof typeof SCRAMBLE, number>> = {}): ScrambleStep[] {
  const o = { ...SCRAMBLE, ...options };
  const rand = mulberry32(seed);
  const state = SunState.solved(model);
  const out: ScrambleStep[] = [];
  for (const move of partNeighbours(model, rand, o)) out.push({ move, moving: state.apply(move)! });
  const walk = jumbleWalk<SunState, Move, number>(
    state,
    {
      clone: (s) => s.clone(),
      apply: (s, m) => void s.apply(m),
      free: (s) => s.freeFaces(),
      moves: (_, face) => STEPS.map((k) => ({ face, k })),
      labels: blockLabels,
    },
    rand,
    { moves: 20, minMoves: 12, minFree: o.minFreeFaces },
    out[out.length - 1]?.move.face,
  );
  for (const move of walk.moves) out.push({ move, moving: state.apply(move)! });
  return out;
}
