/**
 * Scrambles: real turns only, each listed and played.
 *
 * First whole steps of the axes' own symmetry, chosen at random, which mix the pieces and keep the shape. Where the
 * puzzle jumbles, the walk shared by all jumbling puzzles (puzzle/jumble.ts) follows and leaves it out of shape.
 */

import { ChunkMeter, type StopTurn, intactness, jumbleWalk } from '../puzzle/jumble';
import { type Mat3, dot, length, mat3Vec, sub } from '../puzzle/vec';
import { GROUP } from './frame';
import type { Model } from './model';
import { formatMove, nameTurn, stepsOf } from './notation';
import { State, type Turn, type TurnDir, grip, gripAxis, gripLayer } from './state';

export interface NamedTurn extends Turn {
  readonly name: string;
}

export interface Scramble {
  readonly turns: readonly NamedTurn[];
  /** Turns before the jumbling walk. */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: ReadonlyArray<Omit<NamedTurn, 'rotId'> & { readonly rot: Mat3 }>;
  readonly mixed: number;
}

/** A small seeded random number generator (mulberry32). */
export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)];

export function scramble(model: Model, rng: () => number = Math.random): Scramble {
  const { spec } = model;
  const state = State.solved(model);
  const turns: NamedTurn[] = [];
  const play = (turn: Turn, dir?: TurnDir) => {
    turns.push({ ...turn, name: formatMove(model, nameTurn(state, turn, dir)) });
    state.apply(turn, false);
  };
  // Axes whose own symmetry keeps the shape.
  const whole = model.axes.flatMap((x, axis) => (spec.families[x.family].order > 1 ? x.cuts.map((_, layer) => grip(axis, layer)) : []));
  // The same share of turns for every kind of axis, however many there are of it.
  const kinds = spec.families.map((_, f) => whole.filter((g) => model.axes[gripAxis(g)].family === f)).filter((l) => l.length);
  let last: number[] = [];
  while (turns.length < spec.scramble.mix) {
    const g = pick(pick(kinds, rng), rng);
    const axis = gripAxis(g);
    // Not a turn that only adds to the one before, even past turns that do not touch it.
    if (last.includes(g)) continue;
    const near = model.neighbours[axis][gripLayer(g)];
    last = last.filter((h) => {
      const c = model.axes[gripAxis(h)].cuts[gripLayer(h)];
      return !(near[c >> 5] & (1 << (c & 31)));
    });
    last.push(g);
    const n = stepsOf(model, axis);
    const k = 1 + Math.floor(rng() * (n - 1));
    play(state.step(axis, gripLayer(g), 2 * k > n ? k - n : k));
  }
  const mixed = turns.length;
  if (spec.jumbles && spec.scramble.jumble) {
    const known = new WeakMap<State, Map<number, StopTurn<Turn>[]>>();
    const meter = new ChunkMeter(GROUP);
    const pieces = model.pieces.map((_, i) => i);
    const walk = jumbleWalk<State, StopTurn<Turn>, number>(
      state,
      {
        clone: (s) => s.clone(),
        apply: (s, m) => void s.apply(m.turn, false),
        free: (s) => s.free(),
        moves: (s, g, r) => {
          const dir: TurnDir = r() < 0.5 ? 1 : -1;
          let memo = known.get(s);
          if (!memo) known.set(s, (memo = new Map()));
          const key = 2 * g + (dir > 0 ? 1 : 0);
          let out = memo.get(key);
          if (!out) {
            out = s.stops(gripAxis(g), dir, gripLayer(g)).flatMap((x) => (x.angle <= Math.PI + 1e-6 ? [{ turn: x.turn, dir }] : []));
            memo.set(key, out);
          }
          return out;
        },
        labels: (s) => pieces.map((i) => meter.label(s.matrix(i))),
      },
      rng,
      { moves: spec.scramble.jumble, minMoves: spec.scramble.jumbleMin ?? 30, minFree: spec.scramble.minFree ?? 3, walks: 3, heat: 0.02 },
      last[last.length - 1],
    );
    walk.moves.forEach((m) => play(m.turn, m.dir));
  }
  return { turns, mixed };
}

// ---------------------------------------------------------------- how mixed a puzzle is

/** Share of the stickers of each shape that show their own colour on the face they are on, whichever way the puzzle is held. */
export function placedShares(state: State): number[] {
  const { model } = state;
  return model.shapes.map((_, s) => {
    const mine = model.pieces.flatMap((p, i) => (p.shape === s ? [i] : []));
    return mine.filter((i) => length(sub(state.center(i), model.pieces[i].center)) < 1e-3).length / mine.length;
  });
}

/** Per kind of neighbours when solved (two shapes, touching), the share that is still together. */
export function pairShares(state: State): { name: string; share: number; count: number }[] {
  const { model } = state;
  const near = pairsOf(model);
  return near.map(({ name, list }) => ({ name, count: list.length, share: list.filter(([a, b]) => state.deltaId(a) === state.deltaId(b)).length / list.length }));
}

const pairMemo = new WeakMap<Model, { name: string; list: [number, number][] }[]>();
function pairsOf(model: Model) {
  let known = pairMemo.get(model);
  if (known) return known;
  known = [];
  model.shapes.forEach((_, s) => {
    for (let t = s; t < model.shapes.length; t++) {
      const all = model.pieces.flatMap((p, i) => (p.shape === s ? model.pieces.flatMap((q, j) => (q.shape === t && (s !== t || j > i) ? [{ i, j, d: length(sub(p.center, q.center)) }] : [])) : []));
      if (!all.length) continue;
      const least = Math.min(...all.map((x) => x.d));
      // Only shapes that lie side by side.
      if (least > 0.6) continue;
      known!.push({ name: `${s}-${t}`, list: all.filter((x) => x.d < least + 1e-4).map((x) => [x.i, x.j]) });
    }
  });
  pairMemo.set(model, known);
  return known;
}

/** Sum of squared shares of the parts that still turn as one: 1 = the solved shape. */
export function intact(state: State): number {
  const meter = new ChunkMeter(GROUP);
  return intactness(state.model.pieces.map((_, i) => meter.label(state.matrix(i))));
}

/** The least jumbled side of the solid: share of its stickers on pieces out of shape. */
export function calmestSide(state: State): number {
  const { model } = state;
  const { faces } = model.spec.solid;
  const out = faces.map(() => 0);
  const all = faces.map(() => 0);
  model.pieces.forEach((p, i) => {
    const m = state.matrix(i);
    const isOut = state.isOut(i);
    for (const f of model.shapes[p.shape].faces) {
      const n = mat3Vec(m, faces[f].n);
      let side = 0;
      faces.forEach((q, k) => {
        if (dot(q.n, n) > dot(faces[side].n, n)) side = k;
      });
      all[side]++;
      if (isOut) out[side]++;
    }
  });
  return Math.min(...out.map((n, f) => (all[f] ? n / all[f] : 1)));
}

// ---------------------------------------------------------------- to and from the worker

export function scramblePortable(model: Model, seed: number): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return { turns: s.turns.map(({ rotId, ...t }) => ({ ...t, rot: model.table.get(rotId) })), mixed: s.mixed };
}

export function hydrateScramble(model: Model, p: PortableScramble): Scramble {
  return { turns: p.turns.map(({ rot, ...t }) => ({ ...t, rotId: model.table.intern(rot) })), mixed: p.mixed };
}
