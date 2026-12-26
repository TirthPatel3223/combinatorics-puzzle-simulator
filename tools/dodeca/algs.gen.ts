/**
 * npx vite-node tools/dodeca/algs.gen.ts <id> [seconds] [cluster size] [depth] [how many to keep]
 * Looks for move sequences that leave the shape and come back to it with neighbours parted (src/dodeca/algorithms.ts).
 * From solved, every place a small group of neighbouring axes can reach is written down by its shape alone: which kind of
 * piece lies where, whichever piece it is. Two ways to the same shape with different pieces, one after the other undone,
 * are such a sequence. A short list is kept that parts every kind of pair as often as possible.
 */
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, dot, mat3Mul } from '../../src/puzzle/vec';
import type { DodecaId } from '../../src/dodeca/ids';
import { dodecaModel } from '../../src/dodeca/model';
import { DodecaState, type Turn, invertTurn } from '../../src/dodeca/state';
import { nameOf } from '../../src/dodeca/scramble';
import { neighbours } from '../../src/dodeca/mixing';

const [id, seconds = '50', size = '5', depth = '6', keep = '16'] = process.argv.slice(2);
const model = dodecaModel(id as DodecaId);
const { grips, pieces, surface, kinds, spec, table } = model;
const rng = mulberry32(5);
const pairs = [...new Set(neighbours(model).map((p) => p.kind))].map((name) => ({ name, pairs: neighbours(model).filter((p) => p.kind === name).map((p) => [p.a, p.b]) }));
const shown = Array.from({ length: surface }, (_, i) => i).filter((i) => kinds[pieces[i].kind].inside.length);
const round = (m: Mat3) => m.map((x) => Math.round(x * 200) + 0).join();
/** Rotations that carry the first piece of a kind to itself. */
const own = kinds.map((k) => spec.group.filter((g) => { const c = pieces.find((p) => kinds[p.kind] === k)!; const a = c.centre; const b = [0, 1, 2].map((r) => g[3 * r] * a[0] + g[3 * r + 1] * a[1] + g[3 * r + 2] * a[2]); return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 1e-3; }));
const spots = new Map<string, number>();
const spotOf = new Map<number, number>();
const N = pieces.length;
const spot = (i: number, orient: number): number => {
  const key = orient * N + i;
  let s = spotOf.get(key);
  if (s === undefined) {
    const at = mat3Mul(table.get(orient), pieces[i].home);
    const name = `${pieces[i].kind}:${own[pieces[i].kind].map((g) => round(mat3Mul(at, g))).sort()[0]}`;
    s = spots.get(name);
    if (s === undefined) spots.set(name, (s = Math.floor(rng() * 2 ** 50)));
    spotOf.set(key, s);
  }
  return s;
};
const shapeKey = (s: DodecaState) => { let h = 0; for (const i of shown) h = (h + spot(i, s.orients[i])) % 2 ** 52; return h; };
const fullKey = (s: DodecaState) => { let h = 0; for (const i of shown) h = (h * 31 + s.orients[i] + 1) % 2 ** 46; return h; };

interface Node { readonly s: DodecaState; readonly up: Node | null; readonly by: Turn | null; readonly n: number }
const way = (n: Node): Turn[] => (n.up ? [...way(n.up), n.by!] : []);
interface Alg { readonly text: string; readonly n: number; readonly parted: number[]; readonly moved: number }
const found = new Map<string, Alg>();
const end = Date.now() + Number(seconds) * 1000;
let tried = 0;
while (Date.now() < end) {
  // A new group of axes: the first one, and others near it.
  const near = grips.map((g) => g.index).filter((g) => g && dot(grips[g].n, grips[0].n) > 0.25).sort((a, b) => dot(grips[b].n, grips[0].n) * (0.75 + 0.5 * rng()) - dot(grips[a].n, grips[0].n) * (0.75 + 0.5 * rng()));
  const group = [0, ...near.slice(0, Number(size) - 1)];
  const start: Node = { s: DodecaState.solved(model), up: null, by: null, n: 0 };
  const byShape = new Map<number, Node[]>([[shapeKey(start.s), [start]]]);
  const seen = new Set([fullKey(start.s)]);
  let row = [start];
  const stop = Math.min(end, Date.now() + 9000);
  for (let d = 1; d <= Number(depth) && row.length && Date.now() < stop; d++) {
    const next: Node[] = [];
    for (const node of row) {
      if (Date.now() > stop) break;
      for (const g of group) {
        if (node.by?.grip === g || !node.s.canTurn(g)) continue;
        for (const t of [...node.s.stops(g, 1), ...node.s.stops(g, -1)]) {
          if (Math.abs(t.angle) > Math.PI - 1e-6 && t.angle < 0) continue;
          const s = node.s.clone();
          s.apply(t);
          const k = fullKey(s);
          if (seen.has(k)) continue;
          seen.add(k);
          tried++;
          const n: Node = { s, up: node, by: t, n: d };
          next.push(n);
          const key = shapeKey(s);
          const same = byShape.get(key);
          if (!same) { byShape.set(key, [n]); continue; }
          for (const o of same.slice(0, 3)) {
            const turns = [...way(n), ...way(o).reverse().map(invertTurn)];
            // Played from solved: names of the stops on the way, and what it parts.
            const at = DodecaState.solved(model);
            const names: string[] = [];
            let ok = true;
            for (const u of turns) {
              if (!at.canTurn(u.grip)) { ok = false; break; }
              try { names.push(nameOf(at, u)); } catch { ok = false; break; }
              at.apply(u);
            }
            if (!ok || at.protruding()) continue;
            if (turns.length > 1 && turns[0].grip === turns[turns.length - 1].grip) continue;
            const parted = pairs.map((p) => p.pairs.filter(([a, b]) => at.orients[a] !== at.orients[b]).length / p.pairs.length);
            const moved = shown.filter((i) => at.orients[i]).length;
            if (!moved) continue;
            const sig = `${parted.map((x) => x.toFixed(4)).join()}|${moved}`;
            const old = found.get(sig);
            if (!old || old.n > turns.length) found.set(sig, { text: names.join(' '), n: turns.length, parted, moved });
          }
          if (same.length < 4) same.push(n);
        }
      }
    }
    row = next.length > 2500 ? next.sort(() => rng() - 0.5).slice(0, 2500) : next;
  }
}
console.log(`${id}: ${tried} places, ${found.size} different sequences; kinds of pair ${pairs.map((p) => p.name).join(' ')}`);
// Greedy: always the one that parts the worst served kinds of pair most, for its length.
const left = [...found.values()];
const total = pairs.map(() => 0.02);
const list: Alg[] = [];
while (list.length < Number(keep) && left.length) {
  const score = (a: Alg) => a.parted.reduce((sum, x, k) => sum + x / total[k], 0) / Math.sqrt(a.n);
  left.sort((a, b) => score(b) - score(a));
  const best = left.shift()!;
  if (score(best) <= 0) break;
  list.push(best);
  best.parted.forEach((x, k) => { total[k] += x; });
}
for (const a of list) console.log(`    '${a.text}',`.padEnd(110), '//', a.n, 'moves', a.moved, 'parts', a.parted.map((x) => (100 * x).toFixed(0)).join(' '));
