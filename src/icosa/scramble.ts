/**
 * Scrambles: real turns only, each listed and played.
 *
 * First whole steps of the axes' own symmetry, chosen at random, which mix the pieces and keep the shape. Where the
 * puzzle jumbles, the walk shared by all jumbling puzzles (puzzle/jumble.ts) follows and leaves it out of shape.
 */

import { aligningTurn } from '../curvy/orient';
import { ChunkMeter, type StopTurn, intactness, jumbleWalk } from '../puzzle/jumble';
import { type Mat3, type Vec3, dot, length, mat3Vec, sub } from '../puzzle/vec';
import { GROUP } from './frame';
import type { Model } from './model';
import { petalTurns } from './petals';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { State, type Turn, type TurnDir, grip, gripAxis, gripLayer, invertTurn, stepsIn } from './state';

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

/** A sequence, and the places it moves pieces from, on the solved puzzle and in every other way round. */
interface Placed {
  readonly moves: ReturnType<typeof parseSequence>;
  readonly from: readonly number[];
  /** Places of the pairs it parts (see `parts` in the scramble's settings). */
  readonly parted: ReadonlyArray<readonly [number, number]>;
}

const placedMemo = new WeakMap<Model, Placed[]>();
/** Every algorithm of the puzzle at all sixty places, forwards and backwards. */
function algorithmsOf(model: Model): Placed[] {
  let known = placedMemo.get(model);
  if (known) return known;
  known = [];
  const at = new Map(model.pieces.map((p, i) => [placeKey(p.center), i]));
  const axisAt = new Map(model.axes.map((x, i) => [`${model.axes[i].family}${placeKey(x.a)}`, i]));
  for (const text of model.spec.scramble.algorithms ?? []) {
    const forth = parseSequence(model, text);
    const st = State.solved(model);
    const back: typeof forth = [];
    for (const m of forth) {
      const turn = resolveMove(st, m);
      if (!turn) throw new Error(`${model.spec.id}: "${text}" is blocked`);
      st.apply(turn, false);
      back.unshift(nameTurn(st, invertTurn(model, turn), m.dir > 0 ? -1 : 1));
    }
    if (!st.inShape()) throw new Error(`${model.spec.id}: "${text}" does not end in shape`);
    const moved = model.pieces.flatMap((_, i) => (st.deltaId(i) ? [i] : []));
    const pairs = partsOf(model).filter(([a, b]) => st.deltaId(a) !== st.deltaId(b));
    for (const g of GROUP) {
      const axis = model.axes.map((x) => axisAt.get(`${x.family}${placeKey(mat3Vec(g, x.a))}`)!);
      const from = moved.map((i) => at.get(placeKey(mat3Vec(g, model.pieces[i].center)))!);
      const place = (i: number) => at.get(placeKey(mat3Vec(g, model.pieces[i].center)))!;
      known.push({ moves: forth.map((m) => ({ ...m, axis: axis[m.axis] })), from, parted: pairs.map(([a, b]) => [place(a), place(b)] as const) });
      // Backwards it takes pairs apart where they went.
      const later = pairsWhere(model, st, at);
      known.push({ moves: back.map((m) => ({ ...m, axis: axis[m.axis] })), from, parted: later.map(([a, b]) => [place(a), place(b)] as const) });
    }
  }
  placedMemo.set(model, known);
  return known;
}

/** The pairs of neighbours that only an extra cut parts. */
const partsOf = (model: Model): readonly (readonly [number, number])[] => {
  const { parts } = model.spec.scramble;
  return (parts ?? []).flatMap((p) => pairsOf(model).find((q) => q.name === p.join('-'))!.list);
};
/** Of the places of such pairs, those whose two pieces came there from different pairs. */
function pairsWhere(model: Model, state: State, at: ReadonlyMap<string, number>): readonly (readonly [number, number])[] {
  const now = new Map(model.pieces.map((_, i) => [at.get(placeKey(state.center(i))), i]));
  return partsOf(model).filter(([a, b]) => {
    const [p, q] = [now.get(a), now.get(b)];
    return p !== undefined && q !== undefined && state.deltaId(p) !== state.deltaId(q);
  });
}

const placeKey = (v: Vec3): string => v.map((x) => Math.round(x * 1e4) || 0).join(',');

/** A scramble; where the puzzle jumbles, the best of a few: the one that leaves no side of the solid in shape. */
export function scramble(model: Model, rng: () => number = Math.random): Scramble {
  const tries = model.spec.jumbles && model.spec.scramble.jumble ? 6 : 1;
  let best: Scramble | null = null;
  let most = -Infinity;
  for (let k = 0; k < tries; k++) {
    const { state, ...s } = once(model, rng);
    if (tries === 1) return s;
    const worth = Math.min(calmestSide(state), 0.35) - intact(state);
    if (worth > most) [best, most] = [s, worth];
  }
  return best!;
}

function once(model: Model, rng: () => number): Scramble & { readonly state: State } {
  const { spec } = model;
  const state = State.solved(model);
  const turns: NamedTurn[] = [];
  const play = (turn: Turn, dir?: TurnDir) => {
    turns.push({ ...turn, name: formatMove(model, nameTurn(state, turn, dir)) });
    state.apply(turn, false);
  };
  if (spec.rings || spec.petals) {
    (spec.petals ? petalTurns : ringTurns)(state, rng, play);
    return { turns, mixed: turns.length, state };
  }
  // Axes whose own symmetry keeps the shape.
  const own = model.axes.flatMap((x, axis) => (spec.families[x.family].order > 1 ? x.cuts.map((_, layer) => grip(axis, layer)) : []));
  // The same share of turns for every kind of axis, however many there are of it.
  const kinds = spec.families.map((_, f) => own.filter((g) => model.axes[gripAxis(g)].family === f)).filter((l) => l.length);
  if (model.flowers) kinds.push(model.axes.map((x, axis) => grip(axis, x.cuts.length)));
  let last: number[] = [];
  const algorithms = algorithmsOf(model);
  const rounds = algorithms.length ? (spec.scramble.rounds ?? 0) : 0;
  /** How often an algorithm has moved each piece: the next one goes where that was least. */
  const reached = model.pieces.map(() => 0);
  const algorithm = () => {
    const at = new Map(model.pieces.map((_, i) => [placeKey(state.center(i)), i]));
    const here = (p: number) => at.get(placeKey(model.pieces[p].center))!;
    let best = algorithms[0];
    let least = Infinity;
    for (let t = 0; t < (model.spec.scramble.parts ? 160 : 40); t++) {
      const a = pick(algorithms, rng);
      const whole = a.parted.filter(([p, q]) => state.deltaId(here(p)) === state.deltaId(here(q))).length;
      const cost = -1e4 * whole + a.from.reduce((sum, p) => sum + 3 ** Math.min(6, reached[here(p)]), 0) / a.from.length + rng() * 0.01;
      if (cost < least) [best, least] = [a, cost];
    }
    for (const p of best.from) reached[here(p)]++;
    for (const m of best.moves) play(resolveMove(state, m)!, m.dir);
    last = [];
  };
  let played = 0;
  for (let whole = 0; whole < spec.scramble.mix || played < rounds; ) {
    if (rounds && played * spec.scramble.mix <= whole * rounds) {
      algorithm();
      played++;
    }
    if (whole >= spec.scramble.mix) continue;
    const g = pick(pick(kinds, rng), rng);
    const axis = gripAxis(g);
    // Not a turn that only adds to the one before, even past turns that do not touch it.
    if (last.includes(g)) continue;
    whole++;
    const near = model.neighbours[axis][gripLayer(g)];
    last = last.filter((h) => {
      // A flower's own turns only add up, whatever comes between them.
      if (!near || model.isFlower(gripAxis(h), gripLayer(h))) return true;
      const c = model.axes[gripAxis(h)].cuts[gripLayer(h)];
      return !(near[c >> 5] & (1 << (c & 31)));
    });
    last.push(g);
    const n = stepsIn(model, axis, gripLayer(g));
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
  return { turns, mixed, state };
}

/**
 * Where parts carry rings of their own (Rhombic Tuttminx 66) a neighbour turns only while the rings at both its ends are in
 * line with it. So every such turn follows two that line them up, each on one of the ring's sides at random; at the end
 * every ring is left at any of its stops.
 */
function ringTurns(state: State, rng: () => number, play: (turn: Turn, dir?: TurnDir) => void): void {
  const { model } = state;
  const { family, cuts, order } = model.spec.rings!;
  const holders = model.axes.flatMap((x, i) => (x.family === family ? [i] : []));
  const turned = model.axes.flatMap((x, i) => (x.family === cuts ? [i] : []));
  /** Turns a ring by the stop at this angle, the short way round. */
  const to = (axis: number, angle: number) => {
    const signed = angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
    if (Math.abs(signed) < 1e-4) return;
    const dir: TurnDir = signed > 0 ? 1 : -1;
    const stop = state.stops(axis, dir).find((s) => Math.abs(s.angle - Math.abs(signed)) < 1e-4);
    if (!stop) throw new Error(`${model.spec.id}: no stop at ${signed}`);
    play(stop.turn, dir);
  };
  let last = -1;
  for (let k = 0; k < model.spec.scramble.mix; k++) {
    const e = pick(turned.filter((i) => i !== last), rng);
    last = e;
    const out = model.axes[e].a;
    for (const v of holders) {
      const a = model.axes[v].a;
      if (dot(a, out) < 0.7) continue;
      // The middle piece never leaves its part, and all of the ring's cuts bound it.
      const middle = model.pieces.findIndex((p) => model.shapes[p.shape].middleOf >= 0 && dot(p.center, a) > 0.999 * length(p.center));
      const wall = model.shapes[model.pieces[middle].shape].bounds.map((i) => model.walls[i]).find((w) => w.axis < 0)!;
      const { angle } = aligningTurn(a, mat3Vec(state.matrix(middle), wall.a), out)!;
      to(v, angle + (2 * Math.PI * Math.floor(rng() * order)) / order);
    }
    play(state.step(e, 0, 1));
  }
  for (const v of holders) {
    const stops = state.stops(v, rng() < 0.5 ? 1 : -1).filter((s) => s.angle <= Math.PI + 1e-6);
    play(pick(stops, rng).turn);
  }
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
export function pairsOf(model: Model) {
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
