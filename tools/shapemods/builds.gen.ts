import { appendFileSync, writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { SHAPE_MODS } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { buildPieces } from '../../src/shapemods/render/csg';
import { specOf } from '../../src/shapemods/specs';
it('x', async () => { const wasm = await Module(); wasm.setup(); writeFileSync('fit-out/tmp.txt', ''); for (const { id } of SHAPE_MODS) { const t0 = performance.now(); const m = new Model(specOf(id)); const t = performance.now(); const b = buildPieces(wasm, m, m.pieces);
 appendFileSync('fit-out/tmp.txt', [id, 'pieces', m.pieces.length, 'core', !!m.core, 'r', m.radius.toFixed(3), 'model', Math.round(t - t0), 'mesh', Math.round(performance.now() - t), 'tri', b.reduce((n, q) => n + q.indices.length / 3, 0), 'faults', b.flatMap((q, i) => (q.faults ? [`${i}:${q.faults}/${m.pieces[i].faces.length}`] : [])).join(' ')].join(' ') + '\n'); } });
