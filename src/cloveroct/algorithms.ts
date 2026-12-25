/**
 * The algorithms the scramble of the VeryPuzzle Clover Octahedron Fragmentation is built from.
 *
 * Every turn of this puzzle changes its shape, so pieces trade places inside the octahedron only through
 * sequences that leave the shape and come back to it. These were found on the engine by
 * tools/cloveroct/search.gen.ts; none is shorter than six turns. tests/cloveroct/engine.test.ts pins what each
 * one does. No published algorithms for the puzzle were found.
 *
 * All start and end in the octahedron with every disc free, so they can follow each other in any order, and
 * each can be played in any of the puzzle's 48 symmetries, forwards or backwards.
 */

import { type Mat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, OCTA_ROTATIONS } from './geometry';
import { parseSequence, resolveMove } from './notation';
import { type CloverOctModel, CloverOctState, type Turn, invertTurn } from './state';

export interface Algorithm {
  readonly name: string;
  readonly text: string;
}

/** A lens is the overlap of the two discs of an edge: a bar over the ridge and a tip on either side. */
export const ALGORITHMS: readonly Algorithm[] = [
  { name: 'Tip and lens swap', text: "LU' UL' LU' UR UL UR" },
  { name: 'Tip cycle with edges', text: "UR' DR' RD' RU' RD DR RU UR" },
  { name: 'Lens cycle', text: "UL' RD' RU' UR' RU RD UR UL" },
  { name: 'Tip cycle', text: "RF' FR' RF' RU' UR' RU' RF FR RF RU UR RU" },
  { name: 'Edge tip cycle', text: "RB- RD' DR' RD' RB+ RU' UR' RU' RB- RD DR RD RB+ RU UR RU" },
  { name: 'Leaf and lens cycle', text: 'RU+ RF2+ RU3+ RF2- RU- RB2- RU3- RB2+ RF+ RD2+ RF3+ RD2- RF- RU2- RF3- RU2+' },
  { name: 'Leaf swap', text: "RF' FR' RF' RU2- RF- FR' RF+ RU2+ RD2+ RF+ FR RF- RD2- RU2- RF- FR RF+ RU2+" },
];

/** The 48 symmetries of the octahedron: its 24 rotations, and the same turned inside out (mirrored). */
export const SYMMETRIES: readonly Mat3[] = [...OCTA_ROTATIONS, ...OCTA_ROTATIONS.map((g) => g.map((x) => -x) as unknown as Mat3)];

/** Parse `text` and play it from solved, returning the turns. */
export function playSequence(model: CloverOctModel, text: string): Turn[] {
  const state = CloverOctState.solved(model);
  return parseSequence(text).map((move, i) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Move ${i + 1} is blocked in "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

/** The same turn the short way round. */
function shortest(t: Turn): Turn {
  return Math.abs(Math.abs(t.angle) - Math.PI) < 1e-9 ? t : { ...t, angle: Math.atan2(Math.sin(t.angle), Math.cos(t.angle)) };
}

const prepared = new WeakMap<CloverOctModel, Map<string, Turn[]>>();

/** The turns of an algorithm as seen after moving the whole puzzle by `symmetry`, or undoing it. */
export function algorithmTurns(model: CloverOctModel, algorithm: Algorithm, symmetry: Mat3, inverse: boolean): Turn[] {
  let known = prepared.get(model);
  if (!known) prepared.set(model, (known = new Map()));
  let turns = known.get(algorithm.text);
  if (!turns) known.set(algorithm.text, (turns = playSequence(model, algorithm.text).map(shortest)));
  if (inverse) turns = [...turns].reverse().map((t) => invertTurn(model, t));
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
