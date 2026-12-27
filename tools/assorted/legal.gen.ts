/** Short legal sequences for the example field: ONLY=id,id */
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/assorted/model';
import { formatMove, nameTurn } from '../../src/assorted/notation';
import { seededRng } from '../../src/assorted/scramble';
import { cycleOf } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State, type Turn, type TurnDir } from '../../src/assorted/state';
it.each(env.ONLY!.split(',').map((x) => [x]))('%s', (id) => {
  const model = new Model(specOf(id as never)), { grips } = model.spec, found: string[] = [];
  for (let seed = 0; seed < 6000 && found.length < 6; seed++) {
    const rng = seededRng(seed), s = State.solved(model), names: string[] = [], used = new Set<number>(); let last = -1;
    for (let k = 0; k < 4; k++) {
      const can = s.free().filter((g) => g !== last); if (!can.length) break;
      const g = can[Math.floor(rng() * can.length)], n = grips[g].degrees ? cycleOf(grips[g]) : 0; let t: Turn, dir: TurnDir | undefined;
      if (n) t = s.step(g, n === 8 ? [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)] : rng() < 0.5 ? 1 : -1);
      else { dir = rng() < 0.5 ? 1 : -1; const st = s.stops(g, dir).filter((x) => x.angle < Math.PI + 1e-6); if (!st.length) break; t = st[Math.floor(rng() * st.length)].turn; }
      names.push(formatMove(model, nameTurn(s, t, dir))); s.apply(t); used.add(g); last = g;
    }
    if (names.length >= 3 && used.size === Math.min(3, used.size) && used.size > 1) found.push(names.join(' '));
  }
  appendFileSync('fit-out/assorted/legal.txt', `${id}: ${found.join('  |  ')}\n`);
});
