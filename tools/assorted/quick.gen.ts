/** What a puzzle comes out as: ONLY=id,id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/quick.gen.ts -> fit-out/assorted/quick/<id>.txt */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { kindsOf } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { specOf } from '../../src/assorted/specs';
mkdirSync('fit-out/assorted/quick', { recursive: true });
it.each(env.ONLY!.split(','))('%s', async (id) => {
  const t0 = performance.now();
  const m = new Model(specOf(id as AssortedId));
  const t1 = performance.now();
  const wasm = await Module();
  wasm.setup();
  const b = buildPieces(wasm, m, m.pieces);
  const k = kindsOf(m);
  const kinds = [...new Set(k)].map((q) => `${k.filter((x) => x === q).length}${m.pieces[k.indexOf(q)].hidden ? 'h' : ''}`);
  const st = State.solved(m);
  writeFileSync(`fit-out/assorted/quick/${id}.txt`, `${id}: ${m.count} pieces, kinds ${kinds.join('+')}, free ${st.free().map((g) => m.spec.grips[g].name).join(' ')} of ${m.spec.grips.length}, core ${!!m.core}, faults ${b.filter((x) => x.faults).length}, bare ${b.filter((x, i) => !m.pieces[i].hidden && x.stickersFrom >= x.indices.length).length}, empty ${b.filter((x) => !x.indices.length).length}, tris ${Math.round(b.reduce((n, x) => n + x.indices.length, 0) / 3)}, model ${Math.round(t1 - t0)} ms, meshes ${Math.round(performance.now() - t1)} ms\n`);
});
