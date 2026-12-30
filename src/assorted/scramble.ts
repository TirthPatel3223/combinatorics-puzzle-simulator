/**
 * Scrambles: real turns only, each listed and played.
 *
 * Most puzzles get random turns of the layers that are free at that moment. Where some kind of turn is seldom free (the
 * bandaged ones) a short search first finds the turns that free it. On the jumbling ones plain turns do not reach every place, so
 * algorithms do that first (algorithms.ts), anywhere on the puzzle; then the walk shared by all jumbling puzzles
 * (puzzle/jumble.ts) leaves it out of shape. The GhostZ starts with the one turn that lets the others go. Where wheels lie across
 * the halves, every half turn waits until the wheels have been turned so that their cuts line up with it. A Megaminx round a 2x2x2
 * has a search of its own (halving.ts).
 */

import { ChunkMeter, type StopTurn, intactness, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, type Vec3, dot, length, mat3Vec, sub } from '../puzzle/vec';
import { linedUp, outOfShape, planLayout } from '../discretepyraminx/bars';
import type { Bars } from './bars';
import { halvingScramble } from './halving';
import type { Model } from './model';
import { type Move, formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { cycleOf } from './spec';
import { State, type Turn, type TurnDir, invertTurn } from './state';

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
const placeKey = (v: Vec3): string => v.map((x) => Math.round(x * 1e4 + 0.137) || 0).join(',');
const centerNow = (state: State, i: number): Vec3 => mat3Vec(state.matrix(i), state.model.pieces[i].center);

/** An algorithm somewhere on the puzzle, and the places it moves pieces from. */
interface Placed {
  readonly moves: readonly Move[];
  readonly from: readonly number[];
  /** The places of the split pieces whose halves it parts. */
  readonly parted: ReadonlyArray<readonly [number, number]>;
}

/** Pairs of pieces that only an extra cut parts: they lie in the same layers. */
export function halvesOf(model: Model): [number, number][] {
  const solved = State.solved(model);
  const own = model.pieces.map((p, k) => [...p.sides.filter((_, i) => !model.spec.cuts[i].within), '|', ...solved.sides(k)].join());
  return own.flatMap((a, i) => own.flatMap((b, j): [number, number][] => (i < j && a === b ? [[i, j]] : [])));
}

const placedMemo = new WeakMap<Model, Placed[]>();
/** Every algorithm at each of the solid's places, forwards and backwards. */
export function algorithmsOf(model: Model): Placed[] {
  let known = placedMemo.get(model);
  if (known) return known;
  known = [];
  const { spec } = model;
  const at = new Map(model.pieces.map((p, i) => [placeKey(p.center), i]));
  const halves = halvesOf(model);
  for (const text of spec.algorithms ?? []) {
    const forth = parseSequence(model, text);
    const st = State.solved(model);
    const back: Move[] = [];
    for (const m of forth) {
      const turn = resolveMove(st, m);
      if (!turn) throw new Error(`${spec.id}: "${text}" is blocked`);
      st.apply(turn, false);
      back.unshift(nameTurn(st, invertTurn(model, turn), m.dir > 0 ? -1 : 1));
    }
    if (!st.inShape()) throw new Error(`${spec.id}: "${text}" does not end in shape`);
    for (const seq of [forth, back]) {
      const end = State.solved(model);
      for (const m of seq) end.apply(resolveMove(end, m)!, false);
      const still = stillest(end);
      const moved = model.pieces.flatMap((_, i) => (end.orientation(i) !== still ? [i] : []));
      const pairs = halves.filter(([i, j]) => end.orientation(i) !== end.orientation(j));
      for (const g of spec.group) {
        // Where a layer goes. Slices share an axis with a face, and only one of a slice's two ends has a name.
        const grip = spec.grips.map((x) => {
          const to = (way: number, like: boolean) => spec.grips.findIndex((y) => way * dot(mat3Vec(g, x.axis), y.axis) > 0.9999 && (!like || y.group === x.group));
          const [same, other] = [to(1, true), to(-1, true)];
          return same >= 0 ? { i: same, way: 1 } : other >= 0 && !!x.slice ? { i: other, way: -1 } : { i: to(1, false), way: 1 };
        });
        const place = (i: number) => at.get(placeKey(mat3Vec(g, model.pieces[i].center)))!;
        known.push({ moves: seq.map((m) => ({ ...m, grip: grip[m.grip].i, dir: (m.dir * grip[m.grip].way) as TurnDir })), from: moved.map(place), parted: pairs.map(([i, j]) => [place(i), place(j)] as const) });
      }
    }
  }
  placedMemo.set(model, known);
  return known;
}

/** The way round most pieces are. */
export function stillest(state: State): number {
  const n = new Map<number, number>();
  state.model.pieces.forEach((_, i) => n.set(state.orientation(i), (n.get(state.orientation(i)) ?? 0) + 1));
  return [...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** A scramble; of a jumbling puzzle the best of a few, the one that leaves no side of the solid in shape, and of one with split pieces the one that leaves the fewest whole. */
export function scramble(model: Model, rng: () => number = Math.random): Scramble {
  if (model.spec.slice) return sliceScramble(model, rng);
  if (model.bars) return barScramble(model, model.bars, rng);
  if (model.spec.halving) {
    const { turns, mixed } = halvingScramble(model, rng);
    const st = State.solved(model);
    return { turns: turns.map((t) => { const name = formatMove(model, nameTurn(st, t)); st.apply(t, false); return { ...t, name }; }), mixed };
  }
  if (model.spec.wheels) {
    // Some ways end where nothing but the last turn's inverse is free, a few in the solid's own shape: another one is taken.
    for (let k = 0; k < 40; k++) {
      const s = wheelScramble(model, rng);
      if (s) return s;
    }
    throw new Error(`${model.spec.id}: no scramble found`);
  }
  let best: Scramble | null = null;
  let most = -Infinity;
  const split = !!model.spec.bandaged && halvesOf(model).length > 0;
  for (let k = 0; k < 4; k++) {
    const { state, home, ...s } = once(model, rng);
    if (model.spec.spread) {
      if (-home > most) [best, most] = [s, -home];
      continue;
    }
    if (!model.spec.jumbles && !split) {
      // A puzzle of few states can come back to where it began.
      if (!state.isSolved() && !(model.spec.shifts && state.inShape())) return s;
      best ??= s;
      continue;
    }
    // Neither may the first stage have put the pieces back.
    const worth = split ? -s.joined : Math.min(calmestSide(state), 0.35) - intact(state) - home / 2;
    if (worth > most) [best, most] = [s, worth];
  }
  return best!;
}

/**
 * A scramble in the way of a Square-1: every round turns the layers to a random one of all the positions that let the slice
 * turn, then the slice. A round in which no layer turned would undo the slice before it.
 */
function sliceScramble(model: Model, rng: () => number): Scramble {
  const { grips, slice, scramble: rounds } = model.spec;
  const cut = model.gripNamed(slice!);
  const layers = [...grips.keys()].filter((g) => g !== cut);
  const state = State.solved(model);
  const turns: NamedTurn[] = [];
  const play = (turn: Turn) => {
    turns.push({ ...turn, name: formatMove(model, nameTurn(state, turn)) });
    state.apply(turn, false);
  };
  if (model.spec.draw) {
    const { rounds: plan, end } = model.spec.draw(rng);
    const around = (steps: readonly number[]) => steps.forEach((k, i) => k && play(state.step(layers[i], k)));
    for (const steps of plan) {
      around(steps);
      if (!state.canTurn(cut)) throw new Error(`${model.spec.name}: the slice is held up`);
      play(state.step(cut, 1));
    }
    around(end);
    return { turns, mixed: turns.length };
  }
  for (let round = 0; round < rounds; round++) {
    /** Per layer: the turns after which none of its pieces lies across the slice. */
    const open = layers.map((g) => clearing(state, g, cut));
    for (;;) {
      const plan = open.map((list) => pick(list, rng));
      if (!plan.some((k) => k)) continue;
      const next = state.clone();
      plan.forEach((k, i) => k && next.apply(next.step(layers[i], k), false));
      if (!next.canTurn(cut)) continue;
      plan.forEach((k, i) => k && play(state.step(layers[i], k)));
      break;
    }
    play(state.step(cut, 1));
  }
  return { turns, mixed: turns.length };
}

/**
 * A scramble where bars stand in each other's way (the Frame Pyraminx): random turns would hardly ever free a half of the
 * middle. Every round takes a way past each other that lines up the four bars beside a random axis, turns some bars end for
 * end, so that every half bar gets everywhere, and then a half. In the end the bars leave the outline of the solid.
 */
function barScramble(model: Model, bars: Bars, rng: () => number): Scramble {
  const state = State.solved(model);
  const turns: NamedTurn[] = [];
  const play = (turn: Turn) => {
    turns.push({ ...turn, name: formatMove(model, nameTurn(state, turn)) });
    state.apply(turn, false);
  };
  const follow = (goal: Parameters<typeof planLayout>[1]) => {
    // Its steps count anticlockwise, those of a layer clockwise.
    for (const { face, steps } of planLayout(bars.layout(state), goal, rng, bars.hits) ?? []) play(state.step(bars.gripOf(face), -steps));
  };
  const halves = model.spec.grips.flatMap((g, i) => (g.middle ? [] : [i]));
  const upright = (g: number) => model.spec.grips[g].axis.findIndex((x) => Math.abs(x) > 0.5);
  let last = -1;
  for (let round = 0; round < model.spec.scramble; round++) {
    const half = pick(halves.filter((g) => upright(g) !== last), rng);
    last = upright(half);
    follow(linedUp(last));
    // One step of the plan and a flip of the same bar would be two turns in a row: the flip joins the other bars.
    const before = turns.length ? turns[turns.length - 1].grip : -1;
    for (const [g, grip] of model.spec.grips.entries()) {
      if (!grip.middle || g === before || rng() < 0.6) continue;
      const way = rng() < 0.5 ? 4 : -4;
      const steps = [way, -way].find((k) => bars.clears(state, g, k));
      if (steps) play(state.step(g, steps));
    }
    play(state.step(half, pick([1, -1, 2], rng)));
  }
  follow(outOfShape);
  return { turns, mixed: turns.length };
}

/** The plain turns of a layer, 0 too, after which none of its pieces lies across the edge of the layer `cut`. */
function clearing(state: State, grip: number, cut: number): number[] {
  const own = state.members(grip);
  const n = cycleOf(state.model.spec.grips[grip]);
  return Array.from({ length: n }, (_, k) => (2 * k > n ? k - n : k)).filter((k) => {
    const next = state.clone();
    if (k) next.apply(next.step(grip, k), false);
    return own.every((i) => next.sides(i)[cut]);
  });
}

/**
 * A scramble of halves with wheels across them: every round picks a half, turns the wheels in its way to a random one of the places
 * that clear it and some of the others at random, then turns the half. Wheels a half turn has broken up stay as they are. Null in a
 * dead end, and where the shape has come back.
 */
function wheelScramble(model: Model, rng: () => number): Scramble | null {
  const { grips, wheels, scramble: rounds } = model.spec;
  const all = [...grips.keys()];
  const ring = all.filter((g) => grips[g].group === wheels);
  const halves = all.filter((g) => grips[g].group !== wheels);
  const state = State.solved(model);
  const turns: NamedTurn[] = [];
  const shuffled = <T>(list: readonly T[]): T[] => list.map((x) => [rng(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  let last = -1;
  /** Turns wheels so that the half is free, or says that it cannot be. Where halves lie across all wheels it may be free as it is. */
  const free = (half: number): boolean => {
    const loose = ring.filter((g) => state.canTurn(g));
    const places = loose.map((g) => clearing(state, g, half));
    if (places.some((p) => !p.length)) return false;
    for (let t = 0; t < 20; t++) {
      const plan = shuffled(loose.map((g, i) => ({ g, k: places[i].includes(0) && rng() < 0.55 ? 0 : pick(places[i], rng) })).filter(({ k }) => k));
      // Twice the same half is one turn, unless wheels turned in between.
      if (!plan.length && (t < 10 || alike(half))) continue;
      const next = state.clone();
      for (const { g, k } of plan) next.apply(next.step(g, k), false);
      if (!next.canTurn(half)) continue;
      for (const { g, k } of plan) play(state.step(g, k));
      return true;
    }
    return false;
  };
  const play = (turn: Turn) => {
    turns.push({ ...turn, name: formatMove(model, nameTurn(state, turn)) });
    state.apply(turn, false);
  };
  const alike = (h: number) => last >= 0 && Math.abs(dot(grips[h].axis, grips[last].axis)) > 0.9999;
  for (let round = 0; round < rounds; round++) {
    // Another axis than last time, if one can be freed.
    const order = shuffled(halves);
    const half = [...order.filter((h) => !alike(h)), ...order.filter(alike)].find(free);
    if (half === undefined) return null;
    last = half;
    // A turn after which something else than this axis is free; half the time the one that leaves the most wheels whole.
    const n = cycleOf(grips[half]);
    const steps = shuffled(Array.from({ length: n - 1 }, (_, i) => (2 * (i + 1) > n ? i + 1 - n : i + 1))).map((k) => {
      const next = state.clone();
      next.apply(next.step(half, k), false);
      return { k, whole: ring.filter((g) => next.canTurn(g)).length, on: halves.some((h) => !alike(h) && next.canTurn(h)) };
    });
    const able = steps.filter(({ whole, on }) => whole || on);
    if (!able.length) return null;
    play(state.step(half, (rng() < 0.5 ? able.reduce((a, b) => (b.whole > a.whole ? b : a)) : able[0]).k));
  }
  return model.spec.shifts && state.inShape() ? null : { turns, mixed: turns.length };
}

function once(model: Model, rng: () => number): Scramble & { readonly state: State; readonly home: number; readonly joined: number } {
  const { spec } = model;
  const { grips } = spec;
  const state = State.solved(model);
  const turns: NamedTurn[] = [];
  const play = (turn: Turn, dir?: TurnDir) => {
    turns.push({ ...turn, name: formatMove(model, nameTurn(state, turn, dir)) });
    state.apply(turn, false);
  };
  const algorithms = algorithmsOf(model);
  const phrases = (spec.phrases ?? []).map((text) => parseSequence(model, text));
  const rounds = algorithms.length || phrases.length ? (spec.rounds ?? 0) : 0;
  const halves = halvesOf(model);
  // How often an algorithm has moved each piece: the next one goes where that was least.
  const reached = model.pieces.map(() => 0);
  const algorithm = () => {
    const at = new Map(model.pieces.map((_, i) => [placeKey(centerNow(state, i)), i]));
    const here = (p: number) => at.get(placeKey(model.pieces[p].center))!;
    let best = algorithms[0];
    let least = Infinity;
    for (let t = 0; t < 60; t++) {
      const a = pick(algorithms, rng);
      // First those that part most of the halves still together.
      const whole = a.parted.filter(([p, q]) => state.orientation(here(p)) === state.orientation(here(q))).length;
      const cost = -1e4 * whole + a.from.reduce((sum, p) => sum + 3 ** Math.min(6, reached[here(p)]), 0) / a.from.length + rng() * 0.5;
      if (cost < least) [best, least] = [a, cost];
    }
    for (const p of best.from) reached[here(p)]++;
    for (const m of best.moves) play(resolveMove(state, m)!, m.dir);
  };
  const opening = spec.opening ? parseSequence(model, spec.opening) : [];
  for (const m of opening) play(resolveMove(state, m)!, m.dir);
  // Turns that keep the shape: all of them on most puzzles, on the jumbling ones those of the solid's own axes.
  /** Layers of one kind take turns; where all are alike every layer is its own kind. */
  const groups = new Set(grips.map((g) => g.group)).size;
  const kindNames = grips.map((g) => g.among ?? (groups > 1 ? g.group : g.name));
  const kindOf = (i: number) => kindNames[i];
  const own = grips.flatMap((g, i) => (g.degrees && !opening.some((m) => m.grip === i) && (!(spec.jumbles || spec.carry) || keeps(model, i)) ? [i] : []));
  /** The layers turned since the last turn about another axis: turning one of them again would only add to it. */
  let last: number[] = [];
  let played = 0;
  /** How often each kind of layer has turned. */
  const used = new Map<string, number>();
  /** The sets of pieces that have turned as a layer: of a seldom kind others are looked for. */
  const moved = new Set<string>();
  const joined = (st: State) => halves.filter(([a, b]) => st.orientation(a) === st.orientation(b)).length;
  const alike = (i: number, h: number) => Math.abs(dot(grips[h].axis, grips[i].axis)) > 0.9999;
  /** With the turns just made that would be every layer of an axis, which only turns the whole puzzle. */
  const completes = (i: number) => last.length > 0 && alike(i, last[0]) && last.length + 1 === grips.filter((_, h) => alike(i, h)).length;
  for (let whole = 0; whole < spec.scramble || played < rounds; ) {
    if (rounds && played * spec.scramble <= whole * rounds) {
      if (phrases.length) for (const m of pick(phrases, rng)) play(resolveMove(state, m)!, m.dir);
      else algorithm();
      played++;
      last = [];
    }
    if (whole >= spec.scramble) continue;
    const able = own.filter((i) => !last.includes(i) && !completes(i) && (!(spec.bandaged || spec.jumbles) || state.canTurn(i)));
    if (!able.length) {
      if (!last.length) throw new Error(`${spec.id}: no layer is free`);
      last = [];
      continue;
    }
    let g = pick(able, rng);
    let steps = 0;
    const plan = rng();
    if (spec.bandaged && halves.length && plan > 0.75) {
      // Split pieces come back together as easily as they part: the turn that leaves the fewest whole.
      let least = Infinity;
      for (const i of able) {
        const n = cycleOf(grips[i]);
        for (let k = 1; k < n; k++) {
          const by = 2 * k > n ? k - n : k;
          const to = state.clone();
          to.apply(state.step(i, by), false);
          const left = joined(to) + rng();
          if (left < least) [least, g, steps] = [left, i, by];
        }
      }
    } else if (spec.bandaged && plan < 0.75) {
      // The kind of layer turned least so far; if none of it is free, a short way to free one comes first.
      const kinds = [...new Set(own.map(kindOf))];
      const least = Math.min(...kinds.map((k) => used.get(k) ?? 0));
      const wanted = pick(kinds.filter((k) => (used.get(k) ?? 0) === least), rng);
      const wants = (st: State, i: number) => kindOf(i) === wanted && !moved.has(st.members(i).join());
      const now = able.filter((i) => wants(state, i));
      if (now.length) g = pick(now, rng);
      else {
        const way = wayTo(state, own, last, wants, rng);
        // It counts as tried: a kind that cannot be reached from here does not hold up the others.
        if (!way) used.set(wanted, least + 1);
        else {
          for (const t of way) {
            play(t);
            whole++;
          }
          last = [way[way.length - 1].grip];
          const freed = own.filter((i) => !last.includes(i) && !completes(i) && state.canTurn(i) && wants(state, i));
          if (!freed.length) continue;
          g = pick(freed, rng);
        }
      }
    }
    last = [...last.filter((h) => alike(h, g)), g];
    whole++;
    if (spec.bandaged) moved.add(state.members(g).join());
    used.set(kindOf(g), (used.get(kindOf(g)) ?? 0) + 1);
    const n = cycleOf(grips[g]);
    // Halfway between two places of its axis a layer brings other cuts into line, which part the split pieces.
    let k = halves.length && n === 6 ? 1 + 2 * Math.floor(rng() * 3) : 1 + Math.floor(rng() * (n - 1));
    if (spec.bandaged && !steps && !halves.length) {
      // Where nothing else could turn next, the same layer would have to go again: only the stops that free another one count.
      const good = Array.from({ length: n - 1 }, (_, i) => i + 1).filter((j) => {
        const to = state.clone();
        to.apply(state.step(g, 2 * j > n ? j - n : j), false);
        return own.some((i) => !last.includes(i) && to.canTurn(i));
      });
      if (good.length && !good.includes(k)) k = pick(good, rng);
    }
    play(state.step(g, steps || (2 * k > n ? k - n : k)));
  }
  const mixed = turns.length;
  const home = homeShare(state);
  if (spec.walk) {
    const rules = stopRules<Turn, State>(spec.group, model.pieces.map((_, i) => i), (s) => s.free());
    const walk = jumbleWalk<State, StopTurn<Turn>, number>(state, rules, rng, { moves: spec.walk, minMoves: Math.round(spec.walk * 0.6), minFree: 2, walks: 3, heat: 0.02 });
    walk.moves.forEach((m) => play(m.turn, m.dir));
  }
  return { turns, mixed, state, home, joined: joined(state) };
}

/** The turns of a short random way to a state in which a layer it wants can turn, or null if none is near. It does not start with one of `last`. */
function wayTo(from: State, own: readonly number[], last: readonly number[], wanted: (state: State, grip: number) => boolean, rng: () => number): Turn[] | null {
  const { spec, pieces } = from.model;
  const key = (s: State) => pieces.map((_, i) => s.orientation(i)).join();
  /** Every plain turn of every layer, worked out once. */
  const plain = new Map(own.map((i) => [i, Array.from({ length: cycleOf(spec.grips[i]) - 1 }, (_, k) => from.step(i, 2 * (k + 1) > cycleOf(spec.grips[i]) ? k + 1 - cycleOf(spec.grips[i]) : k + 1))]));
  const seen = new Set([key(from)]);
  let level: { s: State; way: Turn[] }[] = [{ s: from, way: [] }];
  for (let depth = 0; depth < 6; depth++) {
    const next: typeof level = [];
    const from0 = Math.floor(rng() * own.length);
    const order = own.map((_, i) => own[(i + from0) % own.length]);
    for (const { s, way } of level) {
      for (const i of order) {
        if (way.length ? way[way.length - 1].grip === i : last.includes(i)) continue;
        if (!s.canTurn(i)) continue;
        for (const t of plain.get(i)!) {
          const to = s.clone();
          to.apply(t, false);
          const name = key(to);
          if (seen.has(name)) continue;
          seen.add(name);
          if (own.some((h) => h !== i && wanted(to, h) && to.canTurn(h))) return [...way, t];
          next.push({ s: to, way: [...way, t] });
        }
      }
    }
    // Not every way is followed: a random few of each length.
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    level = next.slice(0, 60);
  }
  return null;
}

/** Whether one plain turn of a layer leaves the solved puzzle in shape. */
function keeps(model: Model, grip: number): boolean {
  const st = State.solved(model);
  // Seen from where the cuts line up: askew ones would hold back the slices that stand on end.
  for (const m of model.spec.opening ? parseSequence(model, model.spec.opening) : []) st.apply(resolveMove(st, m)!, false);
  st.apply(st.step(grip, 1));
  return (!model.spec.jumbles || st.inShape()) && !model.carrier?.stands(st);
}

// ---------------------------------------------------------------- how mixed a puzzle is

/** The kind of every piece: pieces some rotation of the solid lays on each other are alike. */
export function kindsOf(model: Model): number[] {
  const kinds: number[] = [];
  model.pieces.forEach((p, i) => {
    const like = model.pieces.findIndex((q, j) => j < i && model.spec.group.some((g) => length(sub(mat3Vec(g, q.center), p.center)) < 1e-4));
    kinds.push(like >= 0 ? kinds[like] : Math.max(-1, ...kinds) + 1);
  });
  return kinds;
}

/** Per kind of pieces that touch when solved, the share still together. */
export function pairShares(state: State): { readonly name: string; readonly count: number; readonly share: number }[] {
  return pairsOf(state.model).map(({ name, list }) => ({ name, count: list.length, share: list.filter(([a, b]) => state.orientation(a) === state.orientation(b)).length / list.length }));
}

const pairMemo = new WeakMap<Model, { name: string; list: [number, number][] }[]>();
function pairsOf(model: Model) {
  let known = pairMemo.get(model);
  if (known) return known;
  const kinds = kindsOf(model);
  const near = new Map<string, { d: number; list: [number, number][] }>();
  model.pieces.forEach((p, i) => {
    for (let j = i + 1; j < model.pieces.length; j++) {
      const q = model.pieces[j];
      if (p.star || q.star || p.hidden || q.hidden) continue;
      const d = length(sub(p.center, q.center));
      const name = [kinds[i], kinds[j]].sort((a, b) => a - b).join('-');
      const old = near.get(name);
      if (!old || d < old.d - 1e-3) near.set(name, { d, list: [[i, j]] });
      else if (d < old.d + 1e-3) old.list.push([i, j]);
    }
  });
  // With few large pieces none may be that near.
  const all = [...near];
  const close = all.filter(([, { d }]) => d < 0.6 * model.radius);
  known = (close.length ? close : all).map(([name, { list }]) => ({ name, list }));
  pairMemo.set(model, known);
  return known;
}

/** Share of the pieces in the place they have when solved. */
export function homeShare(state: State): number {
  const mine = state.model.pieces.flatMap((p, i) => (p.star || p.hidden ? [] : [length(sub(centerNow(state, i), p.center)) < 1e-3]));
  return mine.filter(Boolean).length / mine.length;
}

/** Sum of squared shares of the parts that still turn as one: 1 = the solved shape. */
export function intact(state: State): number {
  const meter = new ChunkMeter(state.model.spec.group);
  return intactness(state.model.pieces.flatMap((p, i) => (p.hidden ? [] : [meter.label(state.matrix(i))])));
}

/** The least jumbled side of the solid: share of its outside on pieces out of shape. On a ball a side is what lies nearest to an axis. */
export function calmestSide(state: State): number {
  const { model } = state;
  const { body, group, grips } = model.spec;
  const flat = body.flatMap(({ s }) => (s.kind === 'plane' ? [s] : []));
  const sides = flat.length ? flat : grips.map((g) => ({ n: g.axis, d: 0 }));
  const out = sides.map(() => 0);
  const all = sides.map(() => 0);
  model.pieces.forEach((p, i) => {
    const m = state.matrix(i);
    const isOut = !group.some((g) => g.every((x, k) => Math.abs(x - m[k]) < 1e-6));
    for (const spot of p.spots) {
      const q = mat3Vec(m, spot.p);
      const side = sides.reduce((best, f, k) => (dot(f.n, q) - f.d > dot(sides[best].n, q) - sides[best].d ? k : best), 0);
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
