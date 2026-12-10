/**
 * Algorithm-based scrambling for the DaYan BiYiNiao Cube.
 *
 * Because every single P-axis turn leaves cube shape and naive random turns can easily jam
 * into low-mobility dead ends (<= 2 free axes), scrambling uses three verified phases:
 *
 *   1. Cube-shape-preserving 16-move double-commutator 3-cycles (`CUBE_ALGORITHMS`), conjugated
 *      over the 12 proper tetrahedral rotations (`TD_ROTATIONS`). These cleanly permute
 *      `pp-diamond`, `pp-tri`, and `ppp-corner` pieces while preserving all 12/12 free axes.
 *   2. Jumble orbit-swap algorithms (`JUMBLE_ALGORITHMS`) conjugated over `TD_ROTATIONS`, breaking
 *      cube symmetry and exchanging `pp-diamond` / `pp-tri` / `ppp-corner` orbits while keeping
 *      >= 10/12 axes mobile.
 *   3. Controlled free jumbling turns keeping `freeAxes >= MIN_FREE_AXES` (7/12), prioritizing
 *      axes whose `pent-center` is still at home so all four moving piece types get mixed cleanly.
 */

import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, TD_ROTATIONS, exactAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { PIECES } from './pieces';
import { BiYiNiaoModel, BiYiNiaoState, type Turn, type TurnDir, invertTurn } from './state';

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
 * Verified cube-shape-preserving P-only algorithms (all keep `isCubeShape() === true` and 12/12 axes free):
 *   - Pure 3-cycle of `ppp-corner`s
 *   - Combined 3-cycle of `ppp-corner`s + 3-cycle of `pp-tri`s
 *   - Pure 3-cycle of `pp-diamond`s
 */
export const CUBE_ALGORITHMS: readonly string[] = [
  "Uf2 Ub2' Uf2' Ub2 Fu2 Fd2' Fu2' Fd2 Ub2' Uf2 Ub2 Uf2' Fd2' Fu2 Fd2 Fu2'",
  "Uf2 Ub2' Uf2' Ub2 Lf2' Lb2 Lf2 Lb2' Ub2' Uf2 Ub2 Uf2' Lb2 Lf2' Lb2' Lf2",
  "Uf2 Fu2 Uf2' Fu2' Ub2 Bu2 Ub2' Bu2' Fu2 Uf2 Fu2' Uf2' Bu2 Ub2 Bu2' Ub2'",
];

/**
 * Verified jumbling commutators that swap orbits cleanly across `pp-diamond`, `pp-tri`,
 * `ppp-corner`, and `pent-center` while keeping >= 10/12 axes free.
 */
export const JUMBLE_ALGORITHMS: readonly string[] = [
  "Uf2 Ub2' Uf2' Ub2",
  "Uf2 Fu2 Uf2' Fu2'",
  "Uf2 Fu2' Uf2' Fu2",
];

/** Combined verified algorithm pool for tests and replay. */
export const MIX_ALGORITHMS: readonly string[] = [...CUBE_ALGORITHMS, ...JUMBLE_ALGORITHMS];

/** Keep at least this many of the 12 P axes mobile during a jumbling scramble. */
export const MIN_FREE_AXES = 7;

interface PreparedStep {
  readonly axis: number;
  readonly angle: number;
  readonly rotId: number;
  readonly stopKind: 'index' | 'star';
  readonly stopIndex: number;
  readonly dir: TurnDir;
}

const preparedCache = new WeakMap<BiYiNiaoModel, Map<string, PreparedStep[]>>();

function prepareAlg(model: BiYiNiaoModel, text: string): PreparedStep[] {
  let cache = preparedCache.get(model);
  if (!cache) preparedCache.set(model, (cache = new Map()));
  const hit = cache.get(text);
  if (hit) return hit;

  const st = BiYiNiaoState.solved(model);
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

const TD_AXIS_MAP: readonly (readonly number[])[] = TD_ROTATIONS.map((g) =>
  AXES.map((a) => exactAxis(mat3Vec(g, a))),
);

/** Conjugate a precomputed algorithm step sequence by tetrahedral symmetry `TD_ROTATIONS[tdIdx]`. */
function playConjugatedAlg(
  model: BiYiNiaoModel,
  state: BiYiNiaoState,
  text: string,
  tdIdx: number,
): NamedTurn[] | null {
  const base = prepareAlg(model, text);
  const g = TD_ROTATIONS[tdIdx];
  const gT = mat3Transpose(g);
  const axMap = TD_AXIS_MAP[tdIdx];

  const trial = state.clone();
  const out: NamedTurn[] = [];
  for (const s of base) {
    const axis = axMap[s.axis];
    if (!trial.canTurn(axis)) return null;
    const rot = mat3Mul(g, mat3Mul(model.table.get(s.rotId), gT));
    const rotId = model.table.intern(rot);
    const turn: Turn = { axis, angle: s.angle, rotId };
    const name = formatMove({
      axis,
      stop: s.stopKind === 'star' ? { kind: 'star' } : { kind: 'index', index: s.stopIndex },
      dir: s.dir,
    });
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

function hasHomePentCenter(state: BiYiNiaoState, axis: number): boolean {
  return state.members(axis).some((pid) => PIECES[pid].shape === 3 && state.isAtHome(pid));
}

export function scramble(
  model: BiYiNiaoModel,
  rng: () => number = Math.random,
  algRounds = 5,
  jumbleRounds = 3,
  jumbleMoves = 10,
): Scramble {
  const state = BiYiNiaoState.solved(model);
  const turns: NamedTurn[] = [];

  // Phase 1: Cube-preserving 3-cycles across TD symmetries (all 12 axes remain free).
  for (let r = 0; r < algRounds; r++) {
    const alg = CUBE_ALGORITHMS[r < CUBE_ALGORITHMS.length ? r : Math.floor(rng() * CUBE_ALGORITHMS.length)];
    const td = Math.floor(rng() * TD_ROTATIONS.length);
    const played = playConjugatedAlg(model, state, alg, td);
    if (played) turns.push(...played);
  }
  const mixed = turns.length;

  // Phase 2: Jumble orbit-swap commutators across TD symmetries.
  for (let j = 0; j < jumbleRounds; j++) {
    const alg = JUMBLE_ALGORITHMS[j < JUMBLE_ALGORITHMS.length ? j : Math.floor(rng() * JUMBLE_ALGORITHMS.length)];
    const td = Math.floor(rng() * TD_ROTATIONS.length);
    const played = playConjugatedAlg(model, state, alg, td);
    if (played) turns.push(...played);
  }

  // Phase 3: Controlled free jumbling turns keeping freeAxes >= MIN_FREE_AXES and mixing pent-centers.
  let lastAx = turns.length > 0 ? turns[turns.length - 1].axis : -1;
  for (let step = 0; step < jumbleMoves; step++) {
    const free = [...state.freeAxes()].filter((a) => a !== lastAx);
    if (free.length === 0) break;

    const freshPent = free.filter((a) => hasHomePentCenter(state, a)).sort(() => rng() - 0.5);
    const rest = free.filter((a) => !hasHomePentCenter(state, a)).sort(() => rng() - 0.5);
    const candidates = [...freshPent, ...rest].slice(0, 5);

    let chosen: NamedTurn | null = null;
    for (const ax of candidates) {
      const dir: TurnDir = rng() < 0.5 ? 1 : -1;
      const stops = state.stops(ax, dir);
      if (stops.length === 0) continue;
      const maxIdx = Math.min(stops.length, 2);
      const stopIdxs = maxIdx === 2 ? (rng() < 0.5 ? [0, 1] : [1, 0]) : [0];
      for (const si of stopIdxs) {
        const stop = stops[si];
        const next = state.clone();
        next.apply(stop.turn, false);
        if (next.freeAxes().size >= MIN_FREE_AXES) {
          chosen = { ...stop.turn, name: formatMove(nameTurn(state, stop.turn, dir)) };
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) break;
    state.apply(chosen, false);
    turns.push(chosen);
    lastAx = chosen.axis;
  }

  return {
    turns,
    text: turns.map((t) => t.name).join(' '),
    mixed,
  };
}

export function scramblePortable(seed: number): PortableScramble {
  const model = new BiYiNiaoModel();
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

export function hydrateScramble(model: BiYiNiaoModel, p: PortableScramble): Scramble {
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

export function playSequence(model: BiYiNiaoModel, text: string): Turn[] {
  const state = BiYiNiaoState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Blocked move "${formatMove(move)}" in sequence "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

export function invertTurns(model: BiYiNiaoModel, turns: readonly Turn[]): Turn[] {
  return [...turns].reverse().map((t) => invertTurn(model, t));
}
