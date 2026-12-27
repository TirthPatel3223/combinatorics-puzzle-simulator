/** Which layers ever come free and which pieces ever part, on long random walks from solved. ONLY=id,id */
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/assorted/model';
import { seededRng } from '../../src/assorted/scramble';
import { cycleOf } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it.each(env.ONLY!.split(',').map((x) => [x]))('%s', (id) => {
  const model = new Model(specOf(id as never)), { grips } = model.spec, end = Date.now() + 1000 * Number(env.SECONDS ?? 20), rng = seededRng(5), n = model.pieces.length;
  const free = grips.map(() => 0), apart = new Set<number>(); let moves = 0, walks = 0;
  while (Date.now() < end) {
    const s = State.solved(model); let last = -1; walks++;
    for (let k = 0; k < 3000 && Date.now() < end; k++) {
      const f = s.free(); f.forEach((g) => free[g]++);
      const can = f.filter((g) => g !== last && grips[g].degrees); if (!can.length) { last = -1; if (!f.length) break; continue; }
      const g = can[Math.floor(rng() * can.length)], m = cycleOf(grips[g]); s.apply(s.step(g, 1 + Math.floor(rng() * (m - 1))), false); last = g; moves++;
      if (k % 7 === 0) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (s.orientation(i) !== s.orientation(j)) apart.add(i * n + j);
    }
  }
  const never: string[] = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!apart.has(i * n + j)) never.push(`${i}-${j}`);
  appendFileSync('fit-out/assorted/walks.txt', `${id}: ${moves} moves in ${walks} walks; free share ${grips.map((g, i) => `${g.name} ${(free[i] / moves).toFixed(3)}`).join(', ')}; never apart ${never.length > 20 ? never.length : never.join(' ') || 'none'}\n`);
});
