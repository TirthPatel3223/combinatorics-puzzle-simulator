/**
 * Algorithm-based scrambling for the LanLan Flower Copter.
 *
 * Uses verified cube-shape-preserving algorithms (Curvy Copter orbit-crossing jumble combos,
 * pure 8-petal + 5-tornado cycles, pure 3-cycles of corners/tornados/petals, pure 2-edge flips,
 * and pure 3-corner twists) conjugated over all 24 proper cube rotations (`CUBE_ROTATIONS`),
 * followed by shape-shifting jumbling blocks (both 70.53° edge-jumble blocks and 60°
 * vertex-midway "thorn/horn" petal-swapping blocks) and controlled free jumbling:
 *
 *   1. Cubic mixing (`180°` edge turns + `±120°` corner turns): mixes corners, edges, tornados,
 *      and chiral petals while keeping cube shape intact.
 *   2. Cube-preserving algorithms in random cube orientations (interleaved with cubic turns):
 *      crosses Curvy Copter & chiral orbits and cycles petals/tornados/corners independently while
 *      leaving all 20 axes free.
 *   3. Shape-shifting jumbling blocks (`UF+ UL UF-`, `UFR- DF UFR+`, `UFR- DF UFR+ DF`): swaps
 *      pieces out of their cubic slots and creates authentic protruding petals ("thorns").
 *   4. Controlled free jumbling turns (edge ±70.53° & corner ±60° stops) while preserving
 *      `freeAxes >= MIN_FREE_AXES`.
 */

import { jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, CUBE_ROTATIONS, axisKind, exactAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { PIECES, SHAPES } from './pieces';
import { FlowerCopterModel, FlowerCopterState, type Turn, type TurnDir, invertTurn } from './state';

export interface NamedTurn extends Turn {
  readonly name: string;
}

export interface PortableTurn {
  readonly axis: number;
  readonly angle: number;
  readonly rot: Mat3;
  readonly name: string;
}

export interface Scramble {
  readonly turns: NamedTurn[];
  readonly text: string;
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/**
 * Verified cube-shape-preserving algorithms (all keep `isCubeShape() === true` and 20/20 axes free).
 */
export const CUBE_ALGORITHMS: readonly string[] = [
  'UL- FR- UF FR+ UL+',         // Curvy Copter orbit-crossing jumble combo
  'UR+ FL+ UF FL- UR-',         // Mirror orbit-crossing jumble combo
  "(UFR UF UFR' UF) X 6",       // Pure 8-petal + 5-tornado cycle (0 corners, 0 edges moved)
  '(UF UR) X 2',                // Pure 3-cycle of corners, tornados & petals
  '(UF UR) X 3',                // Pure 2-edge flip + 4 tornados + 8 petals
  '(UF UR UB UL) X 6',          // Pure 3-corner twist
  "UFR UF UFR' UF'",            // Mixed corner-edge commutator
];

/**
 * Verified jumbling algorithms that break cube shape cleanly via 70.53° edge stops and
 * 60° vertex-midway corner stops, swapping pieces across orbits and creating protruding "thorns".
 */
export const JUMBLE_ALGORITHMS: readonly string[] = [
  'UF+ UL UF-',
  'UF- UR UF+',
  'UF+ UL FR UF-',
  'UF- UR FL UF+',
  'UFR- DF UFR+',
  'UFR+ DF UFR-',
  'UFR- DF UFR+ DF',
  'UFR- DF UL UFR+',
];

export const MIX_ALGORITHMS: readonly string[] = [...CUBE_ALGORITHMS, ...JUMBLE_ALGORITHMS];

/** Most turns of the jumbling walk at the end of a scramble. */
export const JUMBLE_MOVES = 40;

/** The jumbling walk never leaves fewer than this many axes able to turn. */
export const MIN_FREE_AXES = 4;

const JUMBLE_RULES = stopRules<Turn, FlowerCopterState>(
  CUBE_ROTATIONS,
  PIECES.flatMap((p, i) => (SHAPES[p.shape].faces.length ? [i] : [])),
  (s) => s.freeAxes(),
  // Deep in a jumble there are stops the notation has no name for; the listed text could not replay those.
  (s, turn, dir) => {
    const named = resolveMove(s, nameTurn(s, turn, dir));
    return !!named && Math.abs(Math.sin((named.angle - turn.angle) / 2)) < 1e-6;
  },
);

interface PreparedStep {
  readonly axis: number;
  readonly angle: number;
  readonly rotId: number;
  readonly name: string;
}

const preparedCache = new WeakMap<FlowerCopterModel, Map<string, PreparedStep[]>>();

function prepareAlg(model: FlowerCopterModel, text: string): PreparedStep[] {
  let cache = preparedCache.get(model);
  if (!cache) preparedCache.set(model, (cache = new Map()));
  const hit = cache.get(text);
  if (hit) return hit;

  const st = FlowerCopterState.solved(model);
  const steps = parseSequence(text).map((move): PreparedStep => {
    const t = resolveMove(st, move);
    if (!t) throw new Error(`Algorithm does not execute cleanly: ${text}`);
    st.apply(t, false);
    return {
      axis: t.axis,
      angle: t.angle,
      rotId: t.rotId,
      name: formatMove(move),
    };
  });
  cache.set(text, steps);
  return steps;
}

const CUBE_AXIS_MAP: readonly (readonly number[])[] = CUBE_ROTATIONS.map((g) =>
  AXES.map((a) => exactAxis(mat3Vec(g, a))),
);

function playConjugatedAlg(
  model: FlowerCopterModel,
  state: FlowerCopterState,
  text: string,
  rotIdx: number,
): NamedTurn[] | null {
  const base = prepareAlg(model, text);
  const g = CUBE_ROTATIONS[rotIdx];
  const gT = mat3Transpose(g);
  const axMap = CUBE_AXIS_MAP[rotIdx];

  const trial = state.clone();
  const out: NamedTurn[] = [];
  for (const s of base) {
    const axis = axMap[s.axis];
    if (!trial.canTurn(axis)) return null;
    const rot = mat3Mul(g, mat3Mul(model.table.get(s.rotId), gT));
    const rotId = model.table.intern(rot);
    const turn: Turn = { axis, angle: s.angle, rotId };
    const name = formatMove(nameTurn(trial, turn));
    trial.apply(turn, false);
    out.push({ ...turn, name });
  }
  for (const t of out) state.apply(t, false);
  return out;
}

export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function scramble(
  model: FlowerCopterModel,
  rng: () => number = Math.random,
  cubicRounds = 16,
  algRounds = 5,
  jumbleBlocks = 3,
  jumbleMoves = JUMBLE_MOVES,
): Scramble {
  const state = FlowerCopterState.solved(model);
  const turns: NamedTurn[] = [];
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  let lastAx = -1;

  const pushCubicMove = (preferCorner?: boolean) => {
    const free = [...state.freeAxes()].filter((a) => {
      if (a === lastAx) return false;
      if (preferCorner === true) return axisKind(a) === 'C';
      if (preferCorner === false) return axisKind(a) === 'E';
      return true;
    });
    if (free.length === 0) return;
    const ax = pick(free);
    const dir: TurnDir = rng() < 0.5 ? 1 : -1;
    const stops = state.stops(ax, dir).filter((s) => s.isFull);
    if (stops.length === 0) return;
    const stop = stops[0];
    const name = formatMove(nameTurn(state, stop.turn, dir));
    state.apply(stop.turn, false);
    turns.push({ ...stop.turn, name });
    lastAx = ax;
  };

  // Phase 1: Cubic mixing (180° edge turns + ±120° corner turns).
  for (let i = 0; i < cubicRounds; i++) {
    pushCubicMove(i % 2 === 0);
  }

  // Phase 2: Cube-preserving orbit-crossing & commutator algorithms in random orientations.
  for (let r = 0; r < algRounds; r++) {
    const alg = pick(CUBE_ALGORITHMS);
    const startRot = Math.floor(rng() * CUBE_ROTATIONS.length);
    for (let k = 0; k < CUBE_ROTATIONS.length; k++) {
      const played = playConjugatedAlg(model, state, alg, (startRot + k) % CUBE_ROTATIONS.length);
      if (played) {
        turns.push(...played);
        lastAx = played[played.length - 1].axis;
        break;
      }
    }
    pushCubicMove();
    pushCubicMove();
  }
  const mixed = turns.length;

  // Phase 3: Shape-shifting jumbling blocks (both edge-jumble and 60° vertex-midway thorn blocks),
  // accepting each block only while keeping at least `MIN_FREE_AXES` mobile axes.
  for (let j = 0; j < jumbleBlocks; j++) {
    if (state.freeAxes().size <= MIN_FREE_AXES + 2) break;
    const alg = pick(JUMBLE_ALGORITHMS);
    const startRot = Math.floor(rng() * CUBE_ROTATIONS.length);
    for (let k = 0; k < 8; k++) {
      const candidate = state.clone();
      const played = playConjugatedAlg(model, candidate, alg, (startRot + k * 5) % CUBE_ROTATIONS.length);
      if (played && candidate.freeAxes().size >= MIN_FREE_AXES) {
        for (const t of played) state.apply(t, false);
        turns.push(...played);
        lastAx = played[played.length - 1].axis;
        break;
      }
    }
  }

  // Last phase: the jumbling walk, which breaks the shape into small chunks (see puzzle/jumble.ts).
  const jumbled = jumbleWalk(state, JUMBLE_RULES, rng, { moves: jumbleMoves, minFree: MIN_FREE_AXES }, turns[turns.length - 1]?.axis);
  for (const { turn, dir } of jumbled.moves) {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  }

  return {
    turns,
    text: turns.map((t) => t.name).join(' '),
    mixed,
  };
}

export function scramblePortable(seed: number): PortableScramble {
  const model = new FlowerCopterModel();
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({
      axis: t.axis,
      angle: t.angle,
      rot: model.table.get(t.rotId),
      name: t.name,
    })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: FlowerCopterModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({
      axis: t.axis,
      angle: t.angle,
      rotId: model.table.intern(t.rot),
      name: t.name,
    })),
    text: p.text,
    mixed: p.mixed,
  };
}

export function playSequence(model: FlowerCopterModel, text: string): Turn[] {
  const state = FlowerCopterState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Blocked move "${formatMove(move)}" in sequence "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

export function invertTurns(model: FlowerCopterModel, turns: readonly Turn[]): Turn[] {
  return [...turns].reverse().map((t) => invertTurn(model, t));
}
