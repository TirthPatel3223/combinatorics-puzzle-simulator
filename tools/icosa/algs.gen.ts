/** What each algorithm of a puzzle moves, by shape:  ONLY=<id> npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/algs.gen.ts --disable-console-intercept */
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/icosa/model';
import { parseSequence, resolveMove } from '../../src/icosa/notation';
import { SPECS } from '../../src/icosa/specs';
import { State } from '../../src/icosa/state';
import { length, sub } from '../../src/puzzle/vec';
it('algorithms', () => {
  for (const spec of SPECS.filter((s) => s.scramble.algorithms && (!env.ONLY || env.ONLY === s.id))) {
    const m = new Model(spec);
    console.log(spec.id, m.shapes.map((s, i) => `${i}:${s.name}@${length(s.center).toFixed(2)}`).join(' | '));
    for (const a of spec.scramble.algorithms!) {
      const st = State.solved(m);
      for (const x of parseSequence(m, a)) st.apply(resolveMove(st, x)!);
      console.log(' ', a, '| moved', m.shapes.map((_, s) => m.pieces.filter((p, i) => p.shape === s && length(sub(st.center(i), p.center)) > 1e-3).length).join(' '));
    }
  }
});
