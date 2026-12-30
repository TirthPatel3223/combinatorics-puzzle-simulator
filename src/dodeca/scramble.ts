import { ChunkMeter, type JumbleRules, jumbleWalk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { dot, mat3Vec } from '../puzzle/vec';
import { ALGORITHMS } from './algorithms';
import { hexScramble } from './hexmix';
import type { DodecaId } from './ids';
import { type DodecaModel, type Grip, dodecaModel } from './model';
import { notate, resolveTurn } from './notation';
import { DodecaState, type Turn, invertTurn } from './state';

/**
 * Scrambles, always a sequence of legal turns from solved that is listed and played in full:
 *   1. random turns by whole steps, which keep the shape (puzzles without whole steps start with the algorithms);
 *   2. on jumbling puzzles, algorithms that leave the shape and come back to it with neighbours parted (algorithms.ts);
 *   3. on those, random turns to any stop (`loose`), and then the jumbling walk of src/puzzle/jumble.ts, which breaks the shape up and leaves it so.
 */
export interface ScrambleOptions {
  readonly turns: number;
  readonly algorithms: number;
  /** Random turns to any stop that leaves enough axes free. */
  readonly loose?: number;
  readonly jumble: number;
}
export function defaultScramble(model: DodecaModel): ScrambleOptions {
  const { spec, grips } = model;
  if (spec.scramble) return spec.scramble;
  if (!spec.jumbles) return { turns: spec.group.length % 5 === 0 ? 70 : 40, algorithms: 0, jumble: 0 };
  const algorithms = ALGORITHMS[spec.id]?.length ? 20 : 0;
  if (grips[0].order === 1) return { turns: 0, algorithms, loose: 500, jumble: 80 };
  return { turns: Math.round(grips.length * 1.5), algorithms, loose: 120, jumble: 70 };
}

const shuffled = <T,>(list: readonly T[], rng: () => number): T[] => list.map((x) => [rng(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export interface Scramble {
  readonly turns: Turn[];
  /** Turns before the jumbling walk. */
  readonly mixed: number;
}

const played = new WeakMap<DodecaModel, Turn[][]>();
/** The algorithms of a puzzle as turns from the solved state, each back in shape at its end. */
export function algorithmsOf(model: DodecaModel): Turn[][] {
  let all = played.get(model);
  if (!all) played.set(model, (all = (ALGORITHMS[model.spec.id] ?? []).map((text) => {
    const at = DodecaState.solved(model);
    return text.split(' ').map((word) => {
      const r = resolveTurn(at, notate(model, word)!);
      if (!r.ok) throw new Error(`${model.spec.id}: ${text}: ${r.reason}`);
      at.apply(r.turn);
      return r.turn;
    });
  })));
  return all;
}

export function generateScramble(model: DodecaModel, seed: number, options = defaultScramble(model)): Scramble {
  if (model.grips.some((g) => g.stops)) return hexScramble(model, seed);
  const rng = mulberry32(seed);
  const { grips, spec } = model;
  const state = DodecaState.solved(model);
  const turns: Turn[] = [];
  const play = (t: Turn, label = t.label) => {
    state.apply(t);
    const last = turns[turns.length - 1];
    if (spec.jumbles || last?.grip !== t.grip) {
      turns.push({ ...t, label });
      return;
    }
    // Two turns of one layer in a row are one, or none.
    turns.pop();
    const { step, order } = grips[t.grip];
    const k = Math.round((last.angle + t.angle) / step);
    if (k % order) turns.push(state.stepTurn(t.grip, k));
  };
  const apart = grips.map((g) => grips.map((h) => g !== h && !spec.halves && Math.abs(dot(g.n, h.n)) > 1 - 1e-9));
  /** The turn itself, and on a puzzle cut in halves the opposite one: right after it that would be the same turn once more. */
  const same = grips.map((g) => grips.filter((h) => g === h || (spec.halves && dot(g.n, h.n) < -1 + 1e-9)).map((h) => h.index));
  /** Axes turned since the last turn that got in their way: turning one of those again would be one turn. */
  let spent = new Set<number>();
  const blocks = grips.some((g) => g.rare);
  // Crazy puzzles: only a face whose circle stays parts what lies inside a circle from what lies outside it. Where there are few
  // of those faces (Jupiter has two), they get every other turn.
  const parting = grips.filter((g) => g.code?.includes('0'));
  const scarce = parting.length * 2 < grips.length;
  const steps = (n: number) => {
    if (grips[0].order === 1) return;
    for (let i = 0; i < n; i++) {
      let g: number;
      let turn: Turn;
      do {
        // Turns that are free only now and then (half layers) are taken when they are.
        const rare = blocks && rng() < 0.6 ? grips.filter((x) => x.rare && !spent.has(x.index) && state.canTurn(x.index)) : [];
        const some = !rare.length && parting.length && scarce && rng() < 0.5 ? parting : rare;
        g = some.length ? some[Math.floor(rng() * some.length)].index : Math.floor(rng() * grips.length);
        turn = state.stepTurn(g, 1 + Math.floor(rng() * (grips[g].order - 1)));
      } while (spent.has(g) || !state.canTurn(g) || !state.within(turn));
      play(turn);
      spent = new Set([...spent].filter((x) => apart[g][x]).concat(same[g]));
    }
  };
  // Half layers turn only when all ten pieces round a face are split alongside it. Such pieces are brought in, two at a
  // time, from the layers below; then the half is turned; then on to another face.
  const faces = grips.filter((g) => !g.rare);
  const around = (g: Grip) => faces.filter((h) => h !== g && dot(g.n, h.n) > 0.1);
  let from: Grip | null = null;
  for (let round = 0; round < (spec.unlock ?? 0); round++) {
    const before: Grip | null = from;
    const to: Grip = shuffled(faces.filter((g) => !before || Math.abs(dot(g.n, before.n)) < 0.9), rng)[0];
    from = to;
    const halves = grips.filter((g) => g.rare && dot(g.n, to.n) > 1 - 1e-9);
    const ring = around(to);
    const below = faces.filter((g) => g !== to && !ring.includes(g));
    const wrong = (s: DodecaState) => s.check(halves[0].index).blockers.length;
    let left = wrong(state);
    for (let tries = 0; left && tries < 90; tries++) {
      let best: Turn[] | null = null;
      for (const x of shuffled(ring, rng)) for (const y of below.filter((g) => dot(g.n, x.n) > 0.1)) for (const a of [1, -1, 2, -2]) {
        const at = state.clone();
        const out = at.stepTurn(x.index, a);
        at.apply(out);
        for (const b of [1, -1, 2, -2]) {
          const then = at.clone();
          const list = [out, then.stepTurn(y.index, b), then.stepTurn(x.index, -a)];
          then.apply(list[1]);
          then.apply(list[2]);
          const n = wrong(then);
          if (n < left) [left, best] = [n, list];
        }
      }
      if (best) best.forEach((t) => play(t));
      else play(state.stepTurn(below[Math.floor(rng() * below.length)].index, 1 + Math.floor(rng() * 4)));
    }
    if (!left) play(state.stepTurn(halves[Math.floor(rng() * halves.length)].index, 1 + Math.floor(rng() * 4)));
    spent = new Set();
  }
  steps(options.turns);
  // Where every circle stays, the five lens-shaped edges round a face are moved by that face alone, as one ring. So that none of
  // those rings ends up at home, no face may have turned by a multiple of five steps in all.
  if (grips[0].code && parting.length === grips.length && grips.every((g) => !g.code!.includes('1'))) for (const { index, step, order } of grips) {
    const own = turns.flatMap((t, i) => (t.grip === index ? [i] : []));
    const by = (i: number) => (Math.round(turns[i].angle / step) + order) % order;
    if (own.length && own.reduce((a, i) => a + by(i), 0) % order === 0) {
      const last = own[own.length - 1];
      turns[last] = state.stepTurn(index, (by(last) % (order - 1)) + 1);
    }
  }
  if (options.algorithms) {
    const book = algorithmsOf(model);
    let bag: number[] = [];
    for (let n = 0; n < options.algorithms; n++) {
      if (!bag.length) bag = book.map((_, i) => i);
      const [k] = bag.splice(Math.floor(rng() * bag.length), 1);
      const m = spec.group[Math.floor(rng() * spec.group.length)];
      const list = rng() < 0.5 ? book[k] : [...book[k]].reverse().map(invertTurn);
      for (const t of list) {
        const n0 = mat3Vec(m, grips[t.grip].n);
        const grip = grips.findIndex((g) => dot(g.n, n0) > 1 - 1e-6);
        // The same turn from here; its name is looked up, because an undone turn may end at another numbered stop.
        const turn = { ...t, grip };
        play(turn, nameOf(state, turn));
      }
      spent = new Set([turns[turns.length - 1].grip]);
      steps(2);
    }
  }
  const mixed = turns.length;
  const minFree = Math.max(2, Math.round(grips.length * 0.08));
  for (let i = 0, last = turns[turns.length - 1]?.grip; i < (options.loose ?? 0); i++) {
    const free = state.freeGrips().filter((g) => g !== last);
    for (let tries = 0; tries < 30; tries++) {
      const stops = state.stops(free[Math.floor(rng() * free.length)], rng() < 0.5 ? 1 : -1);
      if (!stops.length) continue;
      const turn = stops[Math.floor(rng() * stops.length)];
      const next = state.clone();
      next.apply(turn);
      if (next.freeGrips().length < minFree) continue;
      play(turn);
      last = turn.grip;
      break;
    }
  }
  if (options.jumble) {
    const shown = Array.from({ length: model.surface }, (_, i) => i).filter((i) => model.kinds[model.pieces[i].kind].inside.length);
    const meter = new ChunkMeter(spec.group);
    const rules: JumbleRules<DodecaState, Turn, number> = {
      clone: (s) => s.clone(),
      apply: (s, t) => void s.apply(t),
      free: (s) => s.freeGrips(),
      moves: (s, axis, r) => s.stops(axis, r() < 0.5 ? 1 : -1),
      labels: (s) => shown.map((i) => meter.label(s.matrix(i))),
    };
    const result = jumbleWalk(state, rules, rng, {
      moves: options.jumble, minMoves: Math.round(options.jumble * 0.75), minFree, walks: 2, choices: 4, patience: 16, heat: 0.02,
    }, turns.length ? turns[turns.length - 1].grip : undefined);
    result.moves.forEach((t) => play(t));
  }
  return { turns, mixed };
}

/** How a turn is written in this state. */
export function nameOf(state: DodecaState, t: Turn): string {
  const dir = t.angle > 0 ? 1 : -1;
  const hit = state.stops(t.grip, dir).find((s) => Math.abs(s.angle - t.angle) < 1e-4);
  if (!hit) throw new Error(`${state.model.spec.id}: no stop at ${t.angle} on ${state.model.grips[t.grip].id}`);
  return hit.label;
}

export const scrambleFor = (id: DodecaId, seed: number): Scramble => generateScramble(dodecaModel(id), seed);
