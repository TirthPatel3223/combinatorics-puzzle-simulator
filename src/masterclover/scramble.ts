/**
 * Scrambling for the LanLan Master Clover Cube, following how solvers scramble the real one:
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

import { type Mat3, mat3Vec } from '../puzzle/vec';
import { AXES, CUBE_ROTATIONS, CUT_COUNT, cutAxis, cutIndex, cutLayer, findAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { MasterCloverModel, MasterCloverState, type Turn, type TurnDir, conjugateTurn } from './state';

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
 * Jumble blocks that start and end in cube shape and move pieces between 180° orbits
 * (found by `tools/masterclover/search.gen.ts`).
 */
export const JUMBLE_BLOCKS: readonly string[] = [
  "UF- URw- FR URw+ UF+", // 4 petals (outer + wide jumbles)
  "UFw- BRw- UR BRw+ UFw+", // 4 left-handed petals
  "UFw+ BLw+ UL BLw- UFw-", // 4 right-handed petals
  "UF- BR- URw BR+ UF+", // 8 petals and 4 centres
  "UF+ BL+ ULw BL- UF-", // the mirror image
  "UFw- UR2- UFw UR2+ UFw+", // 8 petals and 4 centres (second jumble stop)
  "UFw- BRw- URw BRw+ UFw+", // 8 petals and 4 centres
];

export const MIX_HALF_TURNS = 48;
export const MIX_BLOCKS = 16;
export const SHIFT_TURNS = 10;
/** The shape shift never leaves fewer than this many of the 24 cuts turnable. */
export const MIN_FREE_CUTS = 12;

/** Where each cut goes under the cube rotation `g`. */
export function cutMap(g: Mat3): number[] {
  const axisMap = AXES.map((a) => findAxis(mat3Vec(g, a)));
  return Array.from({ length: CUT_COUNT }, (_, k) => cutIndex(axisMap[cutAxis(k)], cutLayer(k)));
}

const CUT_MAPS: readonly (readonly number[])[] = CUBE_ROTATIONS.map(cutMap);

const prepared = new WeakMap<MasterCloverModel, Turn[][]>();

/** The jumble blocks as turns from solved. Throws if one stops being legal. */
export function jumbleBlocks(model: MasterCloverModel): readonly Turn[][] {
  let blocks = prepared.get(model);
  if (!blocks) {
    blocks = JUMBLE_BLOCKS.map((text) => playSequence(model, text));
    prepared.set(model, blocks);
  }
  return blocks;
}

/** Parse `text` and play it from solved, returning the turns. */
export function playSequence(model: MasterCloverModel, text: string): Turn[] {
  const state = MasterCloverState.solved(model);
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

export function scramble(model: MasterCloverModel, rng: () => number = Math.random): Scramble {
  const state = MasterCloverState.solved(model);
  const turns: NamedTurn[] = [];
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  let last = -1;

  const play = (turn: Turn, dir?: TurnDir) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
    last = turn.cut;
  };

  const halfTurn = () => {
    const cut = pick(state.freeCuts().filter((c) => c !== last));
    const half = state.stops(cut, -1).find((s) => s.isHalf)!;
    play(half.turn, -1);
  };

  // Phase 1.
  for (let i = 0; i < MIX_HALF_TURNS; i++) halfTurn();

  // Phase 2. Blocks are drawn without repeats until all have been used.
  const blocks = jumbleBlocks(model);
  let bag: number[] = [];
  for (let i = 0; i < MIX_BLOCKS; i++) {
    if (bag.length === 0) bag = blocks.map((_, k) => k);
    const [k] = bag.splice(Math.floor(rng() * bag.length), 1);
    const r = Math.floor(rng() * CUBE_ROTATIONS.length);
    for (const t of blocks[k]) play(conjugateTurn(model, t, CUBE_ROTATIONS[r], CUT_MAPS[r]));
    halfTurn();
    halfTurn();
  }
  const mixed = turns.length;

  // Phase 3.
  for (let step = 0; step < SHIFT_TURNS; step++) {
    const options: Array<{ turn: Turn; dir: TurnDir }> = [];
    for (const cut of state.freeCuts()) {
      if (cut === last) continue;
      for (const dir of [1, -1] as const) {
        for (const stop of state.stops(cut, dir)) {
          if (!stop.isHalf && stop.angle < Math.PI) options.push({ turn: stop.turn, dir });
        }
      }
    }
    let chosen: { turn: Turn; dir: TurnDir } | null = null;
    while (options.length > 0 && !chosen) {
      const [o] = options.splice(Math.floor(rng() * options.length), 1);
      const next = state.clone();
      next.apply(o.turn, false);
      if (next.freeCuts().length >= MIN_FREE_CUTS) chosen = o;
    }
    if (chosen) play(chosen.turn, chosen.dir);
    else halfTurn();
  }

  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new MasterCloverModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ cut: t.cut, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: MasterCloverModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ cut: t.cut, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
