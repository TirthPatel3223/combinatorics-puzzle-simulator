import { mulberry32 } from '../puzzle/moves';
import { MECH_FACES, MECH_FACE_ORDER, type MechFace } from './geometry';
import { formatAlgorithm, parseAlgorithm } from './notation';
import { type Depth, type DuoMove, DuoState } from './state';

/**
 * A random walk of turns does not scramble this puzzle: the first quarter turn of a side face locks
 * the thin layers, and the two halves of a piece stay together. So the scramble follows the order a
 * solver teaches (see docs/duo-axis-cube.md):
 *
 *  1. thin layers and U/D turns, with the sides only turned 180°, to mix the halves of the U and D
 *     layers;
 *  2. short "swap" sequences that carry middle-layer edges up or down while keeping the thin layers
 *     free, each followed by more mixing, so the middle edges' halves are split up too;
 *  3. ordinary quarter turns of all six faces, which locks the thin layers again.
 */

/** Quarter-turn sequences found by `tools/duoaxis/find_swaps.gen.ts`. */
export const SWAP_SEQUENCES: readonly (readonly DuoMove[])[] = [
  'R2 F R2 L2 B',
  'L2 F U2 D2 B',
  'F2 R U2 D2 L',
  'B2 R F2 B2 L',
  'R U2 F2 D2 L',
  'R U2 B2 U2 R',
  "R F2 U2 F2 R'",
  'R F2 D2 B2 L',
  "R' U2 F2 D2 L'",
  "R' F2 U2 B2 L'",
].map(parseAlgorithm);

/** Face letters after a quarter turn of the whole puzzle about the U/D axis. */
const Y_ROTATION: Readonly<Record<MechFace, MechFace>> = { U: 'U', D: 'D', R: 'F', F: 'L', L: 'B', B: 'R' };

export function rotateSequence(seq: readonly DuoMove[], quarters: number): DuoMove[] {
  return seq.map((move) => {
    let face = move.face;
    for (let i = 0; i < quarters; i++) face = Y_ROTATION[face];
    return { ...move, face };
  });
}

/** True when every thin layer can turn. */
export function thinLayersFree(state: DuoState): boolean {
  return (['U', 'D'] as const).every((f) => state.checkTurn(f, 1).ok && state.checkTurn(f, 2).ok);
}

const MIXING_MOVES: readonly DuoMove[] = [
  ...(['U', 'D'] as const).flatMap((face) =>
    ([0, 1, 2] as Depth[]).flatMap((depth) => ([1, -1, 2] as const).map((turns) => ({ face, depth, turns }))),
  ),
  ...(['R', 'L', 'F', 'B'] as const).map((face) => ({ face, depth: 0 as Depth, turns: 2 as const })),
];

export interface DuoScramble {
  readonly moves: DuoMove[];
  readonly text: string;
  readonly state: DuoState;
}

export interface DuoScrambleOptions {
  readonly openingMoves: number;
  readonly swaps: number;
  readonly movesPerSwap: number;
  readonly faceTurns: number;
}

export const DEFAULT_SCRAMBLE: DuoScrambleOptions = {
  openingMoves: 20,
  swaps: 5,
  movesPerSwap: 9,
  faceTurns: 22,
};

export function generateDuoScramble(
  seed = Date.now(),
  opts: DuoScrambleOptions = DEFAULT_SCRAMBLE,
): DuoScramble {
  const rng = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const state = DuoState.solved();
  const moves: DuoMove[] = [];
  const groups: string[] = [];

  // Turns about one axis commute, so a layer must not come back before another axis has moved:
  // otherwise "R2 L2 R2" would just be a long way of writing L2.
  let runAxis = -1;
  let runLayers = new Set<string>();
  const layerOf = (m: DuoMove) => `${m.depth}${m.face}`;
  const repeats = (m: DuoMove) => MECH_FACES[m.face].axis === runAxis && runLayers.has(layerOf(m));
  const note = (m: DuoMove) => {
    if (MECH_FACES[m.face].axis !== runAxis) {
      runAxis = MECH_FACES[m.face].axis;
      runLayers = new Set();
    }
    runLayers.add(layerOf(m));
  };

  const commit = (seq: readonly DuoMove[]) => {
    for (const m of seq) {
      if (!state.apply(m)) throw new Error(`Scramble produced a blocked turn`);
      moves.push(m);
      note(m);
    }
  };

  /** Random turns that never lock the thin layers. */
  const mix = (count: number) => {
    const seq: DuoMove[] = [];
    while (seq.length < count) {
      // Thin turns are what separate halves, so draw them as often as the face turns.
      const thin = rng() < 0.55;
      const move = pick(MIXING_MOVES.filter((m) => (m.depth !== 0) === thin));
      if (repeats(move)) continue;
      commit([move]);
      seq.push(move);
    }
    groups.push(formatAlgorithm(seq));
  };

  /** Apply the first swap sequence (in random order) that keeps the thin layers free. */
  const swap = () => {
    const candidates = SWAP_SEQUENCES.flatMap((s) => [0, 1, 2, 3].map((k) => rotateSequence(s, k)));
    while (candidates.length > 0) {
      const [seq] = candidates.splice(Math.floor(rng() * candidates.length), 1);
      const trial = state.clone();
      if (repeats(seq[0]) || !seq.every((m) => trial.apply(m)) || !thinLayersFree(trial)) continue;
      commit(seq);
      groups.push(`(${formatAlgorithm(seq)})`);
      return;
    }
  };

  mix(opts.openingMoves);
  for (let i = 0; i < opts.swaps; i++) {
    swap();
    mix(opts.movesPerSwap);
  }

  const finale: DuoMove[] = [];
  while (finale.length < opts.faceTurns) {
    const move: DuoMove = { face: pick(MECH_FACE_ORDER), depth: 0, turns: pick([1, -1, 2] as const) };
    if (repeats(move)) continue;
    commit([move]);
    finale.push(move);
  }
  groups.push(formatAlgorithm(finale));

  return { moves, text: groups.join(' '), state };
}
