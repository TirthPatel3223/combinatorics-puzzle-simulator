/**
 * Scrambles of puzzles that block themselves. Turning at random keeps shuffling the same few pieces, because the way to the
 * others leads through narrow places. So a scramble first plays algorithms that were found by searching this engine
 * (tools/bandaged/algs.gen.ts): each leads through such a place and brings every bar and block back to where one stood, with
 * the colours moved on. That way they can be played one after another in any order. Then it walks off through the open turns.
 */

import type { Model } from './model';
import { parseTurns } from './notation';
import type { Grip } from './spec';
import { State, type Turn, degreesOf, reduce } from './state';

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two turns of a part as one, or null: the sum of two uneven stops need not be a stop. */
function together(g: Grip, a: number, b: number): number | null {
  if (!g.angles) return reduce(g, a + b);
  const to = (((degreesOf(g, a) + degreesOf(g, b)) % 360) + 360) % 360;
  const k = g.angles.findIndex((x) => Math.abs(x - to) < 1e-6 || Math.abs(x + 360 - to) < 1e-6);
  return k < 0 ? null : reduce(g, k);
}

/** Adds a turn, or joins it to the one before when that was of the same part. */
export function pushTurn(model: Model, list: Turn[], turn: Turn): void {
  const last = list[list.length - 1];
  const steps = last && last.grip === turn.grip && !model.spec.oneWay ? together(model.spec.grips[turn.grip], last.steps, turn.steps) : null;
  if (steps === null) list.push(turn);
  else {
    list.pop();
    if (steps) list.push({ grip: turn.grip, steps });
  }
}

/** Pairs of neighbours that still sit together as in the solved puzzle, as a share: 1 = solved. */
export function togetherness(state: State): number {
  const pairs = neighbours(state.model);
  return pairs.filter(([a, b]) => state.at[a] === state.at[b]).length / Math.max(1, pairs.length);
}

const near = new WeakMap<Model, readonly (readonly [number, number])[]>();
/** Visible pieces that touch in the solved puzzle. */
export function neighbours(model: Model): readonly (readonly [number, number])[] {
  let out = near.get(model);
  if (!out) {
    const boxes = model.hulls.map((h) => [0, 1, 2].map((a) => [Math.min(...h.map((p) => p[a])), Math.max(...h.map((p) => p[a]))]));
    const list: [number, number][] = [];
    model.pieces.forEach((p, i) => model.pieces.forEach((q, j) => {
      if (j <= i || p.hidden || q.hidden) return;
      const over = [0, 1, 2].map((a) => Math.min(boxes[i][a][1], boxes[j][a][1]) - Math.max(boxes[i][a][0], boxes[j][a][0]));
      if (over.every((x) => x > -1e-3) && over.filter((x) => x > 0.05).length >= 2) list.push([i, j]);
    }));
    near.set(model, (out = list));
  }
  return out;
}


export function scramble(model: Model, rng: Rng = Math.random): Turn[] {
  const { spec } = model;
  const { moves, algorithms = [], rounds = 0, loose = Infinity, skip = [], openers = [], single = 1, walks = model.visible > 60 ? 4 : 8 } = spec.scramble;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
  const state = State.solved(model);
  const out: Turn[] = [];
  const play = (turns: readonly Turn[]) => {
    for (const t of turns) {
      if (!state.apply(t)) throw new Error('A scramble turn was blocked');
      pushTurn(model, out, t);
    }
  };

  const algs = algorithms.map((a) => parseTurns(model, a));
  const bag: number[] = [];
  let before = -1;
  let back = false;
  // Two that begin alike eat each other up; then more follow.
  const enough = (0.7 * rounds * algs.reduce((a, l) => a + l.length, 0)) / Math.max(1, algs.length);
  for (let i = 0; algs.length && (i < rounds || (out.length < enough && i < 4 * rounds)); i++) {
    // Every algorithm gets its turn before any comes again.
    if (!bag.length) bag.push(...algs.keys());
    const now = bag.splice(Math.floor(rng() * bag.length), 1)[0];
    const alg = algs[now];
    // Not the same one backwards right after it.
    if (now !== before) back = rng() < 0.5 && !spec.oneWay;
    before = now;
    play(back ? [...alg].reverse().map((t) => ({ ...t, steps: -t.steps })) : alg);
  }

  if (openers.length) play(parseTurns(model, pick(openers)));

  /** The stops open to a walk that has made so many turns. */
  const stops = (s: State, grip: number, made: number): number[] => {
    const all = s.stops(grip);
    const { angles } = spec.grips[grip];
    if (!angles || made >= moves - loose) return all;
    const half = all.filter((k) => Math.abs(degreesOf(spec.grips[grip], k)) === 180);
    return half.length ? half : all;
  };
  const closed = new Set(skip.map((n) => model.gripNamed(n)));
  /** Free turns: never the same part twice running, and rather the parts that have not turned for a while. */
  const walk = (): { turns: Turn[]; end: State } => {
    let s = state.clone();
    const turns: Turn[] = [];
    const last = new Map<number, number>();
    let before = out.length ? out[out.length - 1].grip : -1;
    // Dead ends make it turn back, so it may take more steps than the turns that stay.
    for (let i = 0; i < 4 * moves && turns.length < moves; i++) {
      const open = [...s.free()].filter((g) => !closed.has(g));
      if (!open.length) break;
      let choice = open.filter((g) => g !== before);
      // Nothing else to do: go on with the same part.
      if (!choice.length) choice = open;
      const age = (g: number) => i - (last.get(g) ?? -4);
      // Spinning a piece where it sits matters little; layers come first.
      const weights = choice.map((g) => Math.min(8, age(g)) * (spec.spins === 'Pieces' && spec.grips[g].quiet ? 0.08 : (spec.grips[g].rank ?? 0) > 0 ? single : 1));
      let r = rng() * weights.reduce((a, b) => a + b, 0);
      let grip = choice[Math.max(0, weights.findIndex((w) => (r -= w) < 0))];
      let t = { grip, steps: pick(stops(s, grip, turns.length)) };
      let next = s.clone();
      next.apply(t, false);
      // Every other turn is the better of two: the one that leaves fewer neighbours together.
      if (choice.length > 1 && rng() < 0.5) {
        const g2 = pick(choice);
        const t2 = { grip: g2, steps: pick(stops(s, g2, turns.length)) };
        const other = s.clone();
        other.apply(t2, false);
        if (togetherness(other) < togetherness(next)) [grip, t, next] = [g2, t2, other];
      }
      s = next;
      pushTurn(model, turns, t);
      last.set(grip, i);
      before = grip;
    }
    return { turns, end: s };
  };
  // Of a few walks the one that leaves the fewest neighbours together.
  let best = walk();
  let score = togetherness(best.end);
  for (let i = 1; i < walks; i++) {
    const next = walk();
    const now = togetherness(next.end);
    if (now < score) [best, score] = [next, now];
  }
  play(best.turns);
  return out;
}
