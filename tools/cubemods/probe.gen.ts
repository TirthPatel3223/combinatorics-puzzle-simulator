/** Counts pieces, builds every solid and looks for faults. ONLY=id,id npx vitest run --config tools/cubemods/vitest.config.ts tools/cubemods/probe.gen.ts */
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { buildPieces } from '../../src/cubemods/render/csg';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it.each(CUBEMODS.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  let t = performance.now();
  const model = new Model(specOf(id));
  const m = performance.now() - t;
  const st = State.solved(model);
  const kinds: Record<string, number> = {};
  for (const p of model.pieces) kinds[p.star ? 'star' : `${p.faces.length}f`] = (kinds[p.star ? 'star' : `${p.faces.length}f`] ?? 0) + 1;
  const few = Math.min(...model.pieces.map((p) => p.spots.length));
  const free = st.free().length;
  let ok = true;
  if (!model.spec.jumbles) for (const g of st.free()) { st.apply(st.step(g, 1)); ok &&= st.free().length === model.spec.grips.length && !st.isSolved(); }
  const wasm = await Module(); wasm.setup();
  t = performance.now();
  const built = buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces);
  const tris = built.reduce((n, b) => n + b.indices.length / 3, 0);
  const bad = built.flatMap((b, i) => (b.faults || !b.indices.length || (!model.spec.look.skin && i < model.pieces.length && !model.pieces[i].hidden && b.stickersFrom === b.indices.length) || b.positions.some((x) => !Number.isFinite(x)) ? [i] : []));
  appendFileSync('fit-out/cubemods/probe.txt', [id, model.pieces.length, JSON.stringify(kinds), 'spots>=', few, 'core', !!model.core, 'free', free, '/', model.spec.grips.length, 'turns ok', ok, `model ${m.toFixed(0)} ms, solids ${(performance.now() - t).toFixed(0)} ms, ${(tris / 1000).toFixed(0)}k triangles`, 'bad', JSON.stringify(bad)].join(' ') + '\n');
});
