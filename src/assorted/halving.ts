/**
 * Scrambles of a Megaminx built round a 2x2x2, whose corners, edges and centres are cut into pieces (the WitEden 2x2 Megaminx).
 *
 * Only a half turn parts such pieces, and only those of the four corners and four edges that lie across its cut at that moment; side
 * turns move corners and edges whole. A half is free only while the lines of the four centres on its cut match those of their discs.
 * So random turns part the same few again and again: after a hundred of them some 45 % are still whole. Here every scramble searches
 * for the sequences that do it:
 *
 *   1. quarter turns of halves mix the 2x2x2 and its discs and end in the shape of the solid;
 *   2. round by round some side turns bring whole corners and edges onto a cut and match its lines, then the half parts them: turned
 *      over, or part way (63.4 degrees), where two mixed sides meet that turn by 180 degrees and swap half a side each, and back. In
 *      this shape all turns are permutations of places, so many sequences can be compared; the best go on (a beam search);
 *   3. a walk over all stops leaves the solid out of shape.
 *
 * What it reaches is in docs/twos.md; tools/assorted/minxbase.gen.ts measures it.
 */

import { intactness, ChunkMeter, type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, type Vec3, axisAngleMat3, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { groupOf } from './kit';
import type { Model } from './model';
import { State, type Turn } from './state';

const DEG = Math.PI / 180;
/** From one side to the one beside it across a cut. */
const NEXT = Math.atan(2);
/** The ways a half parts pieces: turned over, or part way and back with one or both of the mixed sides turned between. */
type Way = { readonly over: true } | { readonly over: false; readonly dir: 1 | -1; readonly sides: readonly number[] };
interface Half {
  readonly way: Way;
  readonly turns: number;
  readonly to: Uint16Array;
}
interface World {
  /** Grips of the solid's twelve sides, and per side where its turns by 1 to 4 fifths take every place. */
  readonly sides: readonly number[];
  readonly turned: readonly (readonly Uint16Array[])[];
  /** Per axis of the 2x2x2 a grip of a half, the four sides (indices) its cut runs through, and what it can do. */
  readonly axes: ReadonlyArray<{ readonly grip: number; readonly across: readonly number[]; readonly halves: readonly Half[] }>;
  /** Pieces of one corner, edge or centre that touch, and per kind of pair the place beside every place. */
  readonly pairs: ReadonlyArray<{ readonly i: number; readonly j: number; readonly kind: number }>;
  readonly beside: readonly Int16Array[];
  /** Two pieces of the 2x2x2 that touch. */
  readonly inner: ReadonlyArray<readonly [number, number]>;
  /** A place on the ring of every side, and the side of every such place. */
  readonly ring: readonly number[];
  readonly sideOf: ReadonlyMap<number, number>;
  /** The rotations of the solid without its lines. */
  readonly solid: readonly Mat3[];
}

const worlds = new WeakMap<Model, World>();
function worldOf(model: Model): World {
  let known = worlds.get(model);
  if (known) return known;
  const { pieces, spec } = model;
  const { grips } = spec;
  const start = State.solved(model);
  const sides = grips.flatMap((g, i) => (g.group === spec.halving && start.canTurn(i) ? [i] : []));
  const of = sides.map((g) => new Set(start.members(g)));
  /** The sides a piece turns with: 3 on a corner, 2 on an edge, 1 on a centre, none on the 2x2x2. */
  const on = pieces.map((_, i) => of.flatMap((s, k) => (s.has(i) ? [k] : [])));
  const rings = on.flatMap((o, i) => (o.length === 1 ? [i] : []));
  const after = (turns: (st: State) => void, loose: readonly number[] = []): Uint16Array => {
    const st = State.solved(model);
    turns(st);
    return placesOf(st, new Set(loose));
  };
  const axes = [0, 1, 2].map((k) => {
    const grip = grips.findIndex((g) => g.group !== spec.halving && g.axis[k] > 0.9);
    const across = sides.flatMap((s, i) => (Math.abs(grips[s].axis[k]) < 1e-6 ? [i] : []));
    const ways: Way[] = [{ over: true }];
    for (const dir of [1, -1] as const) {
      const st = State.solved(model);
      st.apply(turnBy(st, grip, dir * NEXT));
      const mixed = across.map((i) => sides[i]).filter((s) => st.canTurn(s));
      ways.push(...mixed.map((s): Way => ({ over: false, dir, sides: [s] })), { over: false, dir, sides: mixed });
    }
    return { grip, across, halves: ways.map((way): Half => ({ way, turns: way.over ? 1 : 2 + way.sides.length, to: after((st) => turnsOf(st, grip, way).forEach((t) => st.apply(t))) })) };
  });
  const list = pieces.flatMap((p, i) => pieces.flatMap((q, j) => (j > i && on[i].join() === on[j].join() ? [{ i, j, d: length(sub(p.center, q.center)), kind: `${on[i].length} ${p.faces.join() === q.faces.join()}` }] : [])));
  const kinds = [...new Set(list.map((x) => x.kind))].filter((k) => k[0] !== '0');
  const touching = (kind: string) => {
    const own = list.filter((x) => x.kind === kind);
    const least = Math.min(...own.map((x) => x.d));
    return own.filter((x) => x.d < least + 1e-3);
  };
  const beside = kinds.map(() => new Int16Array(pieces.length).fill(-1));
  const pairs = kinds.flatMap((k, kind) => touching(k).map(({ i, j }) => {
    [beside[kind][i], beside[kind][j]] = [j, i];
    return { i, j, kind };
  }));
  const core = pieces.flatMap((_, i) => (on[i].length ? [] : [i]));
  const reach = Math.min(...core.slice(1).map((i) => length(sub(pieces[i].center, pieces[core[0]].center))));
  const ring = sides.map((_, k) => on.findIndex((o) => o.length === 1 && o[0] === k));
  known = {
    sides, axes, pairs, beside, ring,
    turned: sides.map((s) => [1, 2, 3, 4].map((k) => after((st) => st.apply(st.step(s, k)), rings))),
    inner: core.flatMap((i) => core.flatMap((j): [number, number][] => (j > i && length(sub(pieces[i].center, pieces[j].center)) < reach + 1e-2 ? [[i, j]] : []))),
    sideOf: new Map(on.flatMap((o, i) => (o.length === 1 ? [[i, o[0]] as const] : []))),
    solid: groupOf([axisAngleMat3(grips[sides[0]].axis, 72 * DEG), axisAngleMat3(normalize([1, 1, 1]), 120 * DEG)]),
  };
  worlds.set(model, known);
  return known;
}

/**
 * Which place of the solved puzzle every piece is in; the puzzle must have its shape. A ring whose line is off that of its disc is in
 * none, and stays in the one it was in: only the `loose` ones may be.
 */
function placesOf(st: State, loose: ReadonlySet<number> = new Set()): Uint16Array {
  const { pieces } = st.model;
  return Uint16Array.from(pieces, (p, i) => {
    const q: Vec3 = mat3Vec(st.matrix(i), p.center);
    const at = pieces.findIndex((r) => length(sub(r.center, q)) < 1e-4);
    if (at < 0 && loose.has(i)) return i;
    if (at < 0) throw new Error(`${st.model.spec.id}: out of shape`);
    return at;
  });
}

/** The turn to the stop at this angle (anticlockwise if positive). */
function turnBy(st: State, grip: number, angle: number): Turn {
  const stop = st.stops(grip, angle > 0 ? 1 : -1).find((s) => Math.abs(s.angle - Math.abs(angle)) < 1e-4);
  if (!stop) throw new Error(`${st.model.spec.id}: ${st.model.spec.grips[grip].name} has no stop at ${(angle / DEG).toFixed(1)} degrees`);
  return stop.turn;
}
/** What a way means from a state in the solid's shape. */
function turnsOf(from: State, grip: number, way: Way): Turn[] {
  if (way.over) return [from.step(grip, 2)];
  const st = from.clone();
  const out: Turn[] = [];
  const play = (t: Turn) => {
    st.apply(t, false);
    out.push(t);
  };
  play(turnBy(st, grip, way.dir * NEXT));
  for (const s of way.sides) play(turnBy(st, s, -Math.PI));
  play(turnBy(st, grip, -way.dir * NEXT));
  return out;
}

/** How many pairs of one corner, edge or centre are still together. */
function wholeAt(w: World, at: Uint16Array): number {
  let n = 0;
  for (const { i, j, kind } of w.pairs) if (w.beside[kind][at[i]] === at[j]) n++;
  return n;
}
/** Share of the pairs of one corner, edge or centre whose pieces are still together, whatever the shape. */
export function wholeShare(state: State): number {
  const { pairs } = worldOf(state.model);
  return pairs.filter(({ i, j }) => state.orientation(i) === state.orientation(j)).length / pairs.length;
}
/** The same for the parts of the 2x2x2 inside. */
export function innerShare(state: State): number {
  const { inner } = worldOf(state.model);
  return inner.filter(([i, j]) => state.orientation(i) === state.orientation(j)).length / inner.length;
}
const outerLabels = (state: State, meter: ChunkMeter): number[] => state.model.pieces.flatMap((p, i) => (p.isFlat ? [meter.label(state.matrix(i))] : []));
/** Sum of squared shares of the outside that still belongs to one dodecahedron: 1 in the solid's shape however mixed its colours are. */
export const solidShare = (state: State): number => intactness(outerLabels(state, new ChunkMeter(worldOf(state.model).solid)));

/** What a turn costs, counted in pairs left whole: at first, and towards the end, when a pair takes many turns to part. */
const COST = 0.45;
const COST_END = 0.15;
/** Ways followed at once, sequences tried on each a round, and most rounds. */
const WIDTH = 5;
const TRIES = 90;
const ROUNDS = 45;
/** How often a half turns over instead of swapping half sides. */
const OVER = 0.9;

export function halvingScramble(model: Model, rng: () => number): { readonly turns: readonly Turn[]; readonly mixed: number } {
  const w = worldOf(model);
  const state = State.solved(model);
  const turns: Turn[] = [];
  const play = (t: Turn) => {
    if (!state.apply(t)) throw new Error(`${model.spec.id}: ${model.spec.grips[t.grip].name} is blocked in a scramble`);
    turns.push(t);
  };
  quarters(state, rng).forEach(play);
  for (const s of split(w, placesOf(state), rng)) for (const t of 'side' in s ? [state.step(w.sides[s.side], s.by > 2 ? s.by - 5 : s.by)] : turnsOf(state, w.axes[s.axis].grip, s.way)) play(t);
  const mixed = turns.length;
  const rules = stopRules<Turn, State>(w.solid, model.pieces.flatMap((p, i) => (p.isFlat ? [i] : [])), (s) => s.free());
  const walk = jumbleWalk<State, StopTurn<Turn>, number>(state, rules, rng, {
    moves: model.spec.scramble, minMoves: Math.round(model.spec.scramble * 0.6), minFree: 2, choices: 8, walks: 4, heat: 0.015,
    // No pieces that belong together may meet again.
    penalty: (s) => 2 * wholeShare(s) + 0.1 * innerShare(s),
  }, turns[turns.length - 1].grip);
  walk.moves.forEach((m) => play(m.turn));
  return { turns, mixed };
}

/** Quarter turns of random halves that mix the 2x2x2 and end in the solid's shape: that of a few tries that leaves the fewest of its parts together. */
function quarters(from: State, rng: () => number): Turn[] {
  const { axes } = worldOf(from.model);
  let best: Turn[] = [];
  let least = Infinity;
  for (let tries = 0; tries < 400 && (tries < 60 || !best.length); tries++) {
    const st = from.clone();
    const own: Turn[] = [];
    let last = -1;
    while (own.length < 14) {
      const k = Math.floor(rng() * 3);
      if (k === last) continue;
      last = k;
      const t = st.step(axes[k].grip, [1, -1, 2][Math.floor(rng() * 3)]);
      st.apply(t, false);
      own.push(t);
      if (own.length < 8 || !isEven(st)) continue;
      const left = innerShare(st) + 0.02 * own.length;
      if (left < least) [least, best] = [left, [...own]];
    }
  }
  return best;
}
/** Whether the parts of the 2x2x2 lie as in the solid: the eight are of two kinds that take turns. */
function isEven(st: State): boolean {
  const { group } = st.model.spec;
  return st.model.pieces.every((p, i) => p.isFlat || group.some((g) => g.every((x, k) => Math.abs(x - st.matrix(i)[k]) < 1e-6)));
}

type Step = { readonly side: number; readonly by: number } | { readonly axis: number; readonly way: Way };
/** The beam search: from places in the solid's shape with all lines matched to no whole pair, all lines matched again. */
function split(w: World, from: Uint16Array, rng: () => number): Step[] {
  interface Node {
    readonly at: Uint16Array;
    /** Per place of a side: by how many fifths the ring there is off its line. */
    readonly off: Int8Array;
    readonly turns: number;
    readonly steps: readonly Step[];
    readonly axis: number;
    readonly whole: number;
    readonly value: number;
  }
  const n = from.length;
  let level: Node[] = [{ at: from, off: new Int8Array(w.sides.length), turns: 0, steps: [], axis: -1, whole: wholeAt(w, from), value: 0 }];
  const at = new Uint16Array(n);
  for (let round = 0; round < ROUNDS && level[0].whole; round++) {
    const next: Node[] = [];
    const cost = COST_END + (COST - COST_END) * Math.min(1, level[0].whole / 60);
    for (const node of level) {
      for (let t = 0; t < TRIES; t++) {
        const axis = Math.floor(rng() * 3);
        at.set(node.at);
        const off = node.off.slice();
        const steps: Step[] = [];
        const turn = (side: number, by: number): boolean => {
          const before = steps[steps.length - 1];
          if (before && 'side' in before && before.side === side) return false;
          const p = w.turned[side][by - 1];
          for (let i = 0; i < n; i++) at[i] = p[at[i]];
          off[side] = (off[side] + by) % 5;
          steps.push({ side, by });
          return true;
        };
        // A few turns anywhere, then the sides on this cut are turned back into line.
        for (let k = Math.floor(rng() * 5); k > 0; k--) turn(Math.floor(rng() * w.sides.length), 1 + Math.floor(rng() * 4));
        const across = w.axes[axis].across.map((s) => [rng(), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
        if (!across.every((s) => !off[s] || turn(s, 5 - off[s]))) continue;
        if (axis === node.axis && !steps.length) continue;
        const half = w.axes[axis].halves[rng() < OVER ? 0 : 1 + Math.floor(rng() * (w.axes[axis].halves.length - 1))];
        for (let i = 0; i < n; i++) at[i] = half.to[at[i]];
        // Rings go to other places with the half, those on the cut are in line.
        const then = off.slice();
        w.ring.forEach((p, s) => (then[w.sideOf.get(half.to[p])!] = off[s]));
        for (const s of w.axes[axis].across) then[s] = 0;
        const whole = wholeAt(w, at);
        const turns = node.turns + steps.length + half.turns;
        next.push({ at: at.slice(), off: then, turns, steps: [...node.steps, ...steps, { axis, way: half.way }], axis, whole, value: whole + cost * turns });
      }
    }
    next.sort((a, b) => a.value - b.value);
    // Never the same puzzle twice.
    level = next.filter((a, i) => !next.slice(Math.max(0, i - 8), i).some((b) => b.value === a.value && b.at.every((x, k) => x === a.at[k]))).slice(0, WIDTH);
  }
  const { steps, off } = level[0];
  const close = [...off].flatMap((k, side) => (k ? [{ side, by: 5 - k }] : [])).map((s) => [rng(), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  return [...steps, ...close];
}
