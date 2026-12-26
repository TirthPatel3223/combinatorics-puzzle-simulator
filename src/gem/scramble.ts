import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Vec3, dot, mat3Vec } from '../puzzle/vec';
import { mulberry32 } from '../puzzle/moves';
import { notate, resolveTurn } from './notation';
import type { GemModel } from './pieces';
import { GemState, type GemTurn } from './state';

/**
 * Edge turns only go back and forth between two places, so half turns alone never carry a piece out of
 * its orbit. This combo (shared with the Helicopter Cube family) does: two part turns bring a third edge
 * into line, it turns over, and the two part turns are undone. The outline comes back whole.
 */
export const COMBO = ['UL-', 'FR-', 'UF', 'FR+', 'UL+'] as const;

export interface ScrambleOptions {
  /** Turns by whole steps. */
  readonly turns: number;
  /** Jumbling puzzles: combos, each followed by a few whole turns. */
  readonly combos: number;
  /** Jumbling puzzles: longest walk of part turns at the end. */
  readonly jumble: number;
}

export function defaultScramble(model: GemModel): ScrambleOptions {
  if (model.grips.some((g) => g.jumbles)) return { turns: 25, combos: 10, jumble: 60 };
  return { turns: { 'dayan-gem-5': 40, 'dayan-gem-8': 40, 'dayan-gem-6': 90, 'dayan-gem-9': 80 }[model.spec.id as string] ?? 60, combos: 0, jumble: 0 };
}

export interface GemScramble {
  readonly turns: GemTurn[];
  readonly state: GemState;
}

/** The combo moved to another place by a rotation of the shape, or its mirror image. */
function placedCombo(model: GemModel, rotation: number, mirror: boolean): string[] {
  const m = model.group[rotation];
  const grip = (id: string): string => {
    const n = model.gripById.get(id)!.normal;
    const to = mat3Vec(m, mirror ? ([-n[0], n[1], n[2]] as Vec3) : n);
    return model.grips.find((g) => dot(g.normal, to) > 1 - 1e-6)!.id;
  };
  return COMBO.map((move) => {
    const [, id, sign] = /^([A-Z]+)([+-]?)$/.exec(move)!;
    return grip(id) + (mirror && sign ? (sign === '+' ? '-' : '+') : sign);
  });
}

/**
 * A scramble is a sequence of legal turns from solved, every one of them listed:
 *   1. random turns by whole steps, never the same axis twice running;
 *   2. jumbling puzzles: the combo in random places, with whole turns between;
 *   3. jumbling puzzles: a walk of part turns that breaks the shape into small pieces (puzzle/jumble.ts).
 */
export function generateScramble(model: GemModel, seed: number, options = defaultScramble(model)): GemScramble {
  const rng = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const turns: GemTurn[] = [];
  let state = GemState.solved(model);
  let last = -1;
  const play = (t: GemTurn) => {
    state.apply(t);
    turns.push(t);
    last = t.grip;
  };
  const parallel = (a: number, b: number) => a >= 0 && Math.abs(dot(model.grips[a].normal, model.grips[b].normal)) > 1 - 1e-6;
  const whole = (n: number) => {
    for (let i = 0; i < n; i++) {
      const grips = state.freeGrips().filter((g) => !parallel(last, g));
      if (!grips.length) return;
      const g = pick(grips);
      play(state.stepTurn(g, 1 + Math.floor(rng() * (model.grips[g].order - 1))));
    }
  };

  whole(options.turns);
  for (let c = 0; c < options.combos; c++) {
    const trial = state.clone();
    const done: GemTurn[] = [];
    for (const word of placedCombo(model, Math.floor(rng() * model.group.length), rng() < 0.5)) {
      const r = resolveTurn(trial, notate(model, word)!);
      if (!r.ok) break;
      trial.apply(r.turn);
      done.push(r.turn);
    }
    if (done.length === COMBO.length && trial.isShape()) done.forEach(play);
    whole(2 + Math.floor(rng() * 2));
  }
  if (options.jumble) {
    const rules = stopRules<GemTurn, GemState>(model.group, Array.from({ length: model.surface }, (_, i) => i), (s) => s.freeGrips());
    const sameAxis = (a: number, b: number) => a === b;
    const walk = jumbleWalk<GemState, StopTurn<GemTurn>, number>(state, { ...rules, sameAxis }, rng, { moves: options.jumble, minFree: 3, walks: 3, choices: 8, minMoves: 24, patience: 16 }, last);
    for (const m of walk.moves) turns.push(m.turn);
    state = walk.state;
  }
  return { turns, state };
}
