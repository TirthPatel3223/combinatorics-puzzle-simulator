/**
 * Every puzzle of the prisms engine (src/prisms), one adapter each: the ShengShou and mf8 Pentahedra, the J2 prism, the
 * Jumble Prisms, the Pyramid Towers, the Rhomdo Plus and the Star Barrel (the list in PRISMS).
 *
 * The engine is a fork of the assorted engine, like src/cubemods, so the adapter is the one of cubemods-family.ts
 * (`ForkPuzzle`), given this engine's own functions. See that file for what a token, a sticker, a place and a tangent are.
 *
 *   tokens   one plain turn each way per grip (`State.step` of one step: on the prisms that shift, the app's own click makes
 *            two such steps unless its half-turn switch is on; one step is the primitive action, two are the same token twice),
 *            and on the jumbling puzzles the turn to the next stop each way.
 *   hidden   the pieces no face shows are kept by the engine where `Spec.hidden` is set, and any piece across a layer's edge
 *            blocks it (`State.canTurn`): each gets a pseudo-sticker.
 */
import { PRISMS, type PrismId } from '../../../../src/prisms/ids';
import { modelOf } from '../../../../src/prisms/model';
import { resolveMove } from '../../../../src/prisms/notation';
import { specOf } from '../../../../src/prisms/specs';
import { State } from '../../../../src/prisms/state';
import { gap, normalAt } from '../../../../src/prisms/surface';
import type { EngineAdapter } from '../adapter';
import { type ForkMove, type Kit, familyOf, forkTokens } from './cubemods-family';

const PRISMS_KIT: Kit<State, ForkMove> = {
  app: 'prisms',
  entries: PRISMS,
  specOf: (id) => specOf(id as PrismId),
  modelOf: (spec) => modelOf(spec as ReturnType<typeof specOf>),
  solved: (model) => State.solved(model as ReturnType<typeof modelOf>),
  tokensOf: forkTokens,
  pose: (state, piece) => ({ id: state.orientation(piece), m: state.matrix(piece) }),
  move(state, move) {
    const turn = resolveMove(state, move);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn, false);
    return next;
  },
  gap,
  normalAt,
};

const family = familyOf(PRISMS_KIT);
export const puzzleOf = family.puzzleOf;
export const adapters: EngineAdapter<State>[] = family.adapters;
