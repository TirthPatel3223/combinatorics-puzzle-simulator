/** npx vite-node tools/twisted/faults.gen.ts <id>   How long each piece takes to build, and the stickers that are missing or split. */
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { stickerOutline } from '../../src/gridmods/render/outline';
import { specOf } from '../../src/gridmods/specs';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
const model = new Model(specOf(process.argv[2] as GridModId));
const f = (v: readonly number[]) => v.map((x) => (Number.isFinite(x) ? x.toFixed(2) : x > 0 ? '+' : '-')).join(',');
let t = performance.now(), total = 0, i = 0;
for (const b of pieceBuilder(wasm, model, model.pieces)) {
  const piece = model.pieces[i], ms = performance.now() - t;
  total += ms;
  const own = model.spec.bodies[piece.block.body].faces;
  const bad = b.faults ? piece.faces.flatMap((face) => { const n = stickerOutline(wasm, model, piece, face).loops.length; const s = own[face].s; return n === 1 ? [] : [`${s.kind} ${s.kind === 'scoop' ? `a ${s.a} u ${s.u}` : s.kind === 'plane' ? s.n : ''}: ${n}`]; }) : [];
  console.log(i, f(piece.block.lo), f(piece.block.hi), `${piece.faces.length} faces`, `${b.indices.length / 3} triangles`, `${ms.toFixed(0)} ms`, bad.join(' | '));
  i++; t = performance.now();
}
console.log('total', Math.round(total), 'ms');
