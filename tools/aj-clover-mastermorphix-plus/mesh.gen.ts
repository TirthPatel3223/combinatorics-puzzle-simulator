/** Builds every shape's body and stickers headlessly and prints counts and timings. */
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SHAPES } from '../../src/ajmorphix/pieces';
import { buildCoreSolid, buildShapeCsg } from '../../src/ajmorphix/render/csg';

it('builds the meshes', async () => {
  const wasm = await loadManifoldKernel();
  let t0 = Date.now();
  buildCoreSolid(wasm);
  console.log('core', Date.now() - t0, 'ms');
  for (let i = 0; i < SHAPES.length; i++) {
    t0 = Date.now();
    const s = buildShapeCsg(wasm, i);
    console.log(
      `${SHAPES[i].name}: body tris ${s.body.indices.length / 3}, stickers ${s.stickers.length}/${SHAPES[i].faces.length} (${s.stickers.map((x) => x.indices.length / 3).join(',')}) ${Date.now() - t0} ms`,
    );
  }
}, 600000);
