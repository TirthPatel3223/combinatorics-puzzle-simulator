/** How well scrambles mix, over SEEDS scrambles a puzzle: written to fit-out/cubemods/mixing-<id>.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { calmestSide, homeShare, intact, kindsOf, pairShares, scramble, seededRng } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
import { ChunkMeter, largestChunk } from '../../src/puzzle/jumble';
it.each(CUBEMODS.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', (id) => {
  const model = new Model(specOf(id)), n = Number(env.SEEDS ?? 40), kinds = kindsOf(model), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const rows: Record<string, number[]> = {}, put = (k: string, v: number) => (rows[k] ??= []).push(v), pairs = new Map<string, number[]>();
  scramble(model, seededRng(999));
  for (let s = 0; s < n; s++) {
    const t = performance.now(), sc = scramble(model, seededRng(s)); put('ms', performance.now() - t); put('turns', sc.turns.length); put('mixed', sc.mixed);
    const st = State.solved(model); sc.turns.forEach((x, i) => { st.apply(x); if (i === sc.mixed - 1) { put('home', homeShare(st)); for (const p of pairShares(st)) pairs.set(`${p.name}(${p.count})`, [...(pairs.get(`${p.name}(${p.count})`) ?? []), p.share]); } });
    if (model.spec.jumbles) { put('calmest', calmestSide(st)); put('intact', intact(st)); const m = new ChunkMeter(model.spec.group); put('chunk', largestChunk(model.pieces.map((_, i) => m.label(st.matrix(i))))); put('free', st.free().length); }
  }
  const worst = [...pairs].map(([k, v]) => [k, mean(v)] as const).sort((a, b) => b[1] - a[1]);
  writeFileSync(`fit-out/cubemods/mixing-${id}.txt`, `${id} kinds ${[...new Set(kinds)].map((k) => kinds.filter((x) => x === k).length).join('/')} | ${Object.entries(rows).map(([k, v]) => `${k} ${mean(v).toFixed(2)} (${Math.min(...v).toFixed(2)}-${Math.max(...v).toFixed(2)})`).join(', ')} | together: mean ${mean(worst.map((x) => x[1])).toFixed(2)}, most ${worst.slice(0, 12).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}\n`);
});
