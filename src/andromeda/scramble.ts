/**
 * Scrambling, the way it is done on the real puzzle (PeteTheGeek196, "Solve: Andromeda Cube",
 * https://youtu.be/czzSlFUYP-M from 4:18, and the notes linked under that video).
 *
 * Random turning does not work here: each jumbling turn blocks most of the axes next to it, so a
 * random walk stays in one corner of the puzzle and soon runs out of turns. By hand it is done in two
 * parts:
 *
 *   1. mixing. Three-piece cycles that end in cube shape with all 24 axes free, repeated with the
 *      puzzle held every which way, so the pieces travel all over it;
 *   2. jumbling. Corner swaps and "down, down, up, up" commutators behind a setup turn that is then
 *      undone, and finally some loose turns that leave the shape ragged.
 *
 * Every turn is checked against the geometry, and the whole scramble can be undone turn by turn.
 */

import { mat3Vec } from '../puzzle/vec';
import { AXES, AXIS_COUNT, CUBE_ROTATIONS, FACE_NORMAL, NEIGHBOURS, findAxis } from './geometry';
import { type Move, formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { PIECES, SHAPES, faceOfNormal } from './pieces';
import { type AndromedaModel, AndromedaState, type Turn, type TurnDir, invertTurn } from './state';

export interface NamedTurn extends Turn {
  /** The move as written in the history ("Ufr2'"). */
  readonly name: string;
}

export interface Scramble {
  readonly turns: NamedTurn[];
  /** The turns in notation, each algorithm in brackets. */
  readonly text: string;
  /** How many of the turns belong to the mixing part: they end in cube shape. */
  readonly mixed: number;
}

/**
 * Three-piece cycles from the notes. Each one leaves the cube in shape. The second and third petal
 * cycles each differ from the notes in the prime of a stop-3 turn: as printed, a later turn is
 * blocked by pieces 4 to 5 mm across its cut (see docs/andromeda-cube.md).
 */
export const MIX_ALGORITHMS = {
  /** Cycle three "petals" (a wedge with its leaf). */
  petals: [
    "Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl",
    "Bdr' Fur2 Rub3 Ruf3' Rub3' Bdr Ruf3 Fur2'",
    "Bul2 Fdl' Luf3 Lub3' Luf3' Fdl Lub3 Bul2'",
  ],
  /** Cycle three middle-edge chunks. */
  middles: ["Bul' Ful' (Lub2 Ufl2 Lub2' Ufl2') Ful Bul"],
  /** Cycle three corner chunks. */
  corners: ["Ubl2' Fdl3' (Ufl3 Ful2 Ufl3' Ful2') Fdl3 Ubl2"],
} as const;

/** Swaps of three-colour with two-colour corners. They leave the cube out of shape. */
export const CORNER_SWAPS = [
  "(Ufl' Ful Ufl Ful') Ufr (Ful Ufl' Ful' Ufl) Ufr'",
  "(Ufr Fur' Ufr' Fur) Ful (Fur' Ufr Fur Ufr') Ful'",
] as const;

/** How often each kind of cycle is used in the mixing part. */
const MIX_COUNTS: Readonly<Record<keyof typeof MIX_ALGORITHMS, number>> = { petals: 24, middles: 14, corners: 24 };
const CORNER_SWAP_COUNT = 4;
const COMMUTATOR_COUNT = 12;
const LOOSE_TURNS = 40;
/** How many loose turns are weighed against each other at each step. */
const LOOSE_CHOICES = 5;
/** Jumbling never leaves fewer axes free than this, so the puzzle is not bandaged solid. */
export const MIN_FREE_AXES = 10;

/** A turn made from a cube shape, with what is needed to write it down. */
interface Step {
  readonly turn: Turn;
  readonly move: Move;
}

/** An algorithm and its inverse, worked out on a solved cube. */
function prepare(model: AndromedaModel, text: string): readonly [Step[], Step[]] {
  const state = AndromedaState.solved(model);
  const forward = parseSequence(text).map((move): Step => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`algorithm does not play: ${text}`);
    state.apply(turn, false);
    return { turn, move };
  });
  const back = [...forward].reverse().map(({ turn, move }): Step => {
    const undo = invertTurn(turn);
    const named = nameTurn(state, undo, move.dir > 0 ? -1 : 1);
    state.apply(undo, false);
    return { turn: undo, move: named };
  });
  return [forward, back];
}

const prepared = new WeakMap<AndromedaModel, Map<string, readonly [Step[], Step[]]>>();

function steps(model: AndromedaModel, text: string): readonly [Step[], Step[]] {
  let cache = prepared.get(model);
  if (!cache) prepared.set(model, (cache = new Map()));
  let out = cache.get(text);
  if (!out) cache.set(text, (out = prepare(model, text)));
  return out;
}

const PETALS = PIECES.flatMap((p, i) => (SHAPES[p.shape].kind === 'petal' ? [i] : []));

/** How many petals show on a face of another colour (or on no face squarely). */
export function petalsAway(state: AndromedaState): number {
  return PETALS.filter((i) => {
    const piece = PIECES[i];
    const face = SHAPES[piece.shape].faces[0];
    return faceOfNormal(mat3Vec(state.matrix(i), FACE_NORMAL[face])) !== piece.stickers[0].color;
  }).length;
}

/** `AXIS_AFTER[r][i]`: the axis that cube rotation r carries axis i to. */
const AXIS_AFTER: readonly (readonly number[])[] = CUBE_ROTATIONS.map((r) => AXES.map((a) => findAxis(mat3Vec(r, a))));

export function generateScramble(model: AndromedaModel, random: () => number = Math.random): Scramble {
  let state = AndromedaState.solved(model);
  const turns: NamedTurn[] = [];
  const groups: string[] = [];

  const below = (n: number) => Math.floor(random() * n);
  const pick = <T>(xs: readonly T[]): T => xs[below(xs.length)];
  const shuffle = <T>(xs: T[]): T[] => {
    for (let k = xs.length - 1; k > 0; k--) {
      const j = below(k + 1);
      [xs[k], xs[j]] = [xs[j], xs[k]];
    }
    return xs;
  };

  const record = (done: readonly NamedTurn[], bracket: boolean) => {
    turns.push(...done);
    const text = done.map((t) => t.name).join(' ');
    groups.push(bracket ? `(${text})` : text);
  };

  // 1. Mixing. The cube is in shape after every cycle, so each one is legal in all 24 orientations.
  const bag = shuffle(
    (Object.keys(MIX_COUNTS) as (keyof typeof MIX_ALGORITHMS)[]).flatMap((kind) =>
      Array.from({ length: MIX_COUNTS[kind] }, () => kind),
    ),
  );
  for (const kind of bag) {
    const alg = steps(model, pick<string>(MIX_ALGORITHMS[kind]))[below(2)];
    const to = AXIS_AFTER[below(AXIS_AFTER.length)];
    const done = alg.map(({ turn, move }): NamedTurn => {
      const rotated: NamedTurn = { ...turn, axis: to[turn.axis], name: formatMove({ ...move, axis: to[move.axis] }) };
      state.apply(rotated, false);
      return rotated;
    });
    record(done, true);
  }
  const mixed = turns.length;

  // 2. Jumbling. From here on a sequence may not fit, so it is tried on a copy first.
  type Make = (trial: AndromedaState, play: (m: Move) => Turn | null) => boolean;
  const tryOut = (make: Make) => {
    const trial = state.clone();
    const done: NamedTurn[] = [];
    const play = (m: Move): Turn | null => {
      const turn = resolveMove(trial, m);
      if (!turn) return null;
      trial.apply(turn, false);
      done.push({ axis: turn.axis, angle: turn.angle, c: turn.c, s: turn.s, name: formatMove(m) });
      return turn;
    };
    return make(trial, play) && trial.freeAxes().length >= MIN_FREE_AXES ? { trial, done } : null;
  };
  const keep = ({ trial, done }: NonNullable<ReturnType<typeof tryOut>>, bracket: boolean) => {
    state = trial;
    record(done, bracket);
  };
  const attempt = (make: Make): boolean => {
    const result = tryOut(make);
    if (result) keep(result, true);
    return !!result;
  };

  const rotatedMoves = (text: string): Move[] => {
    const to = AXIS_AFTER[below(AXIS_AFTER.length)];
    return parseSequence(text).map((m) => ({ ...m, axis: to[m.axis] }));
  };
  for (let k = 0, tries = 0; k < CORNER_SWAP_COUNT && tries < 60; tries++) {
    const moves = rotatedMoves(pick(CORNER_SWAPS));
    if (attempt((_, play) => moves.every((m) => play(m)))) k++;
  }

  // "Down, down, up, up" between two neighbouring axes, behind a setup turn that is then undone.
  const randomDir = (): TurnDir => (random() < 0.5 ? 1 : -1);
  for (let k = 0, tries = 0; k < COMMUTATOR_COUNT && tries < 300; tries++) {
    const free = state.freeAxes();
    const setup = pick(free);
    const x = below(AXIS_COUNT);
    const y = pick(NEIGHBOURS[x]);
    const dx = randomDir();
    const dy = randomDir();
    const made = attempt((trial, play) => {
      const s = play({ axis: setup, dir: randomDir(), stop: 1 });
      if (!s) return false;
      const sequence: Move[] = [
        { axis: x, dir: dx, stop: 1 },
        { axis: y, dir: dy, stop: 1 },
        { axis: x, dir: dx > 0 ? -1 : 1, stop: 1 },
        { axis: y, dir: dy > 0 ? -1 : 1, stop: 1 },
      ];
      if (!sequence.every((m) => play(m)) || !trial.canTurn(setup)) return false;
      // The exact turn back, written as the move that makes it from here.
      const back = invertTurn(s);
      const move = nameTurn(trial, back);
      const check = resolveMove(trial, move);
      return !!check && Math.abs(check.angle - back.angle) < 1e-6 && !!play(move);
    });
    if (made) k++;
  }

  // 3. Loose turns, going to the axes used least, so the whole surface ends up ragged. The petals
  // (one sticker each) are the hardest to move off their faces, so turns that do that are preferred.
  const uses = new Array<number>(AXIS_COUNT).fill(0);
  for (const t of turns.slice(mixed)) uses[t.axis]++;
  const loose: NamedTurn[] = [];
  let last = -1;
  for (let k = 0; k < LOOSE_TURNS; k++) {
    const order = shuffle(state.freeAxes().filter((a) => a !== last)).sort((a, b) => uses[a] - uses[b]);
    let best: { result: NonNullable<ReturnType<typeof tryOut>>; score: number } | null = null;
    for (let i = 0, seen = 0; i < order.length && seen < LOOSE_CHOICES; i++) {
      const move: Move = { axis: order[i], dir: randomDir(), stop: 1 + below(2) };
      const result = tryOut((_, play) => !!play(move));
      if (!result) continue;
      seen++;
      const score = petalsAway(result.trial);
      if (!best || score > best.score) best = { result, score };
    }
    if (!best) break;
    state = best.result.trial;
    loose.push(...best.result.done);
    last = loose[loose.length - 1].axis;
    uses[last]++;
  }
  if (loose.length) record(loose, false);

  return { turns, text: groups.join(' '), mixed };
}
