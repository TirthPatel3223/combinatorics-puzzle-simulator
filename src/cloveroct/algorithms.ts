/**
 * The algorithms the scramble of the VeryPuzzle Clover Octahedron Fragmentation is built from.
 *
 * Every turn of this puzzle changes its shape, so pieces trade places inside the octahedron only through
 * sequences that leave the shape and come back to it. These were found on the engine by
 * tools/cloveroct/search.gen.ts and deep.gen.ts; none is shorter than six turns. tests/cloveroct/engine.test.ts pins what each
 * one does. No published algorithms for the puzzle were found.
 *
 * All start and end in the octahedron with every disc free, so they can follow each other in any order, and
 * each can be played in any of the puzzle's 48 symmetries, forwards or backwards.
 */

import { type Mat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, OCTA_ROTATIONS } from './geometry';
import { parseSequence, resolveMove } from './notation';
import { type CloverOctModel, CloverOctState, type Turn, invertTurn } from './state';

/**
 * What an algorithm is for. `petals` and `leaves` work on everything round one vertex (R as written); `mix` ones part
 * pieces those carry along together: nothing but the leaf split ever takes a leaf's tip off its bar, and
 * nothing but the lens splits a lens's. The far ones carry kites, slivers and leaves to another vertex.
 */
export type AlgorithmRole = 'petals' | 'leaves' | 'mix';

export interface Algorithm {
  readonly name: string;
  readonly role: AlgorithmRole;
  readonly text: string;
}

/** A lens is the overlap of the two discs of an edge: a bar over the ridge and a tip on either side. */
export const ALGORITHMS: readonly Algorithm[] = [
  { name: 'Petal flip', role: 'petals', text: 'RD- RF+ RD+ RF- RU+ RF- RU- RF+ RU+ RF- RU- RF+ RD+ RB- RD- RB+ RU+ RF- RU- RF+ RB- RD+ RB+ RD- RB+ RU- RB- RU+' },
  { name: 'Petal flip with edge tips', role: 'petals', text: "RU' UR' RU2+ RB+ RU2- UR' RU' RB- RU+ RF- RU- RF+ RU- RB+ RU2- UR RU2+ RB- RU+ RF- RU UR RU2- RF+ RU- RB- RD+ RB+ RD-" },
  { name: 'Petal flip with tips', role: 'petals', text: "RU- RB+ RU2- UR' RU' RB- RU+ RF- RU- RF+ RU' UR' RU2+ RB+ RU2- UR RU2+ RB- RU+ RF- RU UR RU2- RF+ RU- RB- RD+ RB+ RD-" },
  { name: 'Leaf and lens cycle', role: 'leaves', text: 'RU+ RF2+ RU3+ RF2- RU- RB2- RU3- RB2+ RF+ RD2+ RF3+ RD2- RF- RU2- RF3- RU2+' },
  { name: 'Leaf, lens and tip cycle', role: 'leaves', text: "RF2+ UR' RU3- RF2- RU- RB2- RU3+ RB2+ RU2- UR' RU' RD DR RD- RF3- RD2- DR RF- RU2- RF3+ RU2+ RF+" },
  { name: 'Leaf cycle with tips', role: 'leaves', text: "RF2+ UR' RU3- RF2- RU- RB2- RU3+ RB2+ RU+ DR' RD2+ RF3- RD2- DR RF- RU2- RF3+ RU2+ UR RF+" },
  { name: 'Leaf split', role: 'mix', text: "FL' LD2- LF- FL2+ FU+ FL2- LF+ LD2+ LU2+ LF+ FL2+ FU- FL2- LF- LU2- LD2- LF- FL2+ FU+ FL2- LF+ LD3- LF FL2+ FU- FL2- LF LD- FL" },
  { name: 'Lens split', role: 'mix', text: "RF' RB' RF' RB' RU' UR' RU' RF' RB' RF' RB' RU' UR' RU' RB RF RB RF RU UR RU RB RF RB RF RU UR RU" },
  { name: 'Lens split with edge tips', role: 'mix', text: "RF' RB' RF' RB' RU' UR' RU' RF' RB' RF' RB' UR' RU' RD' UR RU RD RB RF RB RF RU UR RU RB RF RB RF" },
  { name: 'Kite split', role: 'mix', text: "RB+ RU- RB- RU2- UR- UF+ UR2- RU' RF- RU' UR' RU' RF+ RU UR RU2+ RB+ RU2- UR2+ UF- UR+ RU RB-" },
  { name: 'Far kite and tip swap', role: 'mix', text: "RU- RB+ RU2- UF+ UR' RU2+ RB- RU2- UR' RU UR RU UR UF- UR RU UR" },
  { name: 'Far kite cycle', role: 'mix', text: "RF- RU+ RF+ RU- RB+ RU' UR- UF+ UR2- RU' RB- RU UR2+ UF- UR+ RU2- RF- RU- RF+" },
  { name: 'Far kite and leaf swap', role: 'mix', text: "RU- RB2- RU3- RB2+ UF+ UR' RU- RF3+ RU+ UR' RU- RF3- RU+ RB2- UR RU3+ RB3- RU2- UR UF- RU2+ RB- RU+" },
  { name: 'Far leaf and lens swap', role: 'mix', text: "RU2+ RB+ BL2+ BD3- BL3+ BD3+ BL2- BR' RB- BL3+ BR BL- BD3- BL3- BD3+ BL2- RU2-" },
  { name: 'Far leaf and tip swap', role: 'mix', text: "RB' BD2- BL3+ BD2+ BL2- BR' RB+ RU3+ RB2+ BR' RB' BL2+ BD2- BL3- BD2+ BR RB BR RB2- RU3- RB2+" },
  { name: 'Kite and tip swap', role: 'mix', text: "RU' UR' RU' RF- RU' UR' RU' RF+ RB+ RU- RB- RU2- UR RU RF- RU UR RU RF+ RU- RB+ RU+ RB-" },
  { name: 'Kite and lens swap', role: 'mix', text: "RF- RU' UR' RU' RF+ RB+ UR' RU- RB- RU2- RD' UR' RU RD RF- RU UR RU RF+ RU- RB+ RU+ RB-" },
  { name: 'Sliver and lens swap', role: 'mix', text: "RF- RU+ RF+ RU2+ UR' RU' RD+ RB- RD- RB+ RU' UR' RU' RB- RD+ RB+ RD2+ RU UR RD RU2- RF- RU- UR RF+" },
  { name: 'Tip and lens swap', role: 'mix', text: "LU' UL' LU' UR UL UR" },
  { name: 'Tip cycle with edges', role: 'mix', text: "UR' DR' RD' RU' RD DR RU UR" },
  { name: 'Lens cycle', role: 'mix', text: "UL' RD' RU' UR' RU RD UR UL" },
  { name: 'Tip cycle', role: 'mix', text: "RF' FR' RF' RU' UR' RU' RF FR RF RU UR RU" },
  { name: 'Edge tip cycle', role: 'mix', text: "RB- RD' DR' RD' RB+ RU' UR' RU' RB- RD DR RD RB+ RU UR RU" },
  { name: 'Leaf swap', role: 'mix', text: "RF' FR' RF' RU2- RF- FR' RF+ RU2+ RD2+ RF+ FR RF- RD2- RU2- RF- FR RF+ RU2+" },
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
