/**
 * Algorithm-based scrambling for the DaYan ShuangFeiYan Cube, modeled after Curvy Copter Plus.
 *
 * Scrambling uses verified cube-shape-preserving 3-cycles, 5-cycles, and orbit-exchange
 * commutators conjugated over the 12 proper tetrahedral rotations (TD_ROTATIONS), followed by
 * pentagonal/hexagonal jumble-and-swap algorithms and controlled loose jumbling turns:
 *
 *   1. Cubic H mixing (120°/240° corner turns): keeps cube symmetry intact so Phase 2 algorithms
 *      execute cleanly across all 4 corners.
 *   2. Cube-preserving algorithms (3-cycles of H-P edges, corner 5-cycles, double commutators,
 *      orbit exchanges) in random tetrahedral orientations, leaving all 16 axes free.
 *   3. Jumble orbit-swaps (moving pp-diamond, pp-tri, and ppp-corner pieces + 60° H cross-turns).
 *   4. Controlled free jumbling turns while preserving `freeAxes >= MIN_FREE_AXES`.
 */

import { jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, TD_ROTATIONS, exactAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { PIECES, SHAPES } from './pieces';
import { ShuangFeiYanModel, ShuangFeiYanState, type Turn, type TurnDir, invertTurn } from './state';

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
 * Verified cube-shape-preserving algorithms (all keep `isCubeShape() === true` and 16/16 axes free):
 *   - 3-cycles of hexagon-pentagon edges (`hp-edge-a/b`)
 *   - 5-cycles of corner wings/triangles (`hpp-tri` + `hpp-wing`)
 *   - Cross-orbit exchanges across H and P caps
 */
export const CUBE_ALGORITHMS: readonly string[] = [
  "(Ufr Uf2 Ufr' Uf2') X 5",           // Pure 3-cycle of H-P edges (0 centers moved)
  "(Ufr Ub2' Ufr' Ub2) X 5",           // Mirror 3-cycle of H-P edges (0 centers moved)
  "(Ufr Uf2 Ufr' Uf2') X 3",           // Pure 5-cycle of H-P-P corners (0 centers moved)
  "(Ufr2 Uf2 Ufr2' Uf2') X 2",         // 3-cycle of H-P edges + H corner twist
  "(Ufr2 Ub2' Ufr2' Ub2) X 2",         // Mirror 3-cycle + H corner twist
  "Uf2 Fu2' Dbr Fu2 Uf2' Dbr'",        // 13-piece cross-corner orbit exchange
  "Ufr Uf2 Ufr' Uf2'",                 // Mixed H 60° + P 146.4° commutator
];

/**
 * Verified jumbling algorithms that break cube symmetry cleanly by cycling/swapping `pp-diamond`,
 * `pp-tri`, and `ppp-corner` pieces while keeping >= 15/16 axes mobile.
 */
export const JUMBLE_ALGORITHMS: readonly string[] = [
  "Uf2 Fu2' Fd2 Fu2 Uf2' Fd2'",
  "Ub2 Bu2' Bd2 Bu2 Ub2' Bd2'",
  "Rb2 Ub2' Uf2 Ub2 Rb2' Uf2'",
];

/** Combined verified algorithm pool for tests and replay. */
export const MIX_ALGORITHMS: readonly string[] = [...CUBE_ALGORITHMS, ...JUMBLE_ALGORITHMS];

/** Most turns of the jumbling walk at the end of a scramble. */
export const JUMBLE_MOVES = 40;

/** The jumbling walk never leaves fewer than this many axes able to turn. */
export const MIN_FREE_AXES = 4;

/** Does the turn's name lead back to it? Out of cube shape there are stops the notation has no name for. */
function isNamed(s: ShuangFeiYanState, turn: Turn, dir: TurnDir): boolean {
  const named = resolveMove(s, nameTurn(s, turn, dir));
  return !!named && Math.abs(Math.sin((named.angle - turn.angle) / 2)) < 1e-6;
}

const JUMBLE_RULES = stopRules<Turn, ShuangFeiYanState>(
  TD_ROTATIONS,
  PIECES.flatMap((p, i) => (SHAPES[p.shape].faces.length ? [i] : [])),
  (s) => s.freeAxes(),
  isNamed,
);

interface PreparedStep {
  readonly axis: number;
  readonly angle: number;
  readonly rotId: number;
  readonly stopKind: 'index' | 'star';
  readonly stopIndex: number;
  readonly dir: TurnDir;
}

const preparedCache = new WeakMap<ShuangFeiYanModel, Map<string, PreparedStep[]>>();

function prepareAlg(model: ShuangFeiYanModel, text: string): PreparedStep[] {
  let cache = preparedCache.get(model);
  if (!cache) preparedCache.set(model, (cache = new Map()));
  const hit = cache.get(text);
  if (hit) return hit;

  const st = ShuangFeiYanState.solved(model);
  const steps = parseSequence(text).map((move): PreparedStep => {
    const t = resolveMove(st, move);
    if (!t) throw new Error(`Algorithm does not execute cleanly: ${text}`);
    st.apply(t, false);
    return {
      axis: t.axis,
      angle: t.angle,
      rotId: t.rotId,
      stopKind: move.stop.kind,
      stopIndex: move.stop.kind === 'index' ? move.stop.index : 1,
      dir: move.dir,
    };
  });
  cache.set(text, steps);
  return steps;
}

// Precompute TD rotation axis permutation map: TD_AXIS_MAP[tdIdx][axis] -> newAxis
const TD_AXIS_MAP: readonly (readonly number[])[] = TD_ROTATIONS.map((g) =>
  AXES.map((a) => exactAxis(mat3Vec(g, a))),
);

/** Conjugate a precomputed algorithm step sequence by tetrahedral symmetry `TD_ROTATIONS[tdIdx]`. */
function playConjugatedAlg(
  model: ShuangFeiYanModel,
  state: ShuangFeiYanState,
  text: string,
  tdIdx: number,
): NamedTurn[] | null {
  const base = prepareAlg(model, text);
  const g = TD_ROTATIONS[tdIdx];
  const gT = mat3Transpose(g);
  const axMap = TD_AXIS_MAP[tdIdx];

  // Fast dry-run check without mutating `state`: ensure every conjugated step turns freely.
  const trial = state.clone();
  const out: NamedTurn[] = [];
  for (const s of base) {
    const axis = axMap[s.axis];
    if (!trial.canTurn(axis)) return null;
    const rot = mat3Mul(g, mat3Mul(model.table.get(s.rotId), gT));
    const rotId = model.table.intern(rot);
    const turn: Turn = { axis, angle: s.angle, rotId };
    // Named from the position it is played in: out of cube shape the stops are numbered differently.
    if (!isNamed(trial, turn, s.dir)) return null;
    const name = formatMove(nameTurn(trial, turn, s.dir));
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
  model: ShuangFeiYanModel,
  rng: () => number = Math.random,
  cubicRounds = 10,
  algRounds = 5,
  jumbleMoves = JUMBLE_MOVES,
): Scramble {
  const state = ShuangFeiYanState.solved(model);
  const turns: NamedTurn[] = [];
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  let lastH = -1;

  // Phase 1: Cubic 120° / 240° H turns (keeps full cube symmetry intact).
  for (let i = 0; i < cubicRounds; i++) {
    const hOpts = [0, 1, 2, 3].filter((a) => a !== lastH);
    const ax = pick(hOpts);
    const dir: TurnDir = rng() < 0.5 ? 1 : -1;
    const stops = state.stops(ax, dir);
    // Stop index 1 = 120 deg (index 0 is 60 deg half-step).
    const stop = stops[Math.min(1, stops.length - 1)];
    const name = formatMove(nameTurn(state, stop.turn, dir));
    state.apply(stop.turn, false);
    turns.push({ ...stop.turn, name });
    lastH = ax;
  }

  // Phase 2: Cube-preserving 3-cycle, corner-cycle, and orbit-exchange algorithms across TD symmetries.
  for (let r = 0; r < algRounds; r++) {
    const alg = pick(CUBE_ALGORITHMS);
    const td = Math.floor(rng() * TD_ROTATIONS.length);
    const played = playConjugatedAlg(model, state, alg, td);
    if (played) turns.push(...played);
  }
  const mixed = turns.length;

  // Phase 3: Jumble-orbit algorithms (pp-diamond / pp-tri swaps) + a 60° H cross-corner step.
  for (let j = 0; j < 2; j++) {
    const td = Math.floor(rng() * TD_ROTATIONS.length);
    const played = playConjugatedAlg(model, state, pick(JUMBLE_ALGORITHMS), td);
    if (played) turns.push(...played);
  }

  // Add a 60° H half-step if free, unlocking P-through-H geometry.
  const freeH = [0, 1, 2, 3].filter((a) => state.canTurn(a));
  if (freeH.length > 0) {
    const ax = pick(freeH);
    const dir: TurnDir = rng() < 0.5 ? 1 : -1;
    const stop = state.stops(ax, dir)[0];
    if (stop) {
      const name = formatMove(nameTurn(state, stop.turn, dir));
      state.apply(stop.turn, false);
      turns.push({ ...stop.turn, name });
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
  const model = new ShuangFeiYanModel();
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

export function hydrateScramble(model: ShuangFeiYanModel, p: PortableScramble): Scramble {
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

export function playSequence(model: ShuangFeiYanModel, text: string): Turn[] {
  const state = ShuangFeiYanState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Blocked move "${formatMove(move)}" in sequence "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

export function invertTurns(model: ShuangFeiYanModel, turns: readonly Turn[]): Turn[] {
  return [...turns].reverse().map((t) => invertTurn(model, t));
}
