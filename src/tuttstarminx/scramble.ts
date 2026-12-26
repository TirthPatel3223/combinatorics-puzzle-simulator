/**
 * Scrambling, in three stages; every turn is a legal one, listed and played from solved:
 *
 *  1. random third turns, which keep the shape and mix all four kinds of coloured piece;
 *  2. jumbling algorithms that leave the shape and come back to it, each in a random one of the 120
 *     orientations (60 rotations, plain or mirrored), with third turns between them;
 *  3. a jumbling walk of part-way stops (../puzzle/jumble.ts) that breaks the solid into small chunks.
 *
 * No scramble is published for this puzzle. The algorithms were found on this model by meeting in the
 * middle (tools/tuttstarminx/loops.gen.ts), so they are generated, not the maker's.
 */

import { ChunkMeter, type JumbleRules, jumbleWalk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { type Vec3, dot } from '../puzzle/vec';
import { GROUP, HEXAGONS, HEX_MAP, TURN_COUNT } from './geometry';
import { type AppliedTurn, type Notated, parseTurns, resolveAlgorithm, thirdTurn, turnOf } from './notation';
import { COLOURED } from './pieces';
import { StarminxState } from './state';

/** Sequences that jumble and return to the shape. What each does is checked in tests/tuttstarminx/engine.test.ts. */
export const ALGORITHMS: readonly { readonly name: string; readonly moves: string }[] = [
  { name: 'Jumble swap', moves: "A1+44.5 A4-164.5 A1' A4+164.5 A1-164.5" },
  { name: 'Three-part jumble', moves: "A4+75.5 B2-44.5 A1' B2+44.5 A1' A4-75.5" },
  { name: 'Jumble commutator', moves: "A1+44.5 A4' A1 A4 A1' A4' A1-44.5 A4" },
  { name: 'Star three-cycle', moves: "A1+164.5 A4' A1-164.5 A4' A1+164.5 A4' A1-164.5 A4'" },
  { name: 'Pentagon twist', moves: "A1+44.5 A4-164.5 A1 A4+164.5 A1-44.5 A4' A1' A4" },
];

export interface ScrambleOptions {
  /** Third turns at the start. */
  readonly thirds: number;
  /** Third turns after each algorithm. */
  readonly between: number;
  /** Most turns of the jumbling walk. */
  readonly jumble: number;
}
export const DEFAULT_SCRAMBLE: ScrambleOptions = { thirds: 60, between: 4, jumble: 40 };
/** Fewest parts the scramble leaves able to turn. */
export const MIN_FREE = 3;

export interface Scramble {
  readonly turns: readonly AppliedTurn[];
  /** Leading turns after which the puzzle is mixed but in shape. */
  readonly mixed: number;
}

/** MIRROR[h]: the hexagon that hexagon h is carried to by the mirror x -> -x. */
const MIRROR: readonly number[] = HEXAGONS.map((n) => {
  const m: Vec3 = [-n[0], n[1], n[2]];
  return HEXAGONS.findIndex((k) => dot(k, m) > 1 - 1e-6);
});

/** An algorithm in one of the 120 orientations; mirroring reverses every turn. */
export function orientAlgorithm(turns: readonly Notated[], o: number): Notated[] {
  const map = HEX_MAP[o % GROUP.length];
  const mirror = o >= GROUP.length;
  return turns.map((t) => ({ part: map[mirror ? MIRROR[t.part] : t.part], dir: mirror ? (-t.dir as 1 | -1) : t.dir, to: t.to }));
}

const meter = new ChunkMeter(GROUP);
export const chunkLabels = (s: StarminxState): number[] => COLOURED.map((i) => meter.label(s.matrix(i)));

const RULES: JumbleRules<StarminxState, AppliedTurn, number> = {
  clone: (s) => s.clone(),
  apply: (s, t) => void s.apply(t),
  free: (s) => s.freeParts(),
  moves: (s, part, rng) => s.stops(part, rng() < 0.5 ? 1 : -1).flatMap((x) => (Math.abs(x.angle) <= Math.PI ? [turnOf(part, x.angle)] : [])),
  labels: chunkLabels,
};

export function generateScramble(seed: number, options: ScrambleOptions = DEFAULT_SCRAMBLE): Scramble {
  const rng = mulberry32(seed);
  const state = StarminxState.solved();
  const turns: AppliedTurn[] = [];
  const play = (t: AppliedTurn) => {
    state.apply(t);
    turns.push(t);
  };
  // Parts more than 90 degrees apart commute, so a part may not come back until an overlapping one has turned.
  const thirds = (count: number) => {
    for (let i = 0; i < count; i++) {
      let part: number;
      do part = Math.floor(rng() * TURN_COUNT);
      while (redundant(turns, part));
      play(thirdTurn(part, rng() < 0.5 ? 1 : -1));
    }
  };
  thirds(options.thirds);
  if (options.between > 0) {
    for (const a of ALGORITHMS) {
      const p = parseTurns(a.moves);
      if (!p.ok) throw new Error(p.error);
      // The solid is in shape here, so any orientation is legal.
      let r: ReturnType<typeof resolveAlgorithm>;
      do r = resolveAlgorithm(state, orientAlgorithm(p.turns, Math.floor(rng() * 2 * GROUP.length)));
      while (!r.ok || redundant(turns, r.turns[0].part));
      r.turns.forEach(play);
      thirds(options.between);
    }
  }
  const mixed = turns.length;
  if (options.jumble > 0) {
    const walk = jumbleWalk(state, RULES, rng, { moves: options.jumble, minFree: MIN_FREE }, turns[turns.length - 1]?.part);
    walk.moves.forEach(play);
  }
  return { turns, mixed };
}

/** Would turning `part` now only add to its last turn (nothing overlapping has turned since)? */
export function redundant(turns: readonly { readonly part: number }[], part: number): boolean {
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i].part === part) return true;
    if (dot(HEXAGONS[turns[i].part], HEXAGONS[part]) > 0) return false;
  }
  return false;
}
