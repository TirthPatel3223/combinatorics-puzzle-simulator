/**
 * A scramble of real turns from the solved puzzle, all of them listed and played.
 *
 * The rings are only whole while the corners on their side point outwards, so the wedges are mixed first: in every round each of the
 * four rings turns by a random amount and then a side turns by 180°, which hands half of either end to the other. A side can only cut
 * a ring in two places, so it takes many rounds until no wedge is next to its old neighbours. Afterwards the corners are mixed as on a
 * 2×2×2, by random quarter turns, and any ring that happens to be whole on the way turns again. That leaves the puzzle in one of its
 * shapes, as a real scramble does.
 */

import { formatMove } from './notation';
import { type FaceName, CamoState, FACES, type Move, RINGS, half, ringTurn } from './state';

/** Measured in tests/camosq2/scramble.test.ts: about as few old neighbours are left as in a random deal. */
export const WEDGE_ROUNDS = 32;
export const CORNER_TURNS = 14;

export interface Scramble {
  readonly moves: readonly Move[];
  readonly text: string;
}

type Random = () => number;
const pick = <T>(xs: readonly T[], random: Random): T => xs[Math.floor(random() * xs.length)];
const AXIS_OF: Readonly<Record<FaceName, number>> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
const SIDES: readonly FaceName[] = ['R', 'L', 'F', 'B'];

export function generateScramble(random: Random = Math.random, rounds = WEDGE_ROUNDS, cornerTurns = CORNER_TURNS): Scramble {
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
  const turnRings = (face: FaceName) => {
    for (const r of RINGS) make(ringTurn(face, r, steps()));
  };

  let side: FaceName | null = null;
  for (let n = 0; n < rounds; n++) {
    turnRings('U');
    turnRings('D');
    side = pick(SIDES.filter((f) => f !== side), random);
    make(half(side, 2));
  }

  let last: FaceName | null = side;
  for (let n = 0; n < cornerTurns; n++) {
    // Not the same line twice running: the opposite half does the same to the shape.
    const face: FaceName = pick(FACES.filter((f) => last === null || AXIS_OF[f] !== AXIS_OF[last]), random);
    make(half(face, pick([1, 1, 2, -1, -1] as const, random)));
    last = face;
    if (n === cornerTurns - 1) break;
    for (const f of state.freeFaces()) turnRings(f);
  }
  return { moves, text: moves.map(formatMove).join(' ') };
}
