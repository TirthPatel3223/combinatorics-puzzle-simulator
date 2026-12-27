/**
 * Picks from what search.gen.ts found: first the algorithms that, at all the solid's places, join the most places a piece
 * can get to, then those that move most pieces a turn. ONLY=id,id
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { length, mat3Vec, sub } from '../../src/puzzle/vec';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { kindsOf, stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it.each(env.ONLY!.split(',').map((x) => [x]))('%s', (id) => {
  const model = new Model(specOf(id as never)), { group } = model.spec, n = model.pieces.length, kinds = kindsOf(model), end = Date.now() + 60000;
  const c = model.pieces.map((p) => p.center), at = (v: readonly number[]) => c.findIndex((q) => length(sub(q, v as never)) < 1e-3);
  const turn = group.map((g) => c.map((q) => at(mat3Vec(g, q))));
  const all = readFileSync(`fit-out/assorted/algs-${id}${env.GROUP ? '-' + env.GROUP : ''}.txt`, 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t')).map(([m, k, by, text]) => ({ m: +m, k: +k, by, text })).filter((a) => a.m <= 12);
  // The best few of every pattern of kinds.
  const seen = new Map<string, number>(), some = all.sort((a, b) => a.m - b.m).filter((a) => { const x = seen.get(a.by) ?? 0; seen.set(a.by, x + 1); return x < 8; });
  const cands = some.flatMap((a) => {
    if (Date.now() > end) return [];
    const st = State.solved(model); for (const m of parseSequence(model, a.text)) st.apply(resolveMove(st, m)!, false);
    const inv = model.table.get(stillest(st)), back = (v: readonly number[]) => [0, 1, 2].map((i) => inv[i] * v[0] + inv[3 + i] * v[1] + inv[6 + i] * v[2]);
    const to = c.map((q, i) => at(back(mat3Vec(st.matrix(i), q)))); if (to.includes(-1)) return [];
    const moves = to.flatMap((t, i) => (t !== i ? [[i, t] as const] : []));
    return [{ ...a, moves }];
  });
  const root = c.map((_, i) => i), find = (r: number[], i: number): number => { while (r[i] !== i) i = r[i]; return i; };
  const join = (r: number[], moves: ReadonlyArray<readonly [number, number]>) => { let k = 0; for (const t of turn) for (const [a, b] of moves) { const [x, y] = [find(r, t[a]), find(r, t[b])]; if (x !== y) { r[x] = y; k++; } } return k; };
  const orbits = (r: number[]) => [...new Set(kinds)].map((k) => { const o = new Map<number, number>(); kinds.forEach((x, i) => { if (x === k) o.set(find(r, i), (o.get(find(r, i)) ?? 0) + 1); }); return `${kinds.filter((x) => x === k).length}:${[...o.values()].sort((a, b) => b - a).join('+')}`; });
  // The plain turns that keep the shape come with every scramble.
  const plain = model.spec.grips.flatMap((g, i) => {
    const st = State.solved(model); if (!g.degrees || !st.canTurn(i)) return [];
    st.apply(st.step(i, 1), false); if (!st.inShape()) return [];
    return [c.flatMap((q, j) => { const t = at(mat3Vec(st.matrix(j), q)); return t >= 0 && t !== j ? [[j, t] as const] : []; })];
  });
  plain.forEach((m) => join(root, m));
  const before = orbits(root);
  const best = root.slice(); cands.forEach((a) => join(best, a.moves));
  const chosen: typeof cands = [];
  for (;;) {
    let top: (typeof cands)[number] | null = null, most = 0;
    for (const a of cands) { const r = root.slice(), g = join(r, a.moves); if (g && g + a.k / a.m / 100 > most) [top, most] = [a, g + a.k / a.m / 100]; }
    if (!top) break;
    join(root, top.moves); chosen.push(top);
  }
  const wide = cands.filter((a) => !chosen.includes(a)).sort((a, b) => b.moves.length / b.m - a.moves.length / a.m).slice(0, 4);
  appendFileSync('fit-out/assorted/choose.txt', `== ${id}: pieces ${n}, candidates ${cands.length}\n orbits of plain turns: ${before.join(' ')}\n orbits with all: ${orbits(best).join(' ')}\n orbits with chosen: ${orbits(root).join(' ')}\n${[...chosen, ...wide].map((a, i) => `${i < chosen.length ? '*' : '+'} ${a.m}\t${a.k}/${a.moves.length}\t${a.by}\t${a.text}`).join('\n')}\n`);
});
