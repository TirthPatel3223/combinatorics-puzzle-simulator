/**
 * The jumbling algorithms the scramble of the MF8 & Vergo Pentagram is built from.
 *
 * Each leaves the dodecahedron with a jumbling stop, turns pieces while it is out of shape, and comes back
 * to it. A plain 120° turn moves 28 pieces that all sit under one corner; these scatter the pieces they
 * move over the puzzle, or move few of them. The AJ Bauhinia Dodecahedron II has the same 20 axes and stops, so
 * the sequences found on its engine work here too, checked on this one (tests/pentagram/engine.test.ts pins what
 * each does). No published jumbling algorithms for the puzzle were found.
 *
 * All start and end in the dodecahedron with every corner free, so they can follow each other in any order,
 * and each can be played from any of the puzzle's 120 sides (60 rotations, and mirrored), forwards or backwards.
 */

import { type Mat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, DODECA_ROTATIONS } from './geometry';
import { parseSequence, resolveMove } from './notation';
import { type PentagramModel, PentagramState, type Turn, invertTurn } from './state';

export interface Algorithm {
  readonly name: string;
  readonly text: string;
}

export const ALGORITHMS: readonly Algorithm[] = [
  { name: 'Small cycle', text: 'D4+ A4- D A4+ D2+' },
  { name: 'Small split', text: "D4+ A4- D' A4+ D2+" },
  { name: 'Three corners', text: "D2- L2- S L4- D-" },
  { name: 'Three corners, near', text: 'D2- F2- D4- N F4-' },
  { name: 'Two corners', text: 'D2- G2- D4- I G-' },
  { name: 'Four corners', text: "D4+ L A K A' D-" },
  { name: 'Four corners, near', text: "D4+ F A K A' D-" },
  { name: 'Scattered cap', text: 'E2+ N4- P2+ O P2- N4+ E2-' },
  { name: 'Scattered cap, two setups', text: "J4+ H' C N C' H J4-" },
  { name: 'Far cycle', text: "M- F' D E J' E' J D' F M+" },
];

/** The 120 symmetries of the dodecahedron: its 60 rotations, and the same turned inside out (mirrored). */
export const SYMMETRIES: readonly Mat3[] = [...DODECA_ROTATIONS, ...DODECA_ROTATIONS.map((g) => g.map((x) => -x) as unknown as Mat3)];

/** Parse `text` and play it from solved, returning the turns. */
export function playSequence(model: PentagramModel, text: string): Turn[] {
  const state = PentagramState.solved(model);
  return parseSequence(text).map((move, i) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Move ${i + 1} is blocked in "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

/** The same turn the short way round. */
function shortest(t: Turn): Turn {
  return { ...t, angle: Math.atan2(Math.sin(t.angle), Math.cos(t.angle)) };
}

const prepared = new WeakMap<PentagramModel, Map<string, Turn[]>>();

/** The turns of an algorithm as seen after moving the whole puzzle by `symmetry`, or undoing it. */
export function algorithmTurns(model: PentagramModel, algorithm: Algorithm, symmetry: Mat3, inverse: boolean): Turn[] {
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
