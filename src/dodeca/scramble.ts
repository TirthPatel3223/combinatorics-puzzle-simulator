import { ChunkMeter, type JumbleRules, jumbleWalk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { dot, mat3Vec } from '../puzzle/vec';
import { ALGORITHMS } from './algorithms';
import type { DodecaId } from './ids';
import { type DodecaModel, dodecaModel } from './model';
import { notate, resolveTurn } from './notation';
import { distanceTo } from './region';
import { DodecaState, type Turn, invertTurn } from './state';

/**
 * Scrambles, always a sequence of legal turns from solved that is listed and played in full:
 *   1. random turns by whole steps, which keep the shape;
 *   2. on jumbling puzzles, algorithms that leave the shape and come back to it with neighbours parted (algorithms.ts);
 *   3. on those, the jumbling walk of src/puzzle/jumble.ts, which breaks the shape up and leaves it so.
 */
export interface ScrambleOptions {
  readonly turns: number;
  readonly algorithms: number;
  readonly jumble: number;
}
export function defaultScramble(model: DodecaModel): ScrambleOptions {
  const { spec, grips } = model;
  if (spec.scramble) return spec.scramble;
  if (!spec.jumbles) return { turns: spec.group.length === 60 ? 70 : 40, algorithms: 0, jumble: 0 };
  if (grips[0].order === 1) return { turns: 0, algorithms: 0, jumble: 260 };
  return { turns: Math.round(grips.length * 1.5), algorithms: ALGORITHMS[spec.id]?.length ? 16 : 0, jumble: 70 };
}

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
  const rng = mulberry32(seed);
  const { grips, spec } = model;
  const state = DodecaState.solved(model);
  const turns: Turn[] = [];
  const play = (t: Turn, label = t.label) => {
    state.apply(t);
    turns.push({ ...t, label });
  };
  const apart = grips.map((g) => grips.map((h) => g !== h && Math.abs(dot(g.n, h.n)) > 1 - 1e-9));
  /** Axes turned since the last turn that got in their way: turning one of those again would be one turn. */
  let spent = new Set<number>();
  const blocks = grips.some((g) => g.rare);
  const steps = (n: number) => {
    for (let i = 0; i < n; i++) {
      let g: number;
      let turn: Turn;
      do {
        // Turns that are free only now and then (half layers) are taken when they are.
        const rare = blocks && rng() < 0.6 ? grips.filter((x) => x.rare && !spent.has(x.index) && state.canTurn(x.index)) : [];
        g = rare.length ? rare[Math.floor(rng() * rare.length)].index : Math.floor(rng() * grips.length);
        turn = state.stepTurn(g, 1 + Math.floor(rng() * (grips[g].order - 1)));
      } while (spent.has(g) || !state.canTurn(g) || !state.within(turn));
      play(turn);
      spent = new Set([...spent].filter((x) => apart[g][x]).concat(g));
    }
  };
  for (const u of spec.unlock ?? []) {
    const [face, half, by, low] = [u.face, u.half, ...u.by].map((id) => model.gripById.get(id)!.index);
    const cap = (id: string) => model.caps.findIndex((c) => c.id === id);
    const corner = [u.face, ...u.corner].map(cap);
    // The corner in the working place, twisted until it is split alongside the face; then on to the next one.
    const stuck = () => state.check(half).blockers.some((i) => corner.every((c) => distanceTo(model.caps[c].region, mat3Vec(state.matrix(i), model.pieces[i].centre)) < 0));
    for (let i = 0; i < 5; i++) {
      for (let tries = 0; stuck() && tries < 2; tries++) for (let k = 0; k < 2; k++) for (const [g, s] of [[by, -1], [low, -1], [by, 1], [low, 1]] as const) play(state.stepTurn(g, s));
      if (i < 4) play(state.stepTurn(face, 1));
    }
    if (state.canTurn(half)) play(state.stepTurn(half, 1 + Math.floor(rng() * 4)));
    spent = new Set();
  }
  steps(options.turns);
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
      moves: options.jumble, minMoves: Math.round(options.jumble * 0.75), minFree: Math.max(2, Math.round(grips.length * 0.08)), walks: 2, choices: 4, patience: 16, heat: 0.02,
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
