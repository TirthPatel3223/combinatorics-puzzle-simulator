import { beforeAll, describe, expect, it } from 'vitest';
import type { ManifoldToplevel } from 'manifold-3d';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildModel } from '../../src/dreidel/pieces';
import { buildShape, buildShapeSolid } from '../../src/dreidel/render/csg';

const model = buildModel();
let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

describe('Dreidel bodies and stickers', () => {
  it('builds every shape as one watertight rounded solid with its stickers', () => {
    let total = 0;
    for (const shape of model.shapes) {
      const t0 = performance.now();
      const solid = buildShapeSolid(wasm, shape);
      const parts = solid.decompose();
      const vol = solid.volume();
      const count = model.pieces.filter((p) => p.shape === shape.index).length;
      total += vol * count;
      console.log(shape.index, shape.kind, shape.signature, 'faces', shape.stickerFaces.join(''), 'x', count, 'vol', vol.toFixed(4), 'components', parts.length, (performance.now() - t0).toFixed(0), 'ms');
      expect(parts.length).toBe(1);
      parts.forEach((p) => p.delete());
      solid.delete();
      const built = buildShape(wasm, shape);
      expect(built.stickers.length).toBe(shape.stickerFaces.length);
      for (const s of built.stickers) expect(s.indices.length).toBeGreaterThan(8);
    }
    // the pieces tile the cube (8 units^3) apart from the gaps and rounded edges
    console.log('total volume', total.toFixed(4));
    expect(total).toBeGreaterThan(7.2);
    expect(total).toBeLessThan(8);
  }, 120000);
});
