/** How long each puzzle's pieces take to build: ONLY=id,id -> fit-out/cubemods/times.txt */
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { buildPieces } from '../../src/cubemods/render/csg';
import { specOf } from '../../src/cubemods/specs';
it.each(CUBEMODS.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  const wasm = await Module(); wasm.setup();
  const t0 = performance.now(), m = new Model(specOf(id)), t1 = performance.now(), b = buildPieces(wasm, m, m.pieces), t2 = performance.now();
  appendFileSync('fit-out/cubemods/times.txt', `${id}: model ${Math.round(t1 - t0)} ms, meshes ${Math.round(t2 - t1)} ms, ${b.reduce((n, x) => n + x.indices.length / 3, 0)} triangles\n`);
});
