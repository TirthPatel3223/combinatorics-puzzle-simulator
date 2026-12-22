/**
 * Scrambling for the LanLan AJ Clover Mastermorphix Plus Cube, following how solvers scramble the real one:
 *
 *   1. Cube-shape mixing: 180° turns of both layers. On its own this never takes a petal or a
 *      centre out of its orbit of 6 positions.
 *   2. Jumble blocks (`X Y M Y' X'`): two jumbling turns, a 180° turn, then the jumbles undone.
 *      The cube shape comes back, but petals and centres have crossed between orbits. Each block is
 *      played in a random cube orientation, with a few 180° turns between blocks.
 *   3. Shape shift: unpaired jumbling turns that leave pieces sticking out.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, mat3Vec } from '../puzzle/vec';
import { AXES, CUT_COUNT, TETRA_ROTATIONS, cutAxis, cutIndex, cutLayer, findAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { PIECES, SHAPES } from './pieces';
import { AjMorphixModel, AjMorphixState, type Turn, type TurnDir } from './state';

export interface NamedTurn extends Turn {
  readonly name: string;
}

export interface PortableTurn {
  readonly cut: number;
  readonly angle: number;
  readonly rot: Mat3;
  readonly name: string;
}

export interface Scramble {
  readonly turns: NamedTurn[];
  readonly text: string;
  /** Number of turns before the final shape shift (the puzzle is a cube at that point). */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/**
 * Short sequences shown as examples in the panel. Plain turns at the real stops; every one is legal
 * from solved (tested).
 */
export const EXAMPLE_SEQUENCES: readonly string[] = ['UF', 'UFw UF', 'UF- UR+'];

/** Mixing turns, before the jumbling walk. The mixing tests show where pieces stop moving further from home. */
export const SCRAMBLE_TURNS = 70;
/** The mixing turns before the jumbling walk leave at least this many cuts turnable where they can. */
const MIXING_FREE_CUTS = 10;
/** Most turns of the jumbling walk at the end of a scramble. */
export const JUMBLE_MOVES = 40;
/** The jumbling walk never leaves fewer than this many of the 24 cuts turnable. */
export const MIN_FREE_CUTS = 4;
const JUMBLE_RULES = stopRules<Turn, AjMorphixState>(
  TETRA_ROTATIONS,
  PIECES.flatMap((p, i) => (SHAPES[p.shape].faces.length ? [i] : [])),
  (s) => s.freeCuts(),
);

/** Where each cut goes under the tetrahedron rotation `g`. */
export function cutMap(g: Mat3): number[] {
  const axisMap = AXES.map((a) => findAxis(mat3Vec(g, a)));
  return Array.from({ length: CUT_COUNT }, (_, k) => cutIndex(axisMap[cutAxis(k)], cutLayer(k)));
}

/** Parse `text` and play it from solved, returning the turns. */
export function playSequence(model: AjMorphixModel, text: string): Turn[] {
  const state = AjMorphixState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Blocked move "${formatMove(move)}" in sequence "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function scramble(model: AjMorphixModel, rng: () => number = Math.random): Scramble {
  const state = AjMorphixState.solved(model);
  const turns: NamedTurn[] = [];
  let last = -1;

  for (let step = 0; step < SCRAMBLE_TURNS; step++) {
    const options: Array<{ turn: Turn; dir: TurnDir }> = [];
    for (const cut of state.freeCuts()) {
      if (cut === last) continue;
      for (const dir of [1, -1] as const) {
        for (const stop of state.stops(cut, dir)) options.push({ turn: stop.turn, dir });
      }
    }
    // Random order; take the first turn that leaves enough layers free, else the freest one.
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    let chosen: { turn: Turn; dir: TurnDir } | null = null;
    let best = -1;
    let bestOption: { turn: Turn; dir: TurnDir } | null = null;
    for (const o of options) {
      const next = state.clone();
      next.apply(o.turn, false);
      const free = next.freeCuts().length;
      if (free >= MIXING_FREE_CUTS) {
        chosen = o;
        break;
      }
      if (free > best) {
        best = free;
        bestOption = o;
      }
    }
    chosen ??= bestOption;
    if (!chosen) break;
    const name = formatMove(nameTurn(state, chosen.turn, chosen.dir));
    state.apply(chosen.turn, false);
    turns.push({ ...chosen.turn, name });
    last = chosen.turn.cut;
  }

  const mixed = turns.length;

  // The jumbling walk, which breaks the puzzle into small chunks (see puzzle/jumble.ts).
  for (const { turn, dir } of jumbleWalk(state, JUMBLE_RULES, rng, { moves: JUMBLE_MOVES, minFree: MIN_FREE_CUTS }, last).moves) {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  }

  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new AjMorphixModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ cut: t.cut, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: AjMorphixModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ cut: t.cut, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
