/** npx vite-node tools/crazyminx/pieces.gen.ts <id>: the kinds of pieces, how many, and which cuts they lie in. */
import { dodecaModel } from '../../src/dodeca/model';
for (const id of process.argv.slice(2)) {
  const t = Date.now();
  const m = dodecaModel(id as never);
  console.log(id, m.pieces.length, 'pieces', m.surface, 'on the surface', Date.now() - t, 'ms');
  m.kinds.forEach((k, i) => console.log(' ', String.fromCharCode(65 + i), k.at.length, 'faces', k.faces.length, 'in', k.inside.map((c) => m.caps[c].id).join(' ') || '-', 'cuts', k.cuts.length, 'lumps', k.lumps, 'vol', k.volume.toFixed(4)));
}
