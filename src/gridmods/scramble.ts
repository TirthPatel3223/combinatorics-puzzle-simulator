/**
 * Scrambles. Layers that stand askew in the solved shape are lined up first. Then come random turns that the puzzle
 * allows at that moment. That is enough where every layer always turns. A puzzle that blocks itself keeps drifting back
 * to the same few open layers, so there the scramble has a recipe: rounds of set-up turns and algorithms found by search
 * (algorithms.ts), and then short runs of turns, each picked out of many legal ones because it parts the most pieces that
 * still sit together as in the solved puzzle. Everything is a real sequence of turns, listed and played move by move.
 */

import { length, sub } from '../puzzle/vec';
import type { Model } from './model';
import { parseTurns } from './notation';
import { duoScramble } from './reopen';
import { State, type Turn, invertTurn, reduce, stepsOf } from './state';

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

export function scramble(model: Model, rng: Rng = Math.random): Turn[] {
  if (model.spec.thin) return duoScramble(model, rng);
  const turns = mixed(model, rng);
  return model.spec.recipe?.tidy ? tidy(model, turns) : turns;
}

/** The same turns, with those of one layer put together where only turns about the same axis lie between them. */
export function tidy(model: Model, turns: readonly Turn[]): Turn[] {
  const { grips } = model.spec;
  const out: Turn[] = [];
  for (const t of turns) {
    let at = out.length - 1;
    while (at >= 0 && out[at].grip !== t.grip && grips[out[at].grip].k === grips[t.grip].k && !grips[out[at].grip].odd) at--;
    if (at < 0 || out[at].grip !== t.grip || grips[t.grip].odd) {
      out.push(t);
      continue;
    }
    const steps = reduce(grips[t.grip], out[at].steps + t.steps);
    if (steps) out[at] = { grip: t.grip, steps };
    else out.splice(at, 1);
  }
  return out;
}

function mixed(model: Model, rng: Rng): Turn[] {
  let turns = attempt(model, rng);
  if (!model.spec.recipe?.parts) return turns;
  const pairs = partners(model);
  const whole = (list: readonly Turn[]) => {
    const state = State.solved(model);
    for (const t of list) state.apply(t);
    const { open } = model.spec.recipe!;
    return pairs.filter(([a, b]) => state.turnOf(a) === state.turnOf(b)).length + (open && state.free().size < open ? SHUT : 0);
  };
  let left = whole(turns);
  for (let i = 0; i < REDO && left > 0; i++) {
    const other = attempt(model, rng);
    const now = whole(other);
    if (now < left) [turns, left] = [other, now];
  }
  return turns;
}

function attempt(model: Model, rng: Rng): Turn[] {
  const { spec } = model;
  const { grips } = spec;
  const state = State.solved(model);
  const out: Turn[] = [];
  const play = (t: Turn) => {
    if (!state.apply(t)) throw new Error('A scramble turn was blocked');
    const last = out[out.length - 1];
    // Two turns of one layer in a row are one turn.
    if (last?.grip === t.grip && !grips[t.grip].odd) {
      out.pop();
      const steps = reduce(grips[t.grip], last.steps + t.steps);
      if (steps) out.push({ grip: t.grip, steps });
    } else out.push(t);
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
  const main = grips.flatMap((g, i) => (g.odd ? [] : [i]));
  let stretch: number[] = [];
  // Where every axis has two layers, turning the other one is the same turn with the whole puzzle held differently.
  const halves = spec.cuts.every((c) => c.length === 1);
  /** Random legal turns. Layers of one axis commute, so none comes twice before another axis turns. */
  const wander = (count: number): Turn[] => {
    const made: Turn[] = [];
    for (let guard = 0; made.length < count && guard < 60 * count; guard++) {
      const grip = pick(main);
      const same = stretch.length > 0 && grips[grip].k === grips[stretch[0]].k;
      if ((same && (halves || stretch.includes(grip))) || !state.canTurn(grip)) continue;
      const t = { grip, steps: reduce(grips[grip], 1 + Math.floor(rng() * (stepsOf(grips[grip]) - 1))) };
      play(t);
      made.push(t);
      stretch = same ? [...stretch, grip] : [grip];
    }
    return made;
  };
  for (const name of spec.lead) parseTurns(model, name).forEach(play);
  if (halves && spec.lead.length) stretch = main.filter((g) => grips[g].k === spec.main);
  const { recipe } = spec;
  if (!recipe) {
    wander(spec.scramble);
    return out;
  }
  const algorithms = recipe.algorithms.map((a) => parseTurns(model, a));
  for (let r = 0; r < recipe.rounds; r++) {
    // Turns that keep the same layers open.
    const layout = state.layout();
    for (let i = 0, made = 0; i < 40 && made < 2; i++) {
      const grip = pick(main);
      const t = { grip, steps: reduce(grips[grip], 1 + Math.floor(rng() * (stepsOf(grips[grip]) - 1))) };
      const test = state.clone();
      if (stretch.includes(grip) || !test.apply(t) || test.layout() !== layout) continue;
      play(t);
      stretch = [grip];
      made++;
    }
    // Set-up turns, an algorithm that fits, and the set-up undone: the same layers are open, other pieces have moved.
    const setup = wander(Math.floor(rng() * 3));
    const fits = algorithms.filter((a) => {
      const test = state.clone();
      return a.every((t) => test.apply(t));
    });
    if (fits.length) pick(fits).forEach(play);
    [...setup].reverse().map(invertTurn).every((t) => state.canTurn(t.grip) && (play(t), true));
    stretch = [];
  }
  // A pair that is hard to part counts for more than plain neighbours.
  const pairs = recipe.parts ? [...neighbours(model), ...partners(model), ...partners(model), ...partners(model)] : neighbours(model);
  const joined = (s: State) => pairs.reduce((n, [a, b]) => n + (s.turnOf(a) === s.turnOf(b) ? 1 : 0), 0);
  const last = () => out[out.length - 1]?.grip ?? -1;
  if (recipe.deep) {
    const all = main.flatMap((grip) => Array.from({ length: stepsOf(grips[grip]) - 1 }, (_, i): Turn => ({ grip, steps: reduce(grips[grip], i + 1) })));
    for (let r = 0; r < recipe.runs; r++) {
      wander(2);
      let best = [{ at: state.clone(), run: [] as Turn[], score: 0 }];
      for (let d = 0; d < recipe.deep; d++) {
        const seen = new Set<number>();
        const next: typeof best = [];
        for (const b of best) {
          for (const t of all) {
            if (t.grip === (b.run[b.run.length - 1]?.grip ?? last())) continue;
            const at = b.at.clone();
            if (!at.apply(t)) continue;
            const key = at.hash();
            if (seen.has(key)) continue;
            seen.add(key);
            next.push({ at, run: [...b.run, t], score: joined(at) + 10 * rng() });
          }
        }
        best = next.sort((a, b) => a.score - b.score).slice(0, WIDTH);
      }
      best[0]?.run.forEach(play);
    }
    return out;
  }
  for (let r = 0; r < recipe.runs; r++) {
    let best: Turn[] = [];
    let score = Infinity;
    for (let i = 0; i < TRIES; i++) {
      const test = state.clone();
      const run: Turn[] = [];
      for (let l = 1 + Math.floor(rng() * 3); l > 0; l--) {
        const grip = pick(main);
        const t = { grip, steps: reduce(grips[grip], 1 + Math.floor(rng() * (stepsOf(grips[grip]) - 1))) };
        if (grip === (run[run.length - 1]?.grip ?? last()) || !test.apply(t)) continue;
        run.push(t);
      }
      if (!run.length) continue;
      // Chance keeps two scrambles from settling into the same corner, and short runs are preferred.
      const shut = recipe.open && test.free().size < recipe.open ? SHUT : 0;
      const now = joined(test) + (0.5 + rng()) * run.length + shut;
      if (now < score) [best, score] = [run, now];
    }
    best.forEach(play);
  }
  return out;
}

const TRIES = 60;
/** Counts as so many neighbours left together: more than any run of turns parts. */
const SHUT = 1000;
/** At most this many more scrambles are made to part every pair. */
const REDO = 24;
const WIDTH = 9;

const near = new WeakMap<Model, [number, number][]>();
/** Every piece with the three nearest to it in the solved puzzle. */
function neighbours(model: Model): [number, number][] {
  const hit = near.get(model);
  if (hit) return hit;
  const { pieces } = model;
  const far = (a: number, b: number) => length(sub(pieces[a].center, pieces[b].center));
  const all = [...pieces.keys()];
  const list = all.flatMap((i) => all.filter((j) => j !== i).sort((a, b) => far(i, a) - far(i, b)).slice(0, 3).map((j): [number, number] => [i, j]));
  near.set(model, list);
  return list;
}

const beside = new WeakMap<Model, [number, number][]>();
/** Pieces that make one box together: only a single cut parts them. */
export function partners(model: Model): [number, number][] {
  const hit = beside.get(model);
  if (hit) return hit;
  const { pieces, spec } = model;
  const list = pieces.flatMap(({ block: a }, i) =>
    pieces.flatMap(({ block: b }, j): [number, number][] => {
      const off = ([0, 1, 2] as const).filter((k) => a.lo[k] !== b.lo[k] || a.hi[k] !== b.hi[k]);
      return off.length === 1 && off[0] !== spec.main && a.hi[off[0]] === b.lo[off[0]] ? [[i, j]] : [];
    }),
  );
  beside.set(model, list);
  return list;
}
