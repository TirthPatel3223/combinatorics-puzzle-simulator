import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { measure } from '../../src/eto/mixing';
import { etoModel } from '../../src/eto/pieces';
import { SCRAMBLE, generateScramble } from '../../src/eto/scramble';
import { EtoState } from '../../src/eto/state';
/** Mixing of the scramble, per kind of piece and per kind of neighbouring pair -> fit-out/edgeturn/mixing.txt */
const model = etoModel();
const OUT = 'fit-out/edgeturn/mixing.txt';
const SEEDS = Number(process.env.SEEDS ?? 12);
it('mixing', () => {
  writeFileSync(OUT, '');
  const say = (s: string) => appendFileSync(OUT, `${s}\n`);
  // Orbit of every flat under half turns: the edge direction beside it, as one of four body diagonals.
  const slot = (s: EtoState, i: number) => {
    const m = s.matrix(i);
    const c = model.pieces[i].centroid;
    const v = [0, 3, 6].map((r) => m[r] * c[0] + m[r + 1] * c[1] + m[r + 2] * c[2]);
    let best = -1;
    let d0 = Infinity;
    for (const p of model.pieces) {
      const d = Math.hypot(p.centroid[0] - v[0], p.centroid[1] - v[1], p.centroid[2] - v[2]);
      if (d < d0) [d0, best] = [d, p.id];
    }
    return best;
  };
  const par = model.pieces.map((p) => p.id);
  const f = (i: number): number => (par[i] === i ? i : (par[i] = f(par[i])));
  for (const g of model.grips) {
    const s = EtoState.solved(model);
    s.apply(s.halfTurn(g.index)!);
    for (const p of model.pieces) par[f(p.id)] = f(slot(s, p.id));
  }
  const grid = process.env.GRID
    ? [[15, 0], [25, 0], [40, 0], [80, 0], [25, 6], [25, 10], [25, 14], [25, 20], [25, 30], [25, 50]].map(([turns, combos]) => ({ turns, combos, jumble: 0 }))
    : [{ ...SCRAMBLE, jumble: 0 }, SCRAMBLE];
  for (const o of grid) {
    const t0 = Date.now();
    const runs = Array.from({ length: SEEDS }, (_, i) => generateScramble(model, 500 + i, o));
    const ms = (Date.now() - t0) / SEEDS;
    const kinds = ['corner', 'wing', 'flat', 'centre'] as const;
    const avg = (g: (s: EtoState) => number) => runs.reduce((a, r) => a + g(r.state), 0) / runs.length;
    const part = kinds.map((k) => {
      const ids = model.pieces.filter((p) => p.kind === k).map((p) => p.id);
      return `${k} ${(100 * avg((s) => ids.filter((i) => slot(s, i) !== i).length / ids.length)).toFixed(0)}%`;
    });
    const flats = model.pieces.filter((p) => p.kind === 'flat').map((p) => p.id);
    const cross = avg((s) => flats.filter((i) => f(slot(s, i)) !== f(i)).length / flats.length);
    const ms2 = runs.map((r) => measure(r.state));
    const pairs = [...ms2[0].byKind.keys()].map((k) => `${k} ${(100 * ms2.reduce((a, m) => a + m.byKind.get(k)![0], 0) / ms2.reduce((a, m) => a + m.byKind.get(k)![1], 0)).toFixed(1)}%`);
    say(`${JSON.stringify(o)} moves ${(runs.reduce((a, r) => a + r.turns.length, 0) / runs.length).toFixed(0)} (${Math.min(...runs.map((r) => r.turns.length))}-${Math.max(...runs.map((r) => r.turns.length))}) ${ms.toFixed(0)} ms`);
    say(`  off home: ${part.join(', ')}; flats in another set ${(100 * cross).toFixed(0)}%`);
    say(`  still together: ${pairs.join(', ')}`);
    say(`  calmest face mean ${(ms2.reduce((a, m) => a + m.calmestFace, 0) / ms2.length).toFixed(2)} max ${Math.max(...ms2.map((m) => m.calmestFace)).toFixed(2)}; largest chunk mean ${(ms2.reduce((a, m) => a + m.chunk, 0) / ms2.length).toFixed(2)} max ${Math.max(...ms2.map((m) => m.chunk)).toFixed(2)}; out of shape ${avg((s) => s.protruding()).toFixed(1)}; free ${avg((s) => s.freeGrips().length).toFixed(1)}`);
  }
});
