import { writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { Model } from '../../src/cubemods/model';
import { buildPieces } from '../../src/cubemods/render/csg';
import { stickerOutlines } from '../../src/cubemods/render/outline';
import { specOf } from '../../src/cubemods/specs';
it('slow', async () => {
  const wasm = await Module(); wasm.setup(); const out: string[] = [];
  for (const [id, pick] of [['limcube-crucis-cube-v1', [0, 1, 2, 3, 6, 10, 20, 30]], ['qiyi-six-spot-cube', [0, 1, 2, 6, 7, 10, 12, 14]]] as const) {
    const m = new Model(specOf(id));
    for (const i of pick) {
      const p = m.pieces[i]; if (!p) continue;
      const t = [performance.now()]; const b = buildPieces(wasm, m, [p]); t.push(performance.now()); buildPieces(wasm, m, [p], false); t.push(performance.now());
      for (const f of p.faces) stickerOutlines(wasm, m, p, f); t.push(performance.now());
      out.push(`${id} ${i} faces ${p.faces} hidden ${!!p.hidden} spots ${p.spots.length} all ${Math.round(t[1] - t[0])} without rounding ${Math.round(t[2] - t[1])} outlines ${Math.round(t[3] - t[2])} tris ${b[0].stickersFrom / 3}+${(b[0].indices.length - b[0].stickersFrom) / 3}`);
    }
  }
  writeFileSync('fit-out/cubemods/slow.txt', out.join('\n') + '\n');
});
