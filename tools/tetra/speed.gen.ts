import { appendFileSync, rmSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { tetraModel } from '../../src/tetra/pieces';
import { roundSolids } from '../../src/tetra/render/meshes';
import { TETRA_IDS, TETRA_SPECS } from '../../src/tetra/specs';
/** Time and size of the solids, to fit-out/tetra/speed<LANE>.txt: ONLY=<part of an id> npx vitest run -c tools/tetra/vitest.config.ts speed */
const OUT = `fit-out/tetra/speed${process.env.LANE ?? ''}.txt`;
beforeAll(() => rmSync(OUT, { force: true }));
it.each(TETRA_IDS.filter((x) => new RegExp(process.env.ONLY ?? '').test(x)))('%s', async (id) => {
  const wasm = await loadManifoldKernel();
  if (!TETRA_SPECS[id].round) return;
  const t0 = performance.now();
  const m = tetraModel(id);
  const t1 = performance.now();
  const solids = roundSolids(wasm, m);
  const t2 = performance.now();
  const n = solids.map((s, i) => [m.spec.round!.kinds[i], s.positions.length / 9, s.volume] as const);
  appendFileSync(OUT, `${id}: model ${(t1 - t0).toFixed(0)} ms, solids ${(t2 - t1).toFixed(0)} ms, ${Math.round(n.reduce((a, [k, x]) => a + x * k.at.length, 0) / 1000)}k triangles | ${n.map(([k, x, v]) => `${k.name} ${Math.round(x / 100) / 10}k v${v.toFixed(3)}`).join(', ')}\n`);
}, 120000);
