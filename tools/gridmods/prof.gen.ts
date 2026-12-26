import { Model } from '../../src/gridmods/model';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { specOf } from '../../src/gridmods/specs';
import { loadManifoldKernel } from '../../src/render/manifold';
const wasm = await loadManifoldKernel();
for (const id of process.argv[2].split(',') as any[]) {
  const model = new Model(specOf(id)); const t0 = performance.now(); let n = 0, tri = 0, faults = 0; const ts: number[] = []; let t = t0;
  for (const b of pieceBuilder(wasm, model, model.pieces.filter((_, i) => process.argv[4] ? i === +process.argv[4] : i < Number(process.argv[3] ?? 6)))) { n++; tri += b.indices.length / 3; faults += b.faults ?? 0; ts.push(Math.round(performance.now() - t)); t = performance.now(); }
  console.log(id, n, 'pieces', tri, 'tris', Math.round(performance.now() - t0), 'ms', 'faults', faults, ts.slice(0, 12).join(' '));
}
