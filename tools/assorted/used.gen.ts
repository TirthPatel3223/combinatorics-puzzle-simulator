/** Scrambles written out, and how often each layer turned: ONLY=id SEEDS=6 -> fit-out/assorted/used.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it('used', () => {
  const m = new Model(specOf(env.ONLY as AssortedId)), n = Number(env.SEEDS ?? 6), out: string[] = [], tally = new Map<string, number>(), free = new Map<string, number>(); let states = 0;
  for (let s = 0; s < n; s++) {
    const sc = scramble(m, seededRng(s)), st = State.solved(m); if (s < 6) out.push(sc.turns.map((t) => t.name).join(' '));
    for (const t of sc.turns) { st.apply(t); states++; for (const g of st.free()) free.set(m.spec.grips[g].name, (free.get(m.spec.grips[g].name) ?? 0) + 1); const k = m.spec.grips[t.grip].name; tally.set(k, (tally.get(k) ?? 0) + 1); }
  }
  out.push('turned ' + m.spec.grips.map((g) => `${g.name}:${tally.get(g.name) ?? 0}`).join(' '), 'free % ' + m.spec.grips.map((g) => `${g.name}:${Math.round((100 * (free.get(g.name) ?? 0)) / states)}`).join(' '));
  writeFileSync(`fit-out/assorted/used-${env.ONLY}.txt`, out.join('\n') + '\n');
});
