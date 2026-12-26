import { CUBE_ROTATIONS } from '../curvy/pieces';
import { ChunkMeter, type JumbleRules, jumbleWalk } from '../puzzle/jumble';
import { TIMING } from './config';
import { EDGES, type EdgeName, OPPOSITE } from './geometry';
import { type AppliedTurn, formatTurns, resolveTurn } from './notation';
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
 *  - `jumble`: the same, then a walk of jumble stops and 180° turns that breaks the shape up.
 */
export const HALF_TURNS = 80;
/** Most turns of the jumbling walk. */
export const JUMBLE_TURNS = 40;
/** A jumble scramble never leaves fewer grips than this able to turn. */
export const MIN_FREE = 2;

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

const meter = new ChunkMeter(CUBE_ROTATIONS);

const JUMBLE_RULES: JumbleRules<DecethState, AppliedTurn, EdgeName> = {
  clone: (s) => s.clone(),
  apply: (s, t) => void s.apply(t, false),
  free: (s) => s.freeEdges(),
  moves: (s, edge, rng) => {
    const r = resolveTurn(s, { edge, layer: 'cap', kind: rng() < 0.75 ? 'stop' : 'half', dir: rng() < 0.5 ? 1 : -1 });
    return r.ok ? [r.turn] : [];
  },
  labels: (s) => Array.from(s.orient, (id) => meter.label(s.model.table.get(id))),
};

/**
 * Jumble a mixed cube: a walk of stops and 180° turns that breaks it into ever smaller chunks (see
 * puzzle/jumble.ts), keeping at least MIN_FREE grips turnable.
 */
function jumble(start: DecethState, prefix: readonly AppliedTurn[], rng: () => number): Scramble {
  const walk = jumbleWalk(start, JUMBLE_RULES, rng, { moves: JUMBLE_TURNS, minFree: MIN_FREE, walks: 3 }, prefix[prefix.length - 1].edge);
  const turns = [...prefix, ...walk.moves];
  return { kind: 'jumble', turns, text: formatTurns(turns), state: walk.state };
}
