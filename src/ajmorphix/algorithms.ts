/**
 * The algorithms the scramble of the AJ Clover Mastermorphix Plus is built from.
 *
 * Every turn of this puzzle jumbles it. Pieces trade places inside the tetrahedron only through sequences
 * that leave the shape and come back to it, which random turns practically never do.
 * These were found on the engine by tools/aj-clover-mastermorphix-plus/search.gen.ts; none is shorter
 * than seven turns. tests/ajmorphix/algorithms.test.ts pins what each one does. No published algorithms for
 * the puzzle were found.
 *
 * All start and end in the tetrahedron with every disc free, so they can follow each other in any order,
 * and each can be played in any of the puzzle's 24 symmetries, forwards or backwards.
 */

import { type Mat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, TETRA_ROTATIONS } from './geometry';
import { parseSequence, resolveMove } from './notation';
import { type AjMorphixModel, AjMorphixState, type Turn, invertTurn } from './state';

export interface Algorithm {
  readonly name: string;
  readonly text: string;
}

/** A lens is the overlap of two discs: strip and petal on a face, a middle between two halves over an edge. */
export const ALGORITHMS: readonly Algorithm[] = [
  { name: 'Lens swaps', text: 'BG- BY2- BG2- BY3- GB3+ BG3+ GB2+' },
  { name: 'Edge cycle', text: 'GB2- YB3- YG3- GY2- YG3+ YB3+ GY2+ GB2+' },
  { name: 'Face lens cycle', text: 'GB2- RB3- BR3- BG2- BR3+ RB3+ BG2+ GB2+' },
  { name: 'Face lens swaps', text: 'RG2- GR2- GB- GR- RG4+ GR3+ RG3+ GB+' },
  { name: 'Centre cycle', text: 'GB2- BR3- RB2- BR2- BG2- BR2+ RB2+ BR3+ BG2+ GB2+' },
  { name: 'Petal split', text: 'GB4- GY3- YG4- YB- YG3- YB+ GY+ YG2+ GY2+ GB4+' },
  { name: 'Petal cycle', text: 'GB- GR4- GB4- GR- BG3- GB3- BG4- GB2- GR+ GB2+ BG4+ GB2+ GR4+ GB+ BG3+' },
  { name: 'Edge split', text: 'GB2- GY3- BG2- GB2- GY3- GB- BG- GB2- BG+ GY+ GB3+ GY2+ GB2+ BG2+ GY3+ GB2+' },
  { name: 'Half swap', text: 'GB2- GY- GB2- GY4- GB3- YG2- GY2- YG3- GY- YG3+ GY3+ GB3+ GY2+ YG2+ GB2+ GY3+ GB2+' },
];

/** The 24 symmetries of the tetrahedron: its 12 rotations, and the same after swapping x and y (a mirror). */
export const SYMMETRIES: readonly Mat3[] = [...TETRA_ROTATIONS, ...TETRA_ROTATIONS.map((g) => mat3Mul(g, [0, 1, 0, 1, 0, 0, 0, 0, 1]))];

/** Parse `text` and play it from solved, returning the turns. */
export function playSequence(model: AjMorphixModel, text: string): Turn[] {
  const state = AjMorphixState.solved(model);
  return parseSequence(text).map((move, i) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Move ${i + 1} is blocked in "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

/** The same turn the short way round. */
function shortest(t: Turn): Turn {
  const a = Math.atan2(Math.sin(t.angle), Math.cos(t.angle));
  return { ...t, angle: a };
}

/** The turns of an algorithm as seen after moving the whole puzzle by `symmetry`, or undoing it. */
export function algorithmTurns(model: AjMorphixModel, algorithm: Algorithm, symmetry: Mat3, inverse: boolean): Turn[] {
  let turns = playSequence(model, algorithm.text).map(shortest);
  if (inverse) turns = turns.reverse().map((t) => invertTurn(model, t));
  const back = mat3Transpose(symmetry);
  const mirror = dot(cross(mat3Vec(symmetry, [1, 0, 0]), mat3Vec(symmetry, [0, 1, 0])), mat3Vec(symmetry, [0, 0, 1])) < 0;
  return turns.map((t) => {
    const a = mat3Vec(symmetry, AXES[t.axis]);
    return {
      axis: AXES.findIndex((b) => dot(a, b) > 1 - 1e-6),
      angle: mirror ? -t.angle : t.angle,
      rotId: model.table.intern(mat3Mul(symmetry, mat3Mul(model.table.get(t.rotId), back))),
    };
  });
}
