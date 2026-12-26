import { type JumbleResult, type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { type Vec3, dot, mat3Vec } from '../puzzle/vec';
import { calmestSide } from './mixing';
import { notate, resolveTurn } from './notation';
import type { EtoModel } from './pieces';
import { EtoState, type EtoTurn } from './state';

/**
 * Half turns alone never mix everything: the long triangles beside the centres fall into four sets of six
 * that never meet, and no piece ever turns by anything but whole symmetries. This combo (it works on every
 * puzzle of the Helicopter Cube family) moves them across: two part turns bring a third edge into line, it
 * turns over, and the two part turns are undone. The octahedron comes back whole.
 */
export const COMBO = ['UL-', 'FR-', 'UF', 'FR+', 'UL+'] as const;

export interface ScrambleOptions {
  /** Half turns at the start. */
  readonly turns: number;
  /** Combos in random places, each followed by one or two half turns. */
  readonly combos: number;
  /** Longest walk of part turns at the end. */
  readonly jumble: number;
}
export const SCRAMBLE: ScrambleOptions = { turns: 20, combos: 20, jumble: 60 };

/** Every one of the 8 sides should end with about this share of its stickers on pieces out of shape; 0.46 is the most seen. */
const JUMBLE_SIDE = 0.35;
/**
 * Walks are tried until one ends with at most this `intactness` and no calm side; about four in ten do. The best end
 * known has 0.257, but asking for that leaves only a handful of different outlines (tools/eto/shapes.gen.ts).
 */
const GOOD_END = 0.31;
const MAX_WALKS = 10;

export interface EtoScramble {
  readonly turns: EtoTurn[];
  readonly state: EtoState;
}

/** A sequence moved to another place by a rotation of the shape, or its mirror image. */
export function placed(model: EtoModel, moves: readonly string[], rotation: number, mirror: boolean): string[] {
  const m = model.group[rotation];
  const grip = (id: string): string => {
    const n = model.gripById.get(id)!.normal;
    const to = mat3Vec(m, mirror ? ([-n[0], n[1], n[2]] as Vec3) : n);
    return model.grips.find((g) => dot(g.normal, to) > 1 - 1e-6)!.id;
  };
  return moves.map((move) => {
    const [, id, sign, nth] = /^([A-Z]+)([+-]?)(\d?)$/.exec(move)!;
    return grip(id) + (mirror && sign ? (sign === '+' ? '-' : '+') : sign) + nth;
  });
}

/**
 * A scramble is a sequence of legal turns from solved, every one of them listed:
 *   1. random half turns, never the same edge twice running;
 *   2. the combo in random places, with half turns between;
 *   3. a walk of part turns that breaks the octahedron into small pieces (puzzle/jumble.ts).
 */
export function generateScramble(model: EtoModel, seed: number, options = SCRAMBLE): EtoScramble {
  const rng = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const turns: EtoTurn[] = [];
  let state = EtoState.solved(model);
  let last = -1;
  const play = (t: EtoTurn) => {
    state.apply(t);
    turns.push(t);
    last = t.grip;
  };
  const halves = (n: number) => {
    // Opposite edges do not touch each other, so A B A with those two would be a wasted turn as well.
    let before = -1;
    for (let i = 0; i < n; i++) {
      const opposite = (a: number, b: number) => a >= 0 && b >= 0 && dot(model.grips[a].normal, model.grips[b].normal) < -1 + 1e-6;
      const g = pick(state.flippable().filter((x) => x !== last && !(opposite(last, x) && x === before) && !(opposite(last, before) && x === before)));
      before = last;
      play(state.halfTurn(g)!);
    }
  };

  halves(options.turns);
  for (let c = 0; c < options.combos; c++) {
    const trial = state.clone();
    const done: EtoTurn[] = [];
    let words: string[];
    do words = placed(model, COMBO, Math.floor(rng() * model.group.length), rng() < 0.5);
    while (words[0].startsWith(model.grips[last]?.id ?? '-'));
    for (const word of words) {
      const r = resolveTurn(trial, notate(model, word)!);
      if (!r.ok) break;
      trial.apply(r.turn);
      done.push(r.turn);
    }
    if (done.length === COMBO.length && trial.isShape()) done.forEach(play);
    halves(1 + Math.floor(rng() * 2));
  }
  if (options.jumble) {
    const rules = stopRules<EtoTurn, EtoState>(model.group, Array.from({ length: model.surface }, (_, i) => i), (s) => s.freeGrips());
    const limits = { moves: options.jumble, minFree: 3, choices: 6, minMoves: 24, patience: 16 };
    let walk: JumbleResult<EtoState, StopTurn<EtoTurn>> | null = null;
    let cost = Infinity;
    for (let w = 0; w < MAX_WALKS && cost > GOOD_END; w++) {
      const next = jumbleWalk<EtoState, StopTurn<EtoTurn>, number>(state, rules, rng, limits, last);
      const c = next.score + Math.max(0, JUMBLE_SIDE - calmestSide(next.state));
      if (c < cost) [walk, cost] = [next, c];
    }
    if (!walk) throw new Error('no walk');
    for (const m of walk.moves) turns.push(m.turn);
    state = walk.state;
  }
  return { turns, state };
}
