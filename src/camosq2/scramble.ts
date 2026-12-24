/**
 * A scramble of real turns from the solved puzzle, all of them listed and played, in three stages.
 *
 * 1. The wedges. The rings are only whole while the corners on their side point outwards, so the wedges are mixed first: in every round
 *    each of the four rings turns by a random amount and then a side turns by 180°, which hands half of either end to the other. A side
 *    can only cut a ring in two places, so it takes many rounds until no wedge is next to its old neighbours.
 * 2. The corners. Between those rounds come algorithms of the 2×2×4 that move three or four corners and leave the ends whole.
 * 3. The jumble. A walk of quarter turns, and of any ring that happens to be whole on the way, that breaks the puzzle into ever smaller
 *    chunks (src/puzzle/jumble.ts): corners pointing three ways, their wedges out of line with them.
 */

import { ChunkMeter, type JumbleRules, jumbleWalk } from '../puzzle/jumble';
import { type Mat3, axisAngleMat3, mat3Mul } from '../puzzle/vec';
import { formatMove, parseSequence } from './notation';
import { type FaceName, CORNERS, CamoState, FACES, type Move, RINGS, WEDGES, half, invertMove, ringTurn } from './state';

/** Measured in tests/camosq2/scramble.test.ts: about as few old neighbours are left as in a random deal. */
export const WEDGE_ROUNDS = 32;
/** After this many rounds comes one corner algorithm. */
export const ROUNDS_PER_ALGORITHM = 6;
export const CORNER_ALGORITHMS = [
  "U B2 U' F2 U B2 U' F2", // three corners in a ring
  "R2 U' R2", // four corners
  "D L2 D' L2", // five corners
  'F2 U2 F2 U2', // six corners
] as const;
/** The jumble: the best of a few walks. */
export const LAST_STAGE = { moves: 28, minMoves: 16, walks: 3, choices: 6, heat: 0.02, patience: 8, minFree: 6 } as const;

/** The rotations that put the solved outline back on itself. */
const OUTLINE_GROUP: readonly Mat3[] = [0, 1, 2, 3].flatMap((q) => {
  const spin = axisAngleMat3([0, 1, 0], (q * Math.PI) / 2);
  return [spin, mat3Mul(spin, axisAngleMat3([1, 0, 0], Math.PI))];
});
const meter = new ChunkMeter(OUTLINE_GROUP);
/** At most 24 ways to hold a corner × 32 slots × 32 wedges. */
const wedgeLabels = new Map<number, number>();
/** Which rotation every corner and wedge has made, up to one that would leave the outline as it is. */
export function chunkLabels(state: CamoState): number[] {
  const out: number[] = [];
  for (let c = 0; c < CORNERS; c++) out.push(meter.label(state.turned[c]));
  // A wedge's rotation depends on how its corner is held, where in it the wedge is and where it came from: few cases, asked for often.
  for (const r of RINGS) {
    for (let s = 0; s < WEDGES; s++) {
      const t = state.turned[s >> 2];
      let held = 0;
      for (let i = 0; i < 6; i++) held = held * 3 + t[i] + 1;
      const key = (held * WEDGES + s) * WEDGES + state.wedges[r][s];
      let label = wedgeLabels.get(key);
      if (label === undefined) wedgeLabels.set(key, (label = meter.label(state.wedgeMatrix(r, s))));
      out.push(label);
    }
  }
  return out;
}

const AMOUNTS = [1, -1, 1, -1, 2] as const;
/** An axis is a line for the halves (two opposite ones give the same shape) or one ring. */
const JUMBLE: JumbleRules<CamoState, Move, string> = {
  clone: (s) => s.clone(),
  apply: (s, m) => s.apply(m),
  free: (s) => [...FACES, ...s.freeFaces().flatMap((f) => RINGS.map((r) => f + r))],
  moves: (_, a) =>
    a.length === 1 ? AMOUNTS.map((n) => half(a as FaceName, n)) : [1, 2, 3, 5, 6, 7].flatMap((n) => [ringTurn(a[0] as FaceName, a[1] as 'o' | 'i', n), ringTurn(a[0] as FaceName, a[1] as 'o' | 'i', -n)]),
  labels: chunkLabels,
  sameAxis: (a, b) => (a.length === 1 && b.length === 1 ? AXIS_OF[a as FaceName] === AXIS_OF[b as FaceName] : a === b),
};

export interface Scramble {
  readonly moves: readonly Move[];
  readonly text: string;
  /** Index of the first move of the jumble. */
  readonly lastStage: number;
}

type Random = () => number;
const pick = <T>(xs: readonly T[], random: Random): T => xs[Math.floor(random() * xs.length)];
const AXIS_OF: Readonly<Record<FaceName, number>> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
const SIDES: readonly FaceName[] = ['R', 'L', 'F', 'B'];

/** From one side to the next round the long axis. */
const NEXT: Readonly<Record<string, FaceName>> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' };

export function generateScramble(random: Random = Math.random, rounds = WEDGE_ROUNDS): Scramble {
  const state = CamoState.solved();
  const moves: Move[] = [];
  const make = (m: Move) => {
    state.apply(m);
    moves.push(m);
  };
  /** Any amount but none, up to half way round either way. */
  const steps = () => {
    const n = 1 + Math.floor(random() * 15);
    return n > 8 ? n - 16 : n;
  };

  let side: FaceName | null = null;
  for (let n = 0; n < rounds; n++) {
    for (const f of ['U', 'D'] as const) for (const r of RINGS) make(ringTurn(f, r, steps()));
    if (n % ROUNDS_PER_ALGORITHM === ROUNDS_PER_ALGORITHM - 1) {
      let alg = parseSequence(pick(CORNER_ALGORITHMS, random));
      for (let q = Math.floor(random() * 4); q > 0; q--) alg = alg.map((m) => (m.kind === 'half' ? half(NEXT[m.face], m.amount) : m));
      if (random() < 0.5) alg = alg.reverse().map(invertMove);
      alg.forEach(make);
      side = null;
    }
    side = pick(SIDES.filter((f) => f !== side), random);
    make(half(side, 2));
  }

  const lastStage = moves.length;
  moves.push(...jumbleWalk(state, JUMBLE, random, LAST_STAGE, side ?? undefined).moves);
  return { moves, text: moves.map(formatMove).join(' '), lastStage };
}
