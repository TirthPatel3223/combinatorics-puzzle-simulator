import { VARIANT_INFO } from './config';
import { CORNERS } from './geometry';
import { MIX_MACROS } from './mixMacros';
import { type AppliedTurn, parseTurns, turnFor } from './notation';
import type { Mixup1Model } from './pieces';
import { Mixup1State } from './state';

/**
 * Physical scramble for the MFJS MeiLong Skewb Mixup series (I, II, III).
 *
 * Mixup I: plays real legal turns from solved:
 *   - 1 random ±120° Skewb turn (never two on the same diagonal in a row),
 *   - ±60° Skewb skew to align 3 circles across that cut,
 *   - 1–2 random circle flips among the 3 aligned circles (180° on V1; ±90°/180° on V2;
 *     ±60°/±120°/180° on V3, creating genuine shape-shifting wings on V2 & V3!),
 *   - ±60° Skewb turn back to Skewb alignment.
 * Finishes with 4 random ±120° Skewb turns.
 * Mixup II / III: two-stage algorithmic + shape-shifting scramble (see below).
 */

export type Rng = () => number;

export interface ScrambleOptions {
  readonly cycles: number;
}

export const DEFAULT_SCRAMBLE: ScrambleOptions = {
  cycles: VARIANT_INFO[1].scrambleCycles,
};

export interface Scramble {
  readonly turns: readonly AppliedTurn[];
  readonly text: string;
}

/**
 * Mixup II / III cannot be scrambled by random circle turns alone:
 *   1. Sector-mixing stage (cube-shaped): in cube shape, 180° circle flips only swap intact
 *      half-circles — sectors only separate by passing through wing states. So this stage
 *      alternates random 120° Skewb turns with wing-passing algorithms from a pre-computed
 *      library (found by randomized search; see mixMacros.ts) that start and end in cube shape
 *      while splitting sectors across halves, until nearly every half-circle slot holds sectors
 *      from different halves.
 *   2. Shape-shifting stage: opens Skewb cuts by ±60°, turns 1–2 aligned circles by non-180°
 *      wing angles (±90° on V2; ±60°/±120° on V3) so sectors leave their flush face orbits,
 *      closes the cut by ±60°, and interleaves 120° Skewb turns across different diagonals so
 *      wings are carried into new orbits across the puzzle.
 */
/**
 * Number of half-circle slots currently holding sectors that started in different halves. In cube shape a
 * plain 180° flip only swaps whole halves, so this is the true measure of sector-level mixing.
 */
export function mixedSlots(state: Mixup1State): number {
  const model = state.model;
  const groups = new Map<string, Set<number>>();
  for (const id of model.sectorIds) {
    const m = state.matrix(id);
    const c = model.pieces[id].localSphereCenter!;
    const key = [0, 1, 2]
      .map((r) => Math.round((m[3 * r] * c[0] + m[3 * r + 1] * c[1] + m[3 * r + 2] * c[2]) * 100))
      .join(',');
    let set = groups.get(key);
    if (!set) groups.set(key, (set = new Set()));
    set.add(Math.floor((id - model.sectorIds[0]) / model.variant));
  }
  let n = 0;
  for (const s of groups.values()) if (s.size > 1) n++;
  return n;
}

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shape-shifting steps at the end of a II or III scramble, and how many are weighed for each. */
const SHIFT_STAGES = 12;
const SHIFT_CHOICES = 6;

function generateWingScramble(model: Mixup1Model, rng: Rng): Scramble {
  const variant = model.variant as 2 | 3;
  const state = Mixup1State.solved(model);
  const turns: AppliedTurn[] = [];
  const push = (t: AppliedTurn) => {
    state.apply(t);
    turns.push(t);
  };
  let lastDiag = -1;
  const randomSkewb = () => {
    const allFree = CORNERS.filter((c) => state.canTurn(c.name));
    const diffDiag = allFree.filter((c) => c.diag !== lastDiag);
    const pool = diffDiag.length > 0 ? diffDiag : allFree;
    const c = pool[Math.floor(rng() * pool.length)];
    lastDiag = c.diag;
    push(turnFor(c.name, rng() < 0.5 ? 1 : -1, 120, variant));
  };

  const library = MIX_MACROS[variant].map((text) => {
    const parsed = parseTurns(text, variant);
    if (!parsed.ok) throw new Error('Bad Mixup mixing macro: ' + text);
    return parsed.turns;
  });

  // Stage 1: alternate random 120° Skewb turns with sector-splitting algorithms until nearly every
  // half-circle slot holds sectors from different halves.
  const target = 22;
  for (let i = 0; i < 80 && (i < 4 || mixedSlots(state) < target); i++) {
    randomSkewb();
    if (rng() < 0.5) randomSkewb();
    for (const n of library[Math.floor(rng() * library.length)]) {
      push(turnFor(n.turn, n.dir, n.degrees, variant));
    }
    lastDiag = -1;
  }
  randomSkewb();
  randomSkewb();

  // Stage 2: shape-shift. Skew a cut by ±60°, turn 1–2 aligned circles by non-180° angles
  // (±90° on II; ±60°/±120° on III) so sectors leave their flush face orbit, close the cut,
  // and turn Skewb corners between stages so protruding wings move into different orbits.
  const wingAngles: ReadonlyArray<readonly [1 | -1, number]> =
    variant === 2
      ? [
          [1, 90],
          [-1, 90],
        ]
      : [
          [1, 60],
          [-1, 60],
          [1, 120],
          [-1, 120],
        ];
  const shiftStages = SHIFT_STAGES;
  let lastShiftDiag = -1;
  /**
   * One shape-shifting step: of a few random ones, the step that leaves the most sectors sticking out.
   * Null when no corner can turn.
   */
  const runShapeShiftStep = () => {
    let best: { turns: AppliedTurn[]; out: number; diag: number } | null = null;
    const diag = lastShiftDiag;
    for (let k = 0; k < SHIFT_CHOICES; k++) {
      lastShiftDiag = diag;
      const trial = state.clone();
      const played = shapeShiftStep(trial);
      if (!played) return false;
      const out = trial.protrudingSectors();
      if (!best || out > best.out) best = { turns: played, out, diag: lastShiftDiag };
    }
    lastShiftDiag = best!.diag;
    best!.turns.forEach(push);
    return true;
  };
  const shapeShiftStep = (state: Mixup1State): AppliedTurn[] | null => {
    const played: AppliedTurn[] = [];
    const push = (t: AppliedTurn) => {
      state.apply(t);
      played.push(t);
    };
    const allFree = CORNERS.filter((c) => state.canTurn(c.name, 1));
    if (allFree.length === 0) return null;
    const diffDiag = allFree.filter((c) => c.diag !== lastShiftDiag);
    const pool = diffDiag.length > 0 ? diffDiag : allFree;
    const corner = pool[Math.floor(rng() * pool.length)];
    lastShiftDiag = corner.diag;
    const skewDir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    const skew = turnFor(corner.name, skewDir, 60, variant);
    if (!state.canTurn(skew.turn, skew.steps60)) return null;
    push(skew);
    const aligned = state.alignedCircles();
    const order = shuffled(aligned, rng);
    const count = 1 + Math.floor(rng() * Math.min(2, aligned.length));
    for (const circle of order.slice(0, count)) {
      const [d, deg] = wingAngles[Math.floor(rng() * wingAngles.length)];
      push(turnFor(circle.name, d, deg, variant));
    }
    const close = turnFor(corner.name, rng() < 0.5 ? skewDir : ((-skewDir) as 1 | -1), 60, variant);
    if (state.canTurn(close.turn, close.steps60)) push(close);
    else push(turnFor(corner.name, (-skewDir) as 1 | -1, 60, variant));
    return played;
  };

  for (let s = 0; s < shiftStages; s++) {
    if (!runShapeShiftStep()) break;
    if (s + 1 < shiftStages && CORNERS.some((c) => state.canTurn(c.name))) {
      randomSkewb();
    }
  }
  if (state.protrudingSectors() === 0) {
    runShapeShiftStep();
  }
  if (CORNERS.some((c) => state.canTurn(c.name))) {
    randomSkewb();
  }

  return { turns, text: turns.map((t) => t.label).join(' ') };
}

export function generateScramble(
  model: Mixup1Model,
  rng: Rng = Math.random,
  opts?: ScrambleOptions,
): Scramble {
  const variant = model.variant;
  if (variant !== 1) {
    return generateWingScramble(model, rng);
  }
  const info = VARIANT_INFO[variant];
  const cycles = opts?.cycles ?? info.scrambleCycles;
  const state = Mixup1State.solved(model);
  const turns: AppliedTurn[] = [];

  const push = (t: AppliedTurn) => {
    state.apply(t);
    turns.push(t);
  };

  let lastDiag = -1;
  const pickCorner = () => {
    let ci: number;
    do {
      ci = Math.floor(rng() * CORNERS.length);
    } while (CORNERS[ci].diag === lastDiag);
    lastDiag = CORNERS[ci].diag;
    return CORNERS[ci];
  };

  // Candidate (dir, degrees) circle turns per variant
  const circleOptions: ReadonlyArray<readonly [1 | -1, number]> =
    variant === 1
      ? [[1, 180]]
      : variant === 2
        ? [
            [1, 90],
            [-1, 90],
            [1, 180],
          ]
        : [
            [1, 60],
            [-1, 60],
            [1, 120],
            [-1, 120],
            [1, 180],
          ];

  for (let c = 0; c < cycles; c++) {
    const sc = pickCorner();
    push(turnFor(sc.name, rng() < 0.5 ? 1 : -1, 120, variant));

    const mc = pickCorner();
    const skewDir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    push(turnFor(mc.name, skewDir, 60, variant));

    const aligned = state.alignedCircles();
    const flipCount = rng() < 0.5 ? 2 : 1;
    const picked = new Set<number>();
    for (let k = 0; k < flipCount; k++) {
      let idx: number;
      do {
        idx = Math.floor(rng() * aligned.length);
      } while (picked.has(idx));
      picked.add(idx);
      const [cDir, cDeg] = circleOptions[Math.floor(rng() * circleOptions.length)];
      push(turnFor(aligned[idx].name, cDir, cDeg, variant));
    }

    const closeDir: 1 | -1 = rng() < 0.5 ? skewDir : ((-skewDir) as 1 | -1);
    push(turnFor(mc.name, closeDir, 60, variant));
  }

  for (let i = 0; i < 4; i++) {
    const fc = pickCorner();
    push(turnFor(fc.name, rng() < 0.5 ? 1 : -1, 120, variant));
  }

  return { turns, text: turns.map((t) => t.label).join(' ') };
}
