/** npx vite-node tools/gridmods/facts.gen.ts   Pieces, free turns of the solved puzzle, whether its example works, and scramble length and time. */
import { GRID_MODS } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
for (const { id } of GRID_MODS) {
  const model = new Model(specOf(id));
  const s = State.solved(model);
  const { grips } = model.spec;
  const free = grips.filter((_, i) => s.canTurn(i)).length;
  const ex = State.solved(model);
  let ok = true;
  try { ok = parseTurns(model, model.spec.example).every((t) => ex.apply(t)); } catch (e) { ok = false; console.log(String(e)); }
  scramble(model, mulberry32(99));
  let ms = 0; let n = 0;
  for (let i = 0; i < 5; i++) { const t = performance.now(); n += scramble(model, mulberry32(i)).length; ms = Math.max(ms, performance.now() - t); }
  console.log(`  '${id}': [${model.pieces.length}, ${free}, ${grips.length}],`, ok ? '' : `// BLOCKED ${model.spec.example}`, `// ${n / 5} turns ${ms.toFixed(0)} ms`);
}
