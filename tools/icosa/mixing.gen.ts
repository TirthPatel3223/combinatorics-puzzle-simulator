/** How well the scrambles mix:  ONLY=id,id N=4 npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/mixing.gen.ts --disable-console-intercept */
import { it } from 'vitest';
import { Model } from '../../src/icosa/model';
import { SPECS } from '../../src/icosa/specs';
import { State, invertTurn } from '../../src/icosa/state';
import { calmestSide, intact, pairShares, placedShares, scramble, seededRng } from '../../src/icosa/scramble';
import { env } from 'node:process';

const only = env.ONLY?.split(',');
const n = Number(env.N ?? 4);
const pc = (x: number) => (100 * x).toFixed(0);
it('mixes', { timeout: 600000 }, () => {
  for (const spec of SPECS.filter((s) => !only || only.includes(s.id))) {
    const model = new Model(spec);
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    const rows = Array.from({ length: n }, (_, k) => {
      const t = performance.now();
      const s = scramble(model, seededRng(100 + k));
      const ms = performance.now() - t;
      const st = State.solved(model);
      const bad = s.turns.findIndex((x) => !st.apply(x));
      const back = st.clone();
      for (const x of [...s.turns].reverse()) back.apply(invertTurn(model, x));
      return { ms, st, bad, len: s.turns.length, mixed: s.mixed, back: back.isSolved(), placed: placedShares(st), pairs: pairShares(st), intact: intact(st), calm: calmestSide(st), out: st.outCount() / model.pieces.length, free: st.free().length };
    });
    const pairs = rows[0].pairs.map((p, i) => `${p.name}:${pc(mean(rows.map((r) => r.pairs[i].share)))}/${p.count}`).join(' ');
    console.log(`${spec.id}\n  ms ${mean(rows.map((r) => r.ms)).toFixed(0)} turns ${rows.map((r) => r.len).join(',')} (whole ${rows[0].mixed}) legal ${rows.every((r) => r.bad < 0)} undo ${rows.every((r) => r.back)} solved? ${rows.some((r) => r.st.isSolved())}` +
      `\n  home% ${rows[0].placed.map((_, i) => pc(mean(rows.map((r) => r.placed[i])))).join(' ')} | together% ${pairs}` +
      `\n  intact ${rows.map((r) => r.intact.toFixed(3)).join(' ')} out% ${rows.map((r) => pc(r.out)).join(' ')} calmest side% ${rows.map((r) => pc(r.calm)).join(' ')} free ${rows.map((r) => r.free).join(' ')}/${model.axes.reduce((a, x) => a + x.cuts.length, 0)}`);
  }
});
