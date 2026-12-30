/**
 * Loops for the puzzles whose shapes are too many to search from one end: the states up to a few turns from the solved one are kept,
 * and from states further off (through a hidden cut, or after some free turns) a second search looks for a way back into them.
 *   ONLY=ids SECONDS=80 npx vitest run --config tools/camouflage/vitest.config.ts tools/camouflage/meet.gen.ts
 * Needs search.gen.ts first. Writes fit-out/camouflage/meet/<id>.json.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/bandaged/model';
import { formatTurn, parseTurns } from '../../src/bandaged/notation';
import { mulberry32, pushTurn } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import type { BandagedId } from '../../src/bandaged/ids';
import { State, type Turn } from '../../src/bandaged/state';
import { shapeOf } from '../bandaged/shape';

const LIMIT = Number(env.SECONDS ?? 80) * 1000;
mkdirSync('fit-out/camouflage/meet', { recursive: true });
interface Node { readonly at: readonly number[]; readonly from: number; readonly turn: Turn | null }
it.each((env.ONLY ?? 'xu-mirror-camouflage-2x3x4,xu-stealth-4x4x4,lee-camouflage-mirror-4x4x4').split(',').map((x) => [x as BandagedId] as const))('%s', (id) => {
  const model = new Model(specOf(id));
  const { grips } = model.spec;
  const shape = shapeOf(model);
  const home = State.solved(model);
  const homeKey = shape(home).key;
  const rng = mulberry32(Number(env.SEED ?? 11));
  const t0 = performance.now();
  const at = (l: readonly number[]) => { const s = home.clone(); l.forEach((m, i) => { s.at[i] = m; }); return s; };
  const shut = new Set(grips.flatMap((_, i) => (home.free().has(i) ? [] : [i])));
  const visible = model.pieces.flatMap((p, i) => (p.hidden ? [] : [i]));
  const walk = (start: State, cap: number, until: number, hit?: (key: string, i: number, nodes: Node[]) => void) => {
    const nodes: Node[] = [{ at: [...start.at], from: -1, turn: null }];
    const seen = new Map([[shape(start).key, 0]]);
    for (let head = 0; head < nodes.length && nodes.length < cap && performance.now() < until; head++) {
      const s0 = at(nodes[head].at);
      for (const grip of s0.free()) {
        if (nodes[head].turn?.grip === grip) continue;
        for (const steps of s0.stops(grip)) {
          const s = s0.clone();
          s.apply({ grip, steps }, false);
          const { key } = shape(s);
          if (seen.has(key)) continue;
          seen.set(key, nodes.length);
          nodes.push({ at: [...s.at], from: head, turn: { grip, steps } });
          hit?.(key, nodes.length - 1, nodes);
        }
      }
    }
    return { nodes, seen };
  };
  const path = (nodes: Node[], i: number): Turn[] => { const o: Turn[] = []; for (let k = i; nodes[k].turn; k = nodes[k].from) o.unshift(nodes[k].turn!); return o; };
  const H = walk(home, 45000, t0 + LIMIT * 0.4);
  const found = new Map<string, { readonly text: string; readonly n: number; readonly uses: string[]; readonly moved: number }>();
  const tryFrom = (start: readonly Turn[], cap: number) => {
    const s = State.solved(model);
    for (const t of start) if (!s.apply(t)) return;
    let own = 0;
    walk(s, cap, Math.min(performance.now() + 5000, t0 + LIMIT), (key, i, nodes) => {
      const h = H.seen.get(key);
      if (h === undefined || own > 200) return;
      const all = [...start, ...path(nodes, i)];
      const end = at(nodes[i].at);
      for (const t of path(H.nodes, h).reverse()) { const back = end.inverse(t); if (!end.apply(back)) return; all.push(back); }
      if (shape(end).key !== homeKey || visible.every((k) => end.at[k] === end.at[visible[0]])) return;
      own++;
      const list: Turn[] = [];
      all.forEach((t) => pushTurn(model, list, t));
      const perm = visible.map((k) => end.at[k]).join();
      if ((found.get(perm)?.n ?? 99) <= list.length || list.length > 18) return;
      found.set(perm, { text: list.map((t) => formatTurn(model, t)).join(' '), n: list.length, uses: [...new Set(list.map((t) => t.grip).filter((g) => shut.has(g)))].map((g) => grips[g].name), moved: visible.filter((k) => end.at[k] !== 0).length });
    });
  };
  const { openers } = JSON.parse(readFileSync(`fit-out/camouflage/search/${id}.json`, 'utf8')) as { openers: Record<string, string[]> };
  const jobs = Object.entries(openers).filter(([g]) => !/[ci]$/.test(g)).flatMap(([g, ways]) => ways.slice(0, 3).map((w) => parseTurns(model, `${w} ${g}2`)));
  let tries = 0;
  for (let k = 0; performance.now() < t0 + LIMIT; k++) {
    if (k % 2 === 0 && jobs.length) tryFrom(jobs.splice(Math.floor(rng() * jobs.length), 1)[0], 5000);
    else {
      // Some free turns, single layers first.
      const s = State.solved(model);
      const list: Turn[] = [];
      for (let i = 0; i < 3 + Math.floor(rng() * 3); i++) {
        const free = [...s.free()].filter((g) => g !== list.at(-1)?.grip);
        const one = free.filter((g) => (grips[g].rank ?? 0) > 0);
        const pool = one.length && rng() < 0.6 ? one : free;
        const grip = pool[Math.floor(rng() * pool.length)];
        const st = s.stops(grip);
        const t = { grip, steps: st[Math.floor(rng() * st.length)] };
        s.apply(t);
        list.push(t);
      }
      tryFrom(list, 2500);
    }
    tries++;
  }
  const out = [...found.values()].sort((a, b) => a.n - b.n);
  writeFileSync(`fit-out/camouflage/meet/${id}.json`, JSON.stringify({ id, kept: H.nodes.length, tries, found: out.length, loops: out.slice(0, 600) }, null, 1));
}, 600000);
