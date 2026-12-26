/** The share of split pieces whose halves are still together after a scramble: ONLY=id SEEDS=n -> fit-out/cubemods/halves.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { halvesOf, scramble, seededRng } from '../../src/cubemods/scramble';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it('halves', () => writeFileSync(`fit-out/cubemods/halves${env.TAG ?? ''}.txt`, CUBEMODS.filter((p) => !env.ONLY || p.id === env.ONLY).flatMap(({ id }) => {
  const m = new Model(specOf(id)), h = halvesOf(m); if (!h.length) return [];
  const n = Number(env.SEEDS ?? 8), kinds = new Map<string, number>(); let sum = 0, ms = 0;
  for (let s = 1; s <= n; s++) { const t0 = performance.now(), sc = scramble(m, seededRng(s)); ms += performance.now() - t0; const st = State.solved(m); for (const t of sc.turns) st.apply(t, false);
    for (const [a, b] of h) if (st.orientation(a) === st.orientation(b)) { sum++; const k = [a, b].map((i) => m.pieces[i].hidden ? 'hidden' : m.pieces[i].center.map((x) => Math.abs(x).toFixed(1)).join('/')).join(' - '); kinds.set(k, (kinds.get(k) ?? 0) + 1); } }
  return [`${id}: ${h.length} pairs, together ${(sum / n / h.length).toFixed(3)}, ${Math.round(ms / n)} ms`, ...[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, c]) => `   ${k}: ${c}`)];
}).join('\n') + '\n'));
