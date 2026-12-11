/**
 * Scrambling. No scramble for this puzzle was found from the maker or solvers, so the app makes its
 * own: runs of random turns with the published solving algorithms mixed in, each algorithm aimed at a
 * random part of the cube, and random turns at the end. Every turn is listed and played.
 *
 * The turns are 6 faces and 8 corners at two depths: a deep turn (UFR) and a turn of the small tip
 * (ufr). The two depths are independent: UFR ufr′ turns just the ring between them (a "slice" turn).
 * Every turn is legal from every position, so any run of turns is a real scramble.
 *
 * tools/grilles2/mixing.gen.ts compares this with a 3000-turn random walk.
 */

import { CORNERS, FACE_NORMAL, type Move, faceOfNormal } from './geometry';
import { FACE_IDS } from './config';
import { ALGORITHMS, parseSequence } from './notation';
import { ROTATIONS } from './cells';
import { mat3Vec } from '../puzzle/vec';

export type Rng = () => number;

/** Rounds of "random turns, then one algorithm", the random turns opening each, and those at the end. */
export const ROUNDS = 12;
export const RANDOM_PER_ROUND = 8;
export const CLOSING_RANDOM = 12;

const axisKey = (m: Move): string => (m.kind === 'face' ? m.face : `${m.depth}${m.corner}`);

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

/** A random turn: a face 30%, a deep corner turn 45%, a tip turn 25% (tip turns part the small pieces). */
function randomTurn(rng: Rng): Move {
  const kind = rng();
  const dir = rng() < 0.5 ? 1 : -1;
  if (kind < 0.3) return { kind: 'face', face: pick(rng, FACE_IDS), dir };
  return { kind: 'corner', corner: Math.floor(rng() * CORNERS.length), depth: kind < 0.75 ? 'deep' : 'tip', dir };
}

/** The same turns made after rotating the whole cube: an algorithm aimed somewhere else. */
export function rotated(moves: readonly Move[], rotation: number): Move[] {
  const r = ROTATIONS[rotation];
  return moves.map((m) => {
    if (m.kind === 'face') return { ...m, face: faceOfNormal(mat3Vec(r, FACE_NORMAL[m.face])) };
    const to = mat3Vec(r, CORNERS[m.corner].vertex);
    return { ...m, corner: CORNERS.findIndex((c) => c.vertex.every((v, k) => v === to[k])) };
  });
}

export interface ScrambleStep {
  readonly moves: readonly Move[];
  /** The algorithm these turns come from, or null for random turns. */
  readonly algorithm: string | null;
}

/** A scramble as runs of random turns and whole algorithms, in order. */
export function scrambleSteps(rng: Rng = Math.random): ScrambleStep[] {
  const algorithms = ALGORITHMS.filter((a) => a.scramble).map((a) => ({ name: a.name, moves: parseSequence(a.text) }));
  const steps: ScrambleStep[] = [];
  // Never the same face or corner depth twice running: such turns merge or cancel.
  let last = '';
  const randomRun = (count: number) => {
    const random: Move[] = [];
    while (random.length < count) {
      const m = randomTurn(rng);
      if (axisKey(m) === last) continue;
      last = axisKey(m);
      random.push(m);
    }
    steps.push({ moves: random, algorithm: null });
  };
  for (let round = 0; round < ROUNDS; round++) {
    randomRun(RANDOM_PER_ROUND);
    // Every algorithm comes round in turn; where it lands is random.
    const alg = algorithms[round % algorithms.length];
    let placed = rotated(alg.moves, Math.floor(rng() * ROTATIONS.length));
    while (axisKey(placed[0]) === last) placed = rotated(alg.moves, Math.floor(rng() * ROTATIONS.length));
    last = axisKey(placed[placed.length - 1]);
    steps.push({ moves: placed, algorithm: alg.name });
  }
  // Finish on random turns: an algorithm at the very end would leave its own neat pattern behind.
  randomRun(CLOSING_RANDOM);
  return steps;
}

export const scrambleMoves = (rng: Rng = Math.random): Move[] => scrambleSteps(rng).flatMap((s) => s.moves);
