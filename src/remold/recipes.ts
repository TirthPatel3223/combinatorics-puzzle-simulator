/**
 * Scrambles for the puzzles that random turns would lock up or leave half mixed. Every stage is made of real turns:
 *
 *   1. algorithms that keep the shape and move pieces about, each somewhere on the puzzle, where least has been moved so far;
 *   2. random turns of chosen layers; where a layer needs others to stand right first, these are lined up before it;
 *   3. the walk shared by all jumbling puzzles (puzzle/jumble.ts), which leaves the puzzle out of shape.
 */

import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, type Vec3, dot, mat3Vec } from '../puzzle/vec';
import type { Model } from './model';
import { parseTurns } from './notation';
import type { Recipe, Stage } from './spec';
import { State, type Turn, invertTurn, reduce, stepsOf } from './state';

type Rng = () => number;

const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];
const placeKey = (v: Vec3): string => v.map((x) => Math.round(x * 50) || 0).join();

/** An algorithm somewhere on the puzzle, and the places it moves pieces from. */
interface Placed {
  readonly turns: readonly Turn[];
  readonly from: readonly number[];
}

/** The way round most pieces are. */
export function stillest(state: State): number {
  const n = new Map<number, number>();
  state.model.pieces.forEach((_, i) => n.set(state.orientation(i), (n.get(state.orientation(i)) ?? 0) + 1));
  return [...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** The piece whose place a rotation of the solid takes each piece to. Pieces are told apart by where their cuts lie. */
export function placesUnder(model: Model, g: Mat3): number[] {
  const { pieces } = model;
  return pieces.map((p) => {
    const c = mat3Vec(g, p.center);
    let [best, least] = [0, Infinity];
    pieces.forEach((q, j) => {
      const d = (q.center[0] - c[0]) ** 2 + (q.center[1] - c[1]) ** 2 + (q.center[2] - c[2]) ** 2;
      if (d < least) [best, least] = [j, d];
    });
    return best;
  });
}

const placedMemo = new WeakMap<Model, readonly Placed[]>();
/** Every algorithm at each of the solid's places, forwards and backwards. */
export function algorithmsOf(model: Model, recipe: Recipe): readonly Placed[] {
  let known = placedMemo.get(model);
  if (known) return known;
  const { grips, id } = model.spec;
  const spots = recipe.group.map((g) => ({
    place: placesUnder(model, g),
    grip: grips.map((x) => grips.findIndex((y) => dot(mat3Vec(g, x.axis), y.axis) > 0.9999 && x.group === y.group)),
  }));
  known = (recipe.algorithms?.list ?? []).flatMap((text) => {
    const end = State.solved(model);
    const forth = parseTurns(model, text).map((t) => {
      const turn = end.settled(t);
      if (!turn) throw new Error(`${id}: "${text}" is blocked`);
      end.apply(turn);
      return turn;
    });
    if (!end.inShape()) throw new Error(`${id}: "${text}" does not end in shape`);
    return [forth, [...forth].reverse().map(invertTurn)].flatMap((turns) => {
      const st = State.solved(model);
      for (const t of turns) st.apply(t);
      const still = stillest(st);
      const moved = model.pieces.flatMap((_, i) => (st.orientation(i) !== still ? [i] : []));
      return spots.map(({ place, grip }): Placed => ({ turns: turns.map((t) => ({ ...t, grip: grip[t.grip] })), from: moved.map((i) => place[i]) }));
    });
  });
  placedMemo.set(model, known);
  return known;
}

export function cook(model: Model, recipe: Recipe, rng: Rng): Turn[] {
  const { grips } = model.spec;
  const state = State.solved(model);
  const out: Turn[] = [];
  /** Plays a turn. One written with a stop is named by where the stop is now. */
  const play = (t: Turn) => {
    let turn = t;
    if (t.angle !== undefined) {
      const dir = t.angle > 0 ? 1 : -1;
      const k = state.stops(t.grip, dir).findIndex((s) => Math.abs(s.angle - Math.abs(t.angle!)) < 1e-4);
      if (k >= 0) turn = { ...t, steps: -dir * (k + 1) };
    }
    if (!state.apply(turn)) throw new Error('A scramble turn was blocked');
    out.push(turn);
  };

  const { algorithms, stages = [], walk } = recipe;
  if (algorithms) {
    const list = algorithmsOf(model, recipe);
    // How often an algorithm has moved each piece: the next one goes where that was least.
    const reached = model.pieces.map(() => 0);
    for (let k = 0; k < algorithms.rounds; k++) {
      const at = new Map(model.pieces.map((p, i) => [placeKey(p.center), i]));
      const here = new Map(model.pieces.map((p, i) => [at.get(placeKey(mat3Vec(state.matrix(i), p.center))) ?? i, i]));
      let best = list[0];
      let least = Infinity;
      for (let t = 0; t < 40; t++) {
        const a = pick(list, rng);
        const cost = a.from.reduce((sum, p) => sum + 3 ** Math.min(6, reached[here.get(p) ?? p]), 0) / a.from.length + rng() * 0.5;
        if (cost < least) [best, least] = [a, cost];
      }
      for (const p of best.from) reached[here.get(p) ?? p]++;
      best.turns.forEach(play);
    }
  }
  for (const s of stages) {
    if (s.first) for (const t of parseTurns(model, s.first(state, rng))) play(t);
    roam(state, s, rng, play);
  }
  if (walk) {
    const rules = stopRules<Turn, State>(recipe.group, model.pieces.map((_, i) => i), (s) => s.free());
    const { moves } = jumbleWalk<State, StopTurn<Turn>, number>(state, rules, rng, { moves: walk, minMoves: Math.round(walk * 0.6), minFree: 3, walks: 3, heat: 0.02 });
    for (const m of moves) play(m.turn);
  }
  return out;

  function roam(st: State, stage: Stage, random: Rng, make: (t: Turn) => void) {
    const own = grips.flatMap((g, i) => (stage.groups.includes(g.group) ? [i] : []));
    const amounts = (g: number): readonly number[] => {
      const n = stepsOf(grips[g]);
      return stage.steps?.[grips[g].group] ?? Array.from({ length: n - 1 }, (_, i) => reduce(grips[g], i + 1));
    };
    let last = -1;
    for (let n = 0, guard = 0; n < stage.turns && guard < 60 * stage.turns; guard++) {
      const g = pick(own, random);
      if (last >= 0 && Math.abs(dot(grips[g].axis, grips[last].axis)) > 0.9999) continue;
      if (stage.align && !st.canTurn(g)) lineUp(st, g, stage.align, random, make);
      if (!st.canTurn(g)) continue;
      make({ grip: g, steps: pick(amounts(g), random) });
      last = g;
      n++;
    }
  }

  /** Turns each layer of a group that is in the way of grip g to one of the places where it is least so. */
  function lineUp(st: State, g: number, group: string, random: Rng, make: (t: Turn) => void) {
    grips.forEach((h, i) => {
      if (h.group !== group || !st.canTurn(i)) return;
      const before = st.blockers(g).length;
      const worth = Array.from({ length: stepsOf(h) - 1 }, (_, k) => {
        const t: Turn = { grip: i, steps: reduce(h, k + 1) };
        const next = st.clone();
        next.apply(t);
        return { t, left: next.blockers(g).length };
      });
      const least = Math.min(...worth.map((w) => w.left));
      if (least < before) make(pick(worth.filter((w) => w.left === least), random).t);
    });
  }
}
