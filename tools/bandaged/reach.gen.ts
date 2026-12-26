/** Random walk of a puzzle with rules: how often each part is free, and how long that takes to work out. ONLY=ids */
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/bandaged/model';
import { mulberry32 } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State } from '../../src/bandaged/state';
import type { BandagedId } from '../../src/bandaged/ids';
import { appendFileSync, rmSync } from 'node:fs';
const file = 'fit-out/bandaged/reach.txt';
rmSync(file, { force: true });
it.each(env.ONLY!.split(','))('%s', (id) => {
  const model = new Model(specOf(id as BandagedId));
  const rng = mulberry32(5);
  let s = State.solved(model);
  const free = model.spec.grips.map(() => 0);
  let n = 0;
  let worst = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < 20000 && n < 1500) {
    const t = performance.now();
    const f = [...s.free()];
    worst = Math.max(worst, performance.now() - t);
    f.forEach((g) => free[g]++);
    const g = f[Math.floor(rng() * f.length)];
    const st = s.stops(g);
    s.apply({ grip: g, steps: st[Math.floor(rng() * st.length)] });
    if (++n % 100 === 0) s = State.solved(model);
  }
  appendFileSync(file, `${id}: ${n} turns, ${((performance.now() - t0) / n).toFixed(1)} ms each, worst ${worst.toFixed(0)} ms | ${model.spec.grips.map((g, i) => `${g.name} ${Math.round((100 * free[i]) / n)}%`).join(' ')}\n`);
}, 60000);
