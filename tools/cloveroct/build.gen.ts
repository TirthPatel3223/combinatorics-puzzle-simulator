/** Builds every mesh and reports it. npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts build */
import { it } from 'vitest';
import { MM } from '../../src/cloveroct/config';
import { PIECES, SHAPES } from '../../src/cloveroct/pieces';
import { buildShapeCsg, buildShapeSolid } from '../../src/cloveroct/render/csg';
import { loadManifoldKernel } from '../../src/render/manifold';

it('build', async () => {
  const wasm = await loadManifoldKernel();
  let tris = 0;
  const start = performance.now();
  SHAPES.forEach((s, i) => {
    const t0 = performance.now();
    try {
      const b = buildShapeCsg(wasm, i);
      const ms = performance.now() - t0;
      tris += (b.body.indices.length + b.stickers.reduce((n, x) => n + x.indices.length, 0)) / 3 * PIECES.filter((p) => p.shape === i).length;
      const m = buildShapeSolid(wasm, i);
      const d = m.decompose();
      console.log(s.name.padEnd(9), `${ms.toFixed(0)} ms`, 'tris', b.body.indices.length / 3, 'parts', d.length, 'mm3', (m.volume() / MM ** 3).toFixed(0), 'stickers', b.stickers.map((x) => x.indices.length / 3).join('+'));
    } catch (e) {
      console.log(s.name, String(e));
    }
  });
  console.log('drawn triangles', tris, 'ms', Math.round(performance.now() - start));
}, 60_000);
