import { TIMING } from './config';
import { EDGES, type EdgeName, OPPOSITE } from './geometry';
import { type AppliedTurn, type Notated, formatTurns, resolveTurn } from './notation';
import type { DecethModel } from './pieces';
import { DecethState } from './state';

/**
 * How the DeCETH is scrambled.
 *
 * There is no official (WCA) scramble. Solvers on the TwistyPuzzles forum mix it with 180° turns,
 * which keep the cube shape and still reach every position of every piece type (jumbling breaks no
 * orbit restrictions on this puzzle, per Matt Galla). Jumbling it as well is a separate, much harder
 * challenge: the shape changes and grips jam.
 *
 *  - `scramble`: random 180° edge turns. Measured on this model, every piece type is spread evenly
 *    after about 40; twice that is used. The length is 80 or 81 at random, because each turn flips the
 *    permutation parity and a fixed length would always leave the same parity.
 *  - `jumble`: the same, then random legal jumble stops and 180° turns until the shape is broken.
 */
export const HALF_TURNS = 80;
export const JUMBLE_TURNS = 14;
/** A jumble scramble never leaves fewer grips than this able to turn. */
export const MIN_FREE = 3;

export type ScrambleKind = 'shape' | 'jumble';

export interface Scramble {
  readonly kind: ScrambleKind;
  readonly turns: AppliedTurn[];
  readonly text: string;
  /** The state the scramble leads to (from solved). */
  readonly state: DecethState;
}

/** Time for each turn when a scramble of `count` turns is played: the longer it is, the faster. */
export const scrambleMoveMs = (count: number): number =>
  Math.min(TIMING.scrambleMaxMoveMs, Math.max(TIMING.scrambleMinMoveMs, TIMING.scrambleMs / count));

const halfTurn = (edge: EdgeName): AppliedTurn => ({
  edge,
  layer: 'cap',
  kind: 'half',
  dir: 1,
  angle: -Math.PI,
  c: -1,
  s: 0,
});

/**
 * Random edges with no wasted turns: never the same edge twice running, and not X Y X where X and Y
 * are opposite (their caps don't touch, so they commute and the two X turns would cancel).
 */
export function randomEdges(n: number, rng: () => number): EdgeName[] {
  const out: EdgeName[] = [];
  while (out.length < n) {
    const e = EDGES[Math.floor(rng() * EDGES.length)];
    const last = out[out.length - 1];
    if (e === last || (e === out[out.length - 2] && last === OPPOSITE[e])) continue;
    out.push(e);
  }
  return out;
}

export function generateScramble(model: DecethModel, rng: () => number, kind: ScrambleKind = 'shape'): Scramble {
  const state = DecethState.solved(model);
  const count = HALF_TURNS + (rng() < 0.5 ? 0 : 1);
  const turns = randomEdges(count, rng).map(halfTurn);
  for (const t of turns) state.apply(t, false);
  if (kind === 'jumble') return jumble(state, turns, rng);
  return { kind, turns, text: formatTurns(turns), state };
}

/**
 * Add random jumbling to a mixed cube: each turn is a stop clockwise or anticlockwise, or a 180°,
 * on a free grip (never the one just used), keeping at least MIN_FREE grips turnable afterwards.
 */
function jumble(start: DecethState, prefix: readonly AppliedTurn[], rng: () => number): Scramble {
  let state = start;
  const turns = [...prefix];
  let last: EdgeName = turns[turns.length - 1].edge;
  let jumbled = 0;
  // Keep going past JUMBLE_TURNS in the rare case the walk happens to end back in cube shape.
  while (jumbled < JUMBLE_TURNS || (state.isCubeShape() && jumbled < 3 * JUMBLE_TURNS)) {
    const options: Notated[] = state
      .freeEdges()
      .filter((e) => e !== last)
      .flatMap((edge): Notated[] => [
        { edge, layer: 'cap', kind: 'stop', dir: 1 },
        { edge, layer: 'cap', kind: 'stop', dir: -1 },
        { edge, layer: 'cap', kind: 'half', dir: 1 },
      ]);
    // Stops are listed twice as often as half turns, so try them in a weighted random order.
    const order = options
      .map((n) => ({ n, key: rng() ** (n.kind === 'stop' ? 0.5 : 2) }))
      .sort((a, b) => b.key - a.key);
    let done: { next: DecethState; turn: AppliedTurn } | null = null;
    for (const { n } of order) {
      const r = resolveTurn(state, n);
      if (!r.ok) continue;
      const next = state.clone();
      next.apply(r.turn, false);
      if (next.freeEdges().length < MIN_FREE) continue;
      done = { next, turn: r.turn };
      break;
    }
    if (!done) break;
    state = done.next;
    turns.push(done.turn);
    last = done.turn.edge;
    jumbled++;
  }
  return { kind: 'jumble', turns, text: formatTurns(turns), state };
}
