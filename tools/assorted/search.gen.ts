/**
 * Looks for algorithms on the jumbling puzzles: two ways to one shape, the first there and the second back, end in the
 * solved shape with some pieces moved. ID=qiyi-clover-cube STATES=60000 npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/search.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { dot, length, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';
import { Model } from '../../src/assorted/model';
import { type Move, formatMove, nameTurn, parseSequence, resolveMove } from '../../src/assorted/notation';
import type { AssortedId } from '../../src/assorted/ids';
import { kindsOf, pairShares, seededRng, stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State, type TurnDir, invertTurn } from '../../src/assorted/state';
it('search', () => {
  const id = (env.ID ?? 'qiyi-clover-cube') as AssortedId, most = Number(env.STATES ?? 60000), long = Number(env.LONG ?? 99), end = Date.now() + 1000 * Number(env.SECONDS ?? 60);
  const model = new Model(specOf(id)), { group, grips } = model.spec, kinds = kindsOf(model), rng = seededRng(Number(env.SEED ?? 7));
  const groupIds = group.map((m) => model.table.intern(m));
  const gripBy = group.map((m) => grips.map((g) => grips.findIndex((h) => dot(mat3Vec(m, g.axis), h.axis) > 0.9999)));
  const prints = model.pieces.map(() => new Map<number, number>()), shapes = new Map<string, number>();
  // A piece's shape in space: every way its kind's first piece lies like it.
  const frames = model.pieces.map((p, i) => { const q = model.pieces[kinds.indexOf(kinds[i])]; return group.filter((g) => length(sub(mat3Vec(g, q.center), p.center)) < 1e-4); });
  const print = (i: number, o: number) => {
    let r = prints[i].get(o);
    if (r === undefined) {
      const m = model.table.get(o), t = `${kinds[i]}:` + frames[i].map((g) => mat3Mul(m, g).map((x) => Math.round(x * 1e3 + 0.1371) || 0).join()).sort()[0];
      if (!shapes.has(t)) shapes.set(t, Math.floor(rng() * 2 ** 46));
      prints[i].set(o, (r = shapes.get(t)!));
    }
    return r;
  };
  const turned = model.pieces.map(() => new Map<number, number[]>());
  const key = (st: State): [number, number] => {
    const sums = groupIds.map(() => 0);
    model.pieces.forEach((_, i) => { const o = st.orientation(i); let v = turned[i].get(o); if (!v) turned[i].set(o, (v = groupIds.map((g) => print(i, model.table.mul(g, o))))); for (let k = 0; k < sums.length; k++) sums[k] += v[k]; });
    const best = Math.min(...sums);
    return [best, sums.indexOf(best)];
  };
  interface Node { st: State; path: Move[]; back: Move[]; by: number; last: number }
  const seen = new Set<string>(), byShape = new Map<number, Node[]>();
  const start = State.solved(model), home = key(start)[0], all = (s: State) => model.pieces.map((_, i) => s.orientation(i)).join();
  let level: Node[] = [{ st: start, path: [], back: [], by: 0, last: -1 }], total = 0;
  const reps = grips.flatMap((g, i) => (grips.findIndex((h) => group.some((m) => dot(mat3Vec(m, h.axis), g.axis) > 0.9999)) === i ? [i] : []));
  const found: { text: string; moves: number; moved: number; by: string; parts: string[] }[] = [], effects = new Set<string>();
  const test = (moves: readonly Move[]) => {
    const st = State.solved(model), names: string[] = [];
    for (const m of moves) { const t = resolveMove(st, m); if (!t) return; names.push(formatMove(model, nameTurn(st, t, m.dir))); st.apply(t, false); }
    if (key(st)[0] !== home) return;
    const rest = stillest(st), moved = model.pieces.flatMap((_, i) => (st.orientation(i) !== rest ? [i] : []));
    if (!moved.length || moves.length < 3 || !/[+-]/.test(names.join())) return;
    const effect = all(st);
    if (effects.has(effect)) return;
    effects.add(effect);
    const count = [...new Set(kinds)].map((k) => moved.filter((i) => kinds[i] === k).length).join('/');
    found.push({ text: names.join(' '), moves: moves.length, moved: moved.length, by: count, parts: pairShares(st).flatMap((x) => (x.share < 1 - 1e-9 ? [x.name] : [])) });
  };
  let depth = 0;
  while (level.length && Date.now() < end && depth < long) {
    const next: Node[] = [];
    // A level too big to follow is sampled.
    const share = Math.min(1, most / (level.length * 30));
    for (const n of level) {
      if (Date.now() > end) break;
      for (const g of (depth ? n.st.free() : reps).filter((x) => !env.GROUP || grips[x].group === env.GROUP)) {
        if (g === n.last) continue;
        for (const dir of [1, -1] as TurnDir[]) n.st.stops(g, dir).forEach((s, i) => {
          if (s.angle > Math.PI + 1e-6 || (dir < 0 && s.angle > Math.PI - 1e-6) || rng() > share) return;
          const st = n.st.clone(); st.apply(s.turn, false);
          const k = all(st); if (seen.has(k)) return; seen.add(k); total++;
          const [shape, by] = key(st), node: Node = { st, path: [...n.path, { grip: g, steps: 0, stop: i + 1, dir }], back: [nameTurn(st, invertTurn(model, s.turn), dir > 0 ? -1 : 1), ...n.back], by, last: g };
          if (shape === home) { test(node.path); return; }
          const list = byShape.get(shape) ?? []; byShape.set(shape, list);
          // The way back of the other, turned to this one's place.
          for (const o of list) {
            const a = groupIds[by], b = groupIds[o.by];
            const turn = group.findIndex((_, q) => model.table.mul(a, groupIds[q]) === b);
            if (turn >= 0) test([...node.path, ...o.back.map((m) => ({ ...m, grip: gripBy[turnInverse(turn)][m.grip] }))]);
          }
          if (list.length < 12) list.push(node);
          next.push(node);
        });
      }
    }
    level = next; depth++;
    found.sort((x, y) => x.moves + x.moved / 2 - y.moves - y.moved / 2);
    writeFileSync(`fit-out/assorted/algs-${id}${env.GROUP ? '-' + env.GROUP : ''}.txt`, `depth ${depth}, states ${total}, shapes ${byShape.size}, found ${found.length}\n` + found.slice(0, 20000).map((f) => `${f.moves}\t${f.moved}\t${f.by}\t${f.text}`).join('\n'));
  }
  // Halves of one split piece: in the same layers, on two sides of an extra cut. Then the set that parts every kind of them.
  const n = grips.length, home0 = model.pieces.map((p) => p.sides.slice(0, n).join());
  const halves = new Map<string, [number, number][]>();
  model.pieces.forEach((p, i) => model.pieces.forEach((q, j) => { if (i < j && home0[i] === home0[j] && !p.star) { const k = [kinds[i], kinds[j]].sort((a, b) => a - b).join('-'); halves.set(k, [...(halves.get(k) ?? []), [i, j]]); } }));
  const lines = [`kinds of pieces ${[...new Set(kinds)].map((k) => `${k}:${kinds.filter((x) => x === k).length}x${model.pieces[kinds.indexOf(k)].faces.length}f`).join(' ')}`, `split pairs ${[...halves].map(([k, l]) => `${k}:${l.length}`).join(' ')}`];
  for (const f of found.slice(0, 1500)) {
    const st = State.solved(model); for (const m of parseSequence(model, f.text)) st.apply(resolveMove(st, m)!, false);
    const parted = [...halves].flatMap(([k, l]) => { const c = l.filter(([a, b]) => st.orientation(a) !== st.orientation(b)).length; return c ? [`${k}:${c}`] : []; });
    lines.push(`${f.moves}\t${f.moved}\t${f.by}\t${f.text}\t${parted.join(' ')}`);
  }
  writeFileSync(`fit-out/assorted/chosen-${id}${env.GROUP ? '-' + env.GROUP : ''}.txt`, lines.join('\n') + '\n');
  function turnInverse(k: number) { return groupIds.findIndex((g) => model.table.mul(g, groupIds[k]) === 0); }
});
