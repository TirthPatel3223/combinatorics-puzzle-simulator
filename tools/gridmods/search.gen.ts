/**
 * npx vite-node tools/gridmods/search.gen.ts id[,id…] [longest A] [longest B]  Finds algorithms for the puzzles that block themselves: commutators
 * [A, B] whose every turn is legal from the solved shape and that end with the same layers open, with other pieces moved. Prints the few
 * that between them part every pair of neighbours that can be parted, those that move the fewest pieces first.
 */
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn } from '../../src/gridmods/notation';
import { specOf } from '../../src/gridmods/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../src/gridmods/state';

const [ids, la = '2', lb = '1', cap = '400000'] = process.argv.slice(2);
for (const id of ids.split(',') as GridModId[]) {
  const spec = specOf(id);
  const model = new Model(spec);
  const start = State.solved(model);
  for (const n of spec.lead) { const g = model.gripNamed(n.replace("'", '')); start.apply({ grip: g, steps: n.endsWith("'") ? -1 : 1 }); }
  const home = start.layout();
  const base = start.key().split(',').map(Number);
  const turns: Turn[] = spec.grips.flatMap((g, grip) => (g.odd ? [] : Array.from({ length: stepsOf(g) - 1 }, (_, i) => ({ grip, steps: 2 * (i + 1) > stepsOf(g) ? i + 1 - stepsOf(g) : i + 1 }))));
  const words = (max: number) => {
    let level: { seq: Turn[]; s: State }[] = [{ seq: [], s: start }];
    const out: Turn[][] = [];
    for (let l = 1; l <= max; l++) {
      const next: typeof level = [];
      const seen = new Set<string>();
      for (const w of level) for (const t of turns) {
        const last = w.seq[w.seq.length - 1];
        if (last && spec.grips[last.grip].k === spec.grips[t.grip].k && last.grip >= t.grip) continue;
        const s = w.s.clone();
        if (!s.apply(t)) continue;
        const key = s.key();
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ seq: [...w.seq, t], s });
      }
      out.push(...next.map((w) => w.seq));
      level = next;
    }
    return out;
  };
  const far = (a: number, b: number) => Math.hypot(...[0, 1, 2].map((k) => model.pieces[a].center[k] - model.pieces[b].center[k]));
  const pairs = model.pieces.flatMap((_, i) => [...model.pieces.keys()].filter((j) => j !== i).sort((a, b) => far(i, a) - far(i, b)).slice(0, 3).map((j) => [i, j] as const));
  const single = turns.filter((t) => { const s = start.clone(); return s.apply(t) && s.layout() === home; });
  const A = words(Number(la)), B = words(Number(lb));
  const show = (q: readonly Turn[]) => q.map((t) => formatTurn(model, t)).join(' ');
  console.log(`\n${id}: ${A.length} x ${B.length}; keep the shape by themselves: ${show(single)}`);
  const found = new Map<string, { text: string; moved: number; parts: Set<number>; len: number }>();
  let tried = 0;
  const list = A.flatMap((a) => B.map((b) => [a, b] as const));
  // A fair sample if there are too many.
  const step = Math.max(1, Math.floor(list.length / Number(cap)));
  for (let i = 0; i < list.length; i += step) {
    const [a, b] = list[i];
    const s = start.clone();
    const seq = [...a, ...b, ...[...a].reverse().map(invertTurn), ...[...b].reverse().map(invertTurn)];
    if (!seq.every((t) => s.apply(t))) continue;
    tried++;
    const key = s.key();
    if (found.has(key)) { const f = found.get(key)!; if (f.len <= seq.length) continue; }
    const at = key.split(',').map(Number);
    const moved = at.filter((x, j) => x !== base[j]).length;
    if (!moved || s.layout() !== home) continue;
    found.set(key, { text: `[${show(a)}, ${show(b)}]`, moved, len: seq.length, parts: new Set(pairs.flatMap(([p, q], j) => (at[p] !== at[q] && base[p] === base[q] ? [j] : []))) });
  }
  const all = [...found.values()].sort((x, y) => x.moved - y.moved || x.len - y.len);
  console.log(`legal ${tried}, keep the shape ${all.length}, fewest moved ${all.slice(0, 5).map((f) => `${f.text}:${f.moved}`).join('  ')}`);
  const left = new Set(all.flatMap((f) => [...f.parts]));
  console.log(`pairs parted by some: ${left.size}/${pairs.length}`);
  const chosen: typeof all = [];
  while (left.size) {
    let best = all[0], score = 0;
    for (const f of all) { const n = [...f.parts].filter((p) => left.has(p)).length / (f.moved + 6) / (f.len + 4); if (n > score) [best, score] = [f, n]; }
    chosen.push(best); best.parts.forEach((p) => left.delete(p));
  }
  for (const f of chosen) console.log(`  '${f.text.replace(/'/g, "\\'")}', // moves ${f.moved}, ${f.len} turns`);
}
