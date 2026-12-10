/**
 * Algorithm-based scrambling for the LanLan Butterflower Cube.
 *
 * Uses verified cube-shape-preserving algorithms (orbit-crossing Curvy Copter jumble combos,
 * pure 5-cycles of petals, pure 3-cycles of half-edges, and edge 3-cycles) conjugated over all
 * 24 proper cube rotations (`CUBE_ROTATIONS`), followed by shape-shifting jumbling blocks and
 * controlled free jumbling:
 *
 *   1. Cubic mixing (`180°` edge turns + `±120°` corner turns): mixes half-edges, petals,
 *      inner-diamonds, and flips inner-edges while keeping cube shape intact.
 *   2. Cube-preserving algorithms in random cube orientations (interleaved with cubic turns):
 *      crosses inner/outer orbits and separates petals from half-edges while leaving all 20 axes free.
 *   3. Shape-shifting jumbling blocks (`UF- UR UF+`, `UF- UR FL UF+`): swaps pieces out of
 *      their cubic orbits and introduces authentic protrusion & bandaging.
 *   4. Controlled free jumbling turns while preserving `freeAxes >= MIN_FREE_AXES`.
 */

import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { AXES, CUBE_ROTATIONS, axisKind, exactAxis } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { ButterflowerModel, ButterflowerState, type Turn, type TurnDir, invertTurn } from './state';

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
  'UL- FR- UF FR+ UL+',         // Orbit-crossing Curvy Copter jumble combo (moves inner-edge & swaps orbits)
  'UR+ FL+ UF FL- UR-',         // Mirror orbit-crossing jumble combo
  "(UFR UF UFR' UF) X 3",       // Pure 5-cycle of petals
  "(UFR UF UFR' UF) X 5",       // Pure 3-cycle of half-edges
  "UFR UF UFR' UF'",            // Mixed corner-edge commutator
  '(UF UR) X 2',                // 3-cycle of petals, inner-diamonds, and half-edges
];

/**
 * Verified jumbling algorithms that break cube shape cleanly via 70.53° edge stops + 180° swaps.
 */
export const JUMBLE_ALGORITHMS: readonly string[] = [
  'UF- UR UF+',
  'UF+ UL UF-',
  'UF- UR FL UF+',
  'UF+ UL FR UF-',
];

export const MIX_ALGORITHMS: readonly string[] = [...CUBE_ALGORITHMS, ...JUMBLE_ALGORITHMS];

/** Keep at least this many of the 20 axes mobile during a jumbling scramble. */
export const MIN_FREE_AXES = 10;

interface PreparedStep {
  readonly axis: number;
  readonly angle: number;
  readonly rotId: number;
  readonly name: string;
}

const preparedCache = new WeakMap<ButterflowerModel, Map<string, PreparedStep[]>>();

function prepareAlg(model: ButterflowerModel, text: string): PreparedStep[] {
  let cache = preparedCache.get(model);
  if (!cache) preparedCache.set(model, (cache = new Map()));
  const hit = cache.get(text);
  if (hit) return hit;

  const st = ButterflowerState.solved(model);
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
  model: ButterflowerModel,
  state: ButterflowerState,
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
  model: ButterflowerModel,
  rng: () => number = Math.random,
  cubicRounds = 14,
  algRounds = 4,
  jumbleMoves = 8,
): Scramble {
  const state = ButterflowerState.solved(model);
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
    pushCubicMove(i % 2 === 0 ? true : false);
  }

  // Phase 2: Cube-preserving orbit-crossing & commutator algorithms in random orientations.
  for (let r = 0; r < algRounds; r++) {
    const alg = pick(CUBE_ALGORITHMS);
    const rotIdx = Math.floor(rng() * CUBE_ROTATIONS.length);
    const played = playConjugatedAlg(model, state, alg, rotIdx);
    if (played) {
      turns.push(...played);
      lastAx = played[played.length - 1].axis;
    }
    pushCubicMove();
    pushCubicMove();
  }
  const mixed = turns.length;

  // Phase 3: Shape-shifting jumbling blocks.
  for (let j = 0; j < 2; j++) {
    const rotIdx = Math.floor(rng() * CUBE_ROTATIONS.length);
    const played = playConjugatedAlg(model, state, pick(JUMBLE_ALGORITHMS), rotIdx);
    if (played) {
      turns.push(...played);
      lastAx = played[played.length - 1].axis;
    }
  }

  // Phase 4: Controlled free jumbling keeping freeAxes >= MIN_FREE_AXES.
  for (let step = 0; step < jumbleMoves; step++) {
    const free = [...state.freeAxes()].filter((a) => a !== lastAx);
    if (free.length === 0) break;
    const candidates = [...free].sort(() => rng() - 0.5).slice(0, 4);
    let chosen: NamedTurn | null = null;
    for (const ax of candidates) {
      const dir: TurnDir = rng() < 0.5 ? 1 : -1;
      const stops = state.stops(ax, dir);
      if (stops.length === 0) continue;
      // Prefer fractional jumble stops on edges when available so shape shifts genuinely.
      const jumbles = stops.filter((s) => !s.isFull);
      const stop = jumbles.length > 0 && rng() < 0.75 ? jumbles[0] : pick(stops);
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
    lastAx = chosen.axis;
  }

  return {
    turns,
    text: turns.map((t) => t.name).join(' '),
    mixed,
  };
}

export function scramblePortable(seed: number): PortableScramble {
  const model = new ButterflowerModel();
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

export function hydrateScramble(model: ButterflowerModel, p: PortableScramble): Scramble {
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

export function playSequence(model: ButterflowerModel, text: string): Turn[] {
  const state = ButterflowerState.solved(model);
  return parseSequence(text).map((move) => {
    const turn = resolveMove(state, move);
    if (!turn) throw new Error(`Blocked move "${formatMove(move)}" in sequence "${text}"`);
    state.apply(turn, false);
    return turn;
  });
}

export function invertTurns(model: ButterflowerModel, turns: readonly Turn[]): Turn[] {
  return [...turns].reverse().map((t) => invertTurn(model, t));
}
