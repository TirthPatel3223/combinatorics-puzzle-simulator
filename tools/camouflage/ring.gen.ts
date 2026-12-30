/**
 * Loops of the second Camouflage 2x2x3 that give the twelve small pieces new partners. Every shape is visited (17010), so every turn
 * that joins two known ways closes a loop; of those, the ones that split most of the four trios of the ring for their length are kept.
 *   npx vitest run --config tools/camouflage/vitest.config.ts tools/camouflage/ring.gen.ts
 * Writes fit-out/camouflage/ring.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { Model } from '../../src/bandaged/model';
import { formatTurn } from '../../src/bandaged/notation';
import { pushTurn } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State, type Turn, move } from '../../src/bandaged/state';
import { shapeOf } from '../bandaged/shape';

mkdirSync('fit-out/camouflage', { recursive: true });
it('ring', () => {
  const t0 = performance.now();
  const model = new Model(specOf('witeden-camouflage-2x2x3-2'));
  const shape = shapeOf(model);
  const home = State.solved(model);
  const homeKey = shape(home).key;
  // The small pieces are thinner than one layer in height.
  const ring = model.hulls.flatMap((h, i) => (Math.max(...h.map((p) => p[1])) - Math.min(...h.map((p) => p[1])) < 1.01 ? [i] : []));
  /** Which small pieces share a quarter of the ring, and with which colours at their back that is no matter. */
  const trios = (s: State) => {
    const at = new Map<string, number[]>();
    for (const i of ring) {
      const pts = model.hulls[i].map((p) => move(s.motion(i), p));
      const c = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length);
      const key = c.map((x) => (x > 0 ? 1 : 0)).join('');
      at.set(key, [...(at.get(key) ?? []), i]);
    }
    return new Set([...at.values()].map((l) => l.sort((a, b) => a - b).join()));
  };
  const own = trios(home);
  interface Node { readonly at: number[]; readonly from: number; readonly turn: Turn | null; readonly depth: number }
  const nodes: Node[] = [{ at: [...home.at], from: -1, turn: null, depth: 0 }];
  const seen = new Map([[homeKey, 0]]);
  const ends: { a: number; turn: Turn; b: number; n: number }[] = [];
  const load = (at: readonly number[]) => { const s = home.clone(); at.forEach((m, i) => { s.at[i] = m; }); return s; };
  for (let head = 0; head < nodes.length && performance.now() - t0 < 60000; head++) {
    const s0 = load(nodes[head].at);
    for (const grip of s0.free()) {
      if (nodes[head].turn?.grip === grip) continue;
      for (const steps of s0.stops(grip)) {
        const s = s0.clone();
        s.apply({ grip, steps }, false);
        const { key } = shape(s);
        const old = seen.get(key);
        if (old === undefined) { seen.set(key, nodes.length); nodes.push({ at: [...s.at], from: head, turn: { grip, steps }, depth: nodes[head].depth + 1 }); }
        else if (old !== nodes[head].from) ends.push({ a: head, turn: { grip, steps }, b: old, n: nodes[head].depth + 1 + nodes[old].depth });
      }
    }
  }
  const path = (i: number): Turn[] => { const o: Turn[] = []; for (let k = i; nodes[k].turn; k = nodes[k].from) o.unshift(nodes[k].turn!); return o; };
  ends.sort((x, y) => x.n - y.n);
  const found = new Map<string, { text: string; n: number; split: number; moved: number }>();
  let tried = 0;
  for (const e of ends) {
    if (e.n > 16 || performance.now() - t0 > 100000) break;
    tried++;
    const s = load(nodes[e.a].at);
    s.apply(e.turn, false);
    const all = [...path(e.a), e.turn];
    let ok = true;
    for (const t of path(e.b).reverse()) { const back = s.inverse(t); if (!s.apply(back)) { ok = false; break; } all.push(back); }
    if (!ok || shape(s).key !== homeKey) continue;
    const split = 4 - [...trios(s)].filter((t) => own.has(t)).length;
    if (!split) continue;
    const id = s.at.join();
    if (found.has(id)) continue;
    const list: Turn[] = [];
    all.forEach((t) => pushTurn(model, list, t));
    found.set(id, { text: list.map((t) => formatTurn(model, t)).join(' '), n: list.length, split, moved: s.at.filter((m) => m !== 0).length });
  }
  const best = [...found.values()].sort((a, b) => b.split / (b.n + 4) - a.split / (a.n + 4)).slice(0, 80);
  writeFileSync('fit-out/camouflage/ring.json', JSON.stringify({ shapes: nodes.length, ring: ring.length, ends: ends.length, tried, found: found.size, best }, null, 1));
}, 200000);
