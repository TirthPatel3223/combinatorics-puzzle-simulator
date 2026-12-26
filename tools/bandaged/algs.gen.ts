/**
 * Searches the engine for scramble algorithms. Two states have the same shape when bars, blocks, arrows and buttons lie alike in
 * both, whatever their colours. Two different ways to the same shape make a loop: first one, then the other backwards. Such a loop
 * keeps the shape of the solved puzzle, so it can be played at any time from there, and it moves the pieces on. The shapes are
 * searched breadth first, with all parts and then with a few at a time, which leads deeper. Of the loops a short set is kept
 * that together carry the pieces to as many places as all of them do.
 *   ONLY=id,id SECONDS=20 npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/algs.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { formatTurn } from '../../src/bandaged/notation';
import { mulberry32, pushTurn } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State, type Turn } from '../../src/bandaged/state';
import { shapeOf } from './shape';

const only = env.ONLY?.split(',');
const LIMIT = Number(env.SECONDS ?? 20) * 1000;
const MAX = Number(env.MAX ?? 22);
mkdirSync('fit-out/bandaged/algs', { recursive: true });

interface Node { readonly state: State; readonly from: number; readonly turn: Turn | null; readonly depth: number }
interface Loop { readonly turns: Turn[]; readonly moves: readonly (readonly [number, number])[]; readonly spins: readonly number[] }

it.each(BANDAGED.filter((p) => !only || only.includes(p.id)).map((p) => [p.id] as const))('%s', (id) => {
  const model = new Model(specOf(id));
  const shape = shapeOf(model);
  const rng = mulberry32(Number(env.SEED ?? 7));
  const t0 = performance.now();
  const home = State.solved(model);
  const first = shape(home);
  const visible = model.pieces.flatMap((p, i) => (p.hidden ? [] : [i]));
  const placeOf = new Map<string, number>(visible.map((i) => [first.list[i], i]));
  const pool = new Map<string, Loop>();
  let [whole, shapes, depth, tried] = [false, 0, 0, 0];

  const explore = (allowed: ReadonlySet<number> | null, cap: number, until: number, quota: number) => {
    const nodes: Node[] = [{ state: home, from: -1, turn: null, depth: 0 }];
    const seen = new Map<string, number>([[first.key, 0]]);
    const ends: { a: number; turn: Turn; b: number; n: number }[] = [];
    let head = 0;
    for (; head < nodes.length && nodes.length < cap && performance.now() < until; head++) {
      const n = nodes[head];
      for (const grip of n.state.free()) {
        if (n.turn?.grip === grip || (allowed && !allowed.has(grip))) continue;
        for (const steps of n.state.stops(grip)) {
          const s = n.state.clone();
          s.apply({ grip, steps }, false);
          const k = shape(s).key;
          const old = seen.get(k);
          if (old === undefined) {
            seen.set(k, nodes.length);
            nodes.push({ state: s, from: head, turn: { grip, steps }, depth: n.depth + 1 });
          } else {
            const len = n.depth + 1 + nodes[old].depth;
            if (len <= MAX && !(old === nodes[head].from)) ends.push({ a: head, turn: { grip, steps }, b: old, n: len });
          }
        }
      }
    }
    if (!allowed) [whole, shapes, depth] = [head >= nodes.length, nodes.length, nodes[nodes.length - 1].depth];
    const path = (i: number): Turn[] => {
      const out: Turn[] = [];
      for (let k = i; nodes[k].turn; k = nodes[k].from) out.unshift(nodes[k].turn!);
      return out;
    };
    // The short ones first, but some of every length.
    ends.sort((x, y) => x.n - y.n || rng() - 0.5);
    const step = Math.max(1, ends.length / quota);
    for (let e = 0; e < ends.length && performance.now() < until + 1500; e = e < quota / 3 ? e + 1 : e + step) {
      const l = ends[Math.floor(e)];
      tried++;
      const turns: Turn[] = [];
      for (const t of path(l.a)) pushTurn(model, turns, t);
      pushTurn(model, turns, l.turn);
      const s = nodes[l.a].state.clone();
      s.apply(l.turn, false);
      let ok = true;
      for (const t of path(l.b).reverse()) {
        const back = s.inverse(t);
        if (!s.apply(back)) { ok = false; break; }
        pushTurn(model, turns, back);
      }
      if (!ok || !turns.length || visible.every((i) => s.at[i] === s.at[visible[0]])) continue;
      const now = shape(s);
      if (now.key !== first.key) continue;
      const text = visible.map((i) => s.at[i]).join();
      if ((pool.get(text)?.turns.length ?? 99) <= turns.length) continue;
      const moves: [number, number][] = [];
      const spins: number[] = [];
      for (const i of visible) {
        const there = placeOf.get(now.list[i]);
        if (there === undefined) continue;
        if (there !== i) moves.push([i, there]);
        else if (s.at[i]) spins.push(i);
      }
      const again = s.clone();
      if (turns.every((t) => again.apply(t))) pool.set(text, { turns, moves, spins });
    }
  };
  explore(null, 40000, t0 + LIMIT * 0.35, 1500);
  const grips = model.spec.grips.map((_, i) => i);
  while (!whole && performance.now() < t0 + LIMIT * 0.8) {
    const size = 2 + Math.floor(rng() * 4);
    // At least one part that is free at the start.
    const free = [...home.free()];
    const set = new Set([free[Math.floor(rng() * free.length)]]);
    while (set.size < size) set.add(grips[Math.floor(rng() * grips.length)]);
    explore(set, 5000, Math.min(performance.now() + 1200, t0 + LIMIT * 0.85), 150);
  }

  // Greedy: whatever joins the most places for its length, until nothing joins any.
  const parent = new Map<number, number>(visible.map((i) => [i, i]));
  const find = (a: number): number => (parent.get(a) === a ? a : find(parent.get(a)!));
  const orbits = (all: Iterable<Loop>) => {
    const own = new Map<number, number>(visible.map((i) => [i, i]));
    const f = (a: number): number => (own.get(a) === a ? a : f(own.get(a)!));
    const still = new Set(visible);
    for (const l of all) {
      for (const [a, b] of l.moves) { own.set(f(a), f(b)); still.delete(a); }
      l.spins.forEach((i) => still.delete(i));
    }
    return { orbits: new Set(visible.map(f)).size, still: still.size };
  };
  const reach = orbits(pool.values());
  const chosen: Loop[] = [];
  const touched = new Map<number, number>();
  const loops = [...pool.values()];
  while (chosen.length < 12) {
    let best: Loop | null = null;
    let most = 0;
    for (const l of loops) {
      if (chosen.includes(l)) continue;
      let gain = 0;
      const own = new Map<number, number>();
      const f = (a: number): number => { const p = own.get(a); return p === undefined || p === a ? a : f(p); };
      for (const [a, b] of l.moves) {
        const [x, y] = [f(find(a)), f(find(b))];
        if (x !== y) { own.set(x, y); gain += 1; }
        gain += 0.35 / (1 + (touched.get(a) ?? 0)) ** 2;
      }
      for (const i of l.spins) gain += 0.25 / (1 + (touched.get(i) ?? 0)) ** 2;
      const worth = gain / (l.turns.length + 6);
      if (worth > most) [best, most] = [l, worth];
    }
    if (!best || most < 0.02) break;
    chosen.push(best);
    for (const [a, b] of best.moves) { parent.set(find(a), find(b)); touched.set(a, (touched.get(a) ?? 0) + 1); }
    for (const i of best.spins) touched.set(i, (touched.get(i) ?? 0) + 1);
  }
  const got = orbits(chosen);
  writeFileSync(`fit-out/bandaged/algs/${id}.json`, JSON.stringify({
    id, shapes, whole, depth, tried, pool: pool.size, pieces: visible.length, reach, got,
    algs: chosen.map((c) => ({ text: c.turns.map((t) => formatTurn(model, t)).join(' '), n: c.turns.length, moved: c.moves.length + c.spins.length })), ms: Math.round(performance.now() - t0),
  }, null, 1));
});
