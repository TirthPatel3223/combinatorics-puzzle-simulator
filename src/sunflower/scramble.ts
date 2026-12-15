/**
 * Algorithm-based scrambling for the LanLan Sunflower Cube.
 *
 * The LanLan Sunflower Cube is a pure edge-turning jumbling-only spherical-cut puzzle:
 * simple random sequences bandage quickly or leave wing (`Flügel`) caps in isolated orbits.
 * This scrambler mixes all 68 moving pieces in four stages:
 *   1. Verified 8-move cube-shape-preserving `edge` (`Kantenstein`) pure 3-cycles conjugated
 *      over all 24 proper octahedral rotations (`CUBE_ROTATIONS`).
 *   2. Verified 8-move cube-shape-preserving `leaf` (`Blättchen`) + internal corner 3-cycles
 *      across all 24 octahedral orientations.
 *   3. Orbit-crossing commutators (`[UFR2', UFL2']` etc.) that mix `wing` (`Flügel`) pieces
 *      and cross-link leaf/edge orbits.
 *   4. Controlled free jumbling turns (both shallow ~62.8° and deep ~148.6° stops), preferring
 *      distinct axes while preserving `freeAxes().size >= MIN_FREE_AXES`.
 */

import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, CUBE_ROTATIONS, exactAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { SunflowerModel, SunflowerState, type Turn, type TurnDir, invertTurn } from './state';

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
 * Verified 8-move cube-shape-preserving pure 3-cycle of `edge` (`Kantenstein`) pieces.
 * Leaves cube shape intact (24/24 free axes) and touches only 3 edges (wings/leaves/corners fixed).
 */
export const KANTEN_ALGORITHMS: readonly string[] = [
  "URF2' FLU2' UFR2' UFL2' UFR2 UFL2 FLU2 URF2",
  "URF2' FLU2' UFL2' UFR2' UFL2 UFR2 FLU2 URF2",
];

/**
 * Verified 8-move cube-shape-preserving pure 3-cycles of `leaf` (`Blättchen`) + internal corner
 * pieces. Leaves cube shape intact and keeps all edges and wings fixed.
 */
export const LEAF_ALGORITHMS: readonly string[] = [
  "URB2 FRD2' URF2 FRU2' URF2' FRU2 FRD2 URB2'",
  "UFL2' FRD2 UFR2' FRU2 UFR2 FRU2' FRD2' UFL2",
  "UFL2 URB2' UFR2 URF2' UFR2' URF2 URB2 UFL2'",
];

/**
 * Short 4-move commutators that cross-mix `wing` (`Flügel`) and `leaf` orbits.
 */
export const ORBIT_CROSS_ALGORITHMS: readonly string[] = [
  "UFR2' UFL2' UFR2 UFL2",
  "UFR2 UFL2 UFR2' UFL2'",
];

/**
 * Verified shallow-jumble sequences (~62.8° + ~148.6°) that break cube shape cleanly while keeping
 * most neighbouring axes mobile.
 */
export const JUMBLE_ALGORITHMS: readonly string[] = [
  "UFR FRU2 UFR'",
  "UFR' URF2' UFR",
];

/** Keep at least this many of the 24 axes mobile during a jumbling scramble. */
export const MIN_FREE_AXES = 10;

interface PreparedStep {
  readonly axis: number;
  readonly angle: number;
  readonly rotId: number;
  readonly stopKind: 'index' | 'star';
  readonly stopIndex: number;
  readonly dir: TurnDir;
}

const preparedCache = new WeakMap<SunflowerModel, Map<string, PreparedStep[]>>();

function prepareAlg(model: SunflowerModel, text: string): PreparedStep[] {
  let cache = preparedCache.get(model);
  if (!cache) preparedCache.set(model, (cache = new Map()));
  const hit = cache.get(text);
  if (hit) return hit;

  const st = SunflowerState.solved(model);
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

const CUBE_AXIS_MAP: readonly (readonly number[])[] = CUBE_ROTATIONS.map((g) =>
  AXES.map((a) => exactAxis(mat3Vec(g, a))),
);

/** Conjugate a precomputed algorithm by proper octahedral symmetry `CUBE_ROTATIONS[rotIdx]`. */
function playConjugatedAlg(
  model: SunflowerModel,
  state: SunflowerState,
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

export function scramble(
  model: SunflowerModel,
  rng: () => number = Math.random,
  kantenRounds = 14,
  leafRounds = 16,
  orbitRounds = 10,
  jumbleMoves = 24,
): Scramble {
  const state = SunflowerState.solved(model);
  const turns: NamedTurn[] = [];
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const randSym = () => Math.floor(rng() * CUBE_ROTATIONS.length);

  // Stage 1: Cube-shape edge (Kantenstein) 3-cycles across all 24 octahedral orientations.
  for (let i = 0; i < kantenRounds; i++) {
    const played = playConjugatedAlg(model, state, pick(KANTEN_ALGORITHMS), randSym());
    if (played) turns.push(...played);
  }

  // Stage 2: Cube-shape leaf (Blättchen) + corner-hidden 3-cycles across all 24 orientations.
  for (let i = 0; i < leafRounds; i++) {
    const played = playConjugatedAlg(model, state, pick(LEAF_ALGORITHMS), randSym());
    if (played) turns.push(...played);
  }

  // Stage 3: Orbit-crossing commutators to mix wing (`Flügel`) orbits before breaking cube shape.
  for (let i = 0; i < orbitRounds; i++) {
    const played = playConjugatedAlg(model, state, pick(ORBIT_CROSS_ALGORITHMS), randSym());
    if (played) turns.push(...played);
  }
  const mixed = turns.length;

  // Stage 4: Controlled free jumbling turns (shallow ~62.8° + deep ~148.6°), preferring fresh axes
  // while preserving at least MIN_FREE_AXES mobile axes.
  const usedAxes = new Set<number>();
  let lastAx = -1;
  for (let step = 0; step < jumbleMoves; step++) {
    const free = [...state.freeAxes()].filter((a) => a !== lastAx);
    if (free.length === 0) break;
    free.sort(() => rng() - 0.5);
    // Prefer axes not yet turned in Stage 4 to stir all 24 wing caps.
    free.sort((a, b) => Number(usedAxes.has(a)) - Number(usedAxes.has(b)));
    const candidates = free.slice(0, 6);
    let chosen: NamedTurn | null = null;
    for (const ax of candidates) {
      const dir: TurnDir = rng() < 0.5 ? 1 : -1;
      const stops = state.stops(ax, dir);
      if (stops.length === 0) continue;
      const stop = stops[Math.floor(rng() * Math.min(2, stops.length))];
      const next = state.clone();
      next.apply(stop.turn, false);
      if (next.freeAxes().size >= MIN_FREE_AXES) {
        chosen = { ...stop.turn, name: formatMove(nameTurn(state, stop.turn, dir)) };
        break;
      }
    }
    if (!chosen) break;
    state.apply(chosen, false);
    turns.push(chosen);
    usedAxes.add(chosen.axis);
    lastAx = chosen.axis;
  }

  return {
    turns,
    text: turns.map((t) => t.name).join(' '),
    mixed,
  };
}

export function scramblePortable(seed: number): PortableScramble {
  const model = new SunflowerModel();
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

export function hydrateScramble(model: SunflowerModel, p: PortableScramble): Scramble {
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

export function playSequence(model: SunflowerModel, text: string): Turn[] {
  const state = SunflowerState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Blocked move "${formatMove(move)}" in sequence "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

export function invertTurns(model: SunflowerModel, turns: readonly Turn[]): Turn[] {
  return [...turns].reverse().map((t) => invertTurn(model, t));
}
