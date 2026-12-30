/**
 * How the hidden cuts open. For every part that is stuck in the solved puzzle: the shortest ways to a state where it turns, leaving out
 * states that are only the solved shape held another way; and loops that turn it and lead back to the solved shape (scramble algorithms).
 *   ONLY=ids npx vitest run --config tools/camouflage/vitest.config.ts tools/camouflage/search.gen.ts
 * Writes fit-out/camouflage/search/<id>.json. About a minute a puzzle (SECONDS).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { HIDDEN } from '../../src/bandaged/hiddenIds';
import { Model } from '../../src/bandaged/model';
import { formatTurn } from '../../src/bandaged/notation';
import { mulberry32, pushTurn } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State, type Turn } from '../../src/bandaged/state';
import { shapeOf } from '../bandaged/shape';

const LIMIT = Number(env.SECONDS ?? 50) * 1000;
mkdirSync('fit-out/camouflage/search', { recursive: true });
interface Node { readonly s: State; readonly from: number; readonly turn: Turn | null; readonly depth: number }

it.each(HIDDEN.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', (id) => {
  const model = new Model(specOf(id));
  const { grips } = model.spec;
  const shape = shapeOf(model);
  const home = State.solved(model);
  const t0 = performance.now();
  const rng = mulberry32(3);
  // The solved shape in all 24 ways to hold it.
  const quarter = (g: number) => home.turnMotion({ grip: g, steps: grips[g].click ?? 1 });
  const held = new Set([0]);
  for (const m of held) for (const [g] of grips.entries()) held.add(model.motions.mul(quarter(g), m));
  const turnedHome = new Set([...held].map((m) => { const s = home.clone(); s.at.fill(m); return shape(s).key; }));
  const homeKey = shape(home).key;
  const shut = grips.flatMap((_, i) => (home.free().has(i) ? [] : [i]));
  const text = (l: readonly Turn[]) => { const o: Turn[] = []; l.forEach((t) => pushTurn(model, o, t)); return o.map((t) => formatTurn(model, t)).join(' '); };
  const openers = new Map<number, Map<string, number>>(shut.map((g) => [g, new Map()]));
  const loops = new Map<string, { readonly n: number; readonly uses: string[]; readonly moved: number[]; readonly perm: string }>();
  const visible = model.pieces.flatMap((p, i) => (p.hidden ? [] : [i]));

  const explore = (allowed: ReadonlySet<number> | null, cap: number, until: number): boolean => {
    const nodes: Node[] = [{ s: home, from: -1, turn: null, depth: 0 }];
    const seen = new Map([[homeKey, 0]]);
    const path = (i: number): Turn[] => { const o: Turn[] = []; for (let k = i; nodes[k].turn; k = nodes[k].from) o.unshift(nodes[k].turn!); return o; };
    const ends: { a: number; turn: Turn; b: number }[] = [];
    let head = 0;
    for (; head < nodes.length && nodes.length < cap && performance.now() < until; head++) {
      const n = nodes[head];
      const plain = turnedHome.has(shape(n.s).key);
      for (const grip of n.s.free()) {
        const mine = openers.get(grip);
        if (mine && !plain && mine.size < 60) { const w = text(path(head)); if (!mine.has(w)) mine.set(w, n.depth); }
        if (n.turn?.grip === grip || (allowed && !allowed.has(grip))) continue;
        for (const steps of n.s.stops(grip)) {
          const s = n.s.clone();
          s.apply({ grip, steps }, false);
          const { key } = shape(s);
          const old = seen.get(key);
          if (old === undefined) { seen.set(key, nodes.length); nodes.push({ s, from: head, turn: { grip, steps }, depth: n.depth + 1 }); }
          else if (openers.has(grip) && !plain && ends.length < 4000) ends.push({ a: head, turn: { grip, steps }, b: old });
        }
      }
    }
    for (const e of ends.sort((x, y) => nodes[x.a].depth + nodes[x.b].depth - nodes[y.a].depth - nodes[y.b].depth).slice(0, 400)) {
      const s = nodes[e.a].s.clone();
      const all = [...path(e.a), e.turn];
      s.apply(e.turn, false);
      let ok = true;
      for (const t of path(e.b).reverse()) { const back = s.inverse(t); if (!s.apply(back)) { ok = false; break; } all.push(back); }
      if (!ok || shape(s).key !== homeKey || visible.every((i) => s.at[i] === s.at[visible[0]])) continue;
      const list: Turn[] = [];
      all.forEach((t) => pushTurn(model, list, t));
      const uses = [...new Set(list.map((t) => t.grip).filter((g) => openers.has(g)))].map((g) => grips[g].name);
      const perm = visible.map((i) => s.at[i]).join();
      if (!uses.length) continue;
      loops.set(text(list), { n: list.length, uses, moved: visible.filter((i) => s.at[i] !== 0), perm });
    }
    return head >= nodes.length;
  };
  const whole = explore(null, 30000, t0 + LIMIT * 0.35);
  // Each stuck part with the layers across it, then with a few others.
  const across = (g: number, a: number) => grips.flatMap((h, i) => (h.axis[a] && !grips[g].axis[a] ? [i] : []));
  for (const g of shut) for (const a of [0, 1, 2]) if (!whole && !grips[g].axis[a]) explore(new Set([...across(g, a), g]), 3000, Math.min(t0 + LIMIT * 0.7, performance.now() + 2000));
  while (!whole && performance.now() < t0 + LIMIT) {
    const set = new Set([shut[Math.floor(rng() * shut.length)]]);
    const size = 3 + Math.floor(rng() * 4);
    while (set.size < size) set.add(Math.floor(rng() * grips.length));
    explore(set, 4000, Math.min(t0 + LIMIT, performance.now() + 1500));
  }
  const list = [...loops].sort((a, b) => a[1].n - b[1].n);
  writeFileSync(`fit-out/camouflage/search/${id}.json`, JSON.stringify({
    id, whole, openers: Object.fromEntries([...openers].map(([g, m]) => [grips[g].name, [...m].sort((a, b) => a[1] - b[1]).slice(0, 12).map(([w]) => w)])),
    loops: shut.map((g) => ({ part: grips[g].name, found: list.filter(([, l]) => l.uses.includes(grips[g].name)).length, best: list.filter(([, l]) => l.uses.includes(grips[g].name)).slice(0, 12).map(([w, l]) => ({ text: w, n: l.n, moved: l.moved.length })) })),
  }, null, 1));
}, 600000);
