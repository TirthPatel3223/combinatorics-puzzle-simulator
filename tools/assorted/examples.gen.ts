/** Whether every puzzle's example is legal, whether it can be undone, and which layers are free at first. */
import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
const OUT = 'fit-out/assorted/examples.txt';
writeFileSync(OUT, '');
it.each(ASSORTED.map((p) => [p.id] as const))('%s', (id) => {
  const model = new Model(specOf(id)), st = State.solved(model), free = st.free().length;
  let note = 'ok';
  for (const m of parseSequence(model, model.spec.example)) { const t = resolveMove(st, m); if (!t || !st.apply(t)) { note = `BLOCKED at grip ${model.spec.grips[m.grip].name}`; break; } }
  appendFileSync(OUT, `${id}: ${note} | ${model.spec.example} | free ${free}/${model.spec.grips.length} | in shape ${st.inShape()}\n`);
});
