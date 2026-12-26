/** npx vite-node tools/dodeca/probe.gen.ts <id>: pieces, first stops, solids and how long they take. */
import { loadManifoldKernel } from '../../src/render/manifold';
import { dodecaModel } from '../../src/dodeca/model';
import { DodecaState } from '../../src/dodeca/state';
import { solidsOf } from '../../src/dodeca/render/meshes';
import type { DodecaId } from '../../src/dodeca/ids';
const id = process.argv[2] as DodecaId;
let t = Date.now();
const lap = () => { const d = Date.now() - t; t = Date.now(); return `${d}ms`; };
const m = dodecaModel(id);
console.log(id, lap(), 'surface', m.surface, 'inside', m.pieces.length - m.surface, 'kinds', m.kinds.map((k) => `${k.at.length}x f${k.faces.length} c${k.cuts.length} v${k.volume.toFixed(3)} l${k.lumps}`).join(' | '));
const s = DodecaState.solved(m);
console.log('free', s.freeGrips().length, 'of', m.grips.length, 'solved', s.isSolved(), lap());
console.log('stops', s.stops(0, 1).map((x) => `${x.label} ${((x.angle * 180) / Math.PI).toFixed(2)}`).join(', '), lap());
const solids = solidsOf(await loadManifoldKernel(), m);
console.log('solids', lap(), solids.map((x) => `${x.positions.length / 9}t ${x.stickers.length}s v${x.volume.toFixed(4)}`).join(' | '));
