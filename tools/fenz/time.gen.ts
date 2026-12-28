/** npx vite-node tools/fenz/time.gen.ts <id>: how long a model and its solids take. */
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { stickerOutlines } from '../../src/assorted/render/outline';
import { specOf } from '../../src/assorted/specs';
import { loadManifoldKernel } from '../../src/render/manifold';
const wasm = await loadManifoldKernel();
let t = performance.now();
const lap = (s: string) => { console.log(s, Math.round(performance.now() - t), 'cpu', Math.round(process.cpuUsage().user / 1000)); t = performance.now(); };
const model = new Model(specOf(process.argv[2] as 'fenz-bermuda-flower-earth')); lap('model');
for (const p of model.pieces) for (const f of p.faces) stickerOutlines(wasm, model, p, f);
lap('stickers');
buildPieces(wasm, model, model.pieces, false); lap('solids and stickers');
buildPieces(wasm, model, model.pieces); lap('rounded');
