/** The time a first scramble takes, from nothing: ONLY=id SEEDS=n -> fit-out/assorted/cold-<id>.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
it('cold', () => {
  const id = env.ONLY as AssortedId, out: string[] = [];
  for (let s = 1; s <= Number(env.SEEDS ?? 2); s++) {
    const t0 = performance.now(), m = new Model(specOf(id)), t1 = performance.now(), a = scramble(m, seededRng(s)), t2 = performance.now(), b = scramble(m, seededRng(100 + s)), t3 = performance.now();
    out.push(`model ${Math.round(t1 - t0)} first ${Math.round(t2 - t1)} second ${Math.round(t3 - t2)} turns ${a.turns.length} ${b.turns.length}`);
  }
  writeFileSync(`fit-out/assorted/cold-${id}.txt`, out.join('\n') + '\n');
});
