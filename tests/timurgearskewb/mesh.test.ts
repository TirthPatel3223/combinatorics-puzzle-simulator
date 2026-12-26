import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type PieceMesh, buildPieceMeshes } from '../../src/timurgearskewb/render/solids';
import { PIECES } from '../../src/timurgearskewb/pieces';

let meshes: PieceMesh[];

beforeAll(async () => {
  const wasm = await loadManifoldKernel();
  const t = performance.now();
  meshes = buildPieceMeshes(wasm);
  console.log('built in', Math.round(performance.now() - t), 'ms');
}, 120000);

describe('meshes', () => {
  it('builds all 14 pieces with their stickers', () => {
    expect(meshes).toHaveLength(14);
    meshes.forEach((m, i) => {
      const want = PIECES[i].stickers.filter((s) => !s.onGear).length;
      expect(m.stickers.length, `piece ${i} stickers`).toBe(want);
      expect(m.body.indices.length).toBeGreaterThan(0);
      if (PIECES[i].gear >= 0) expect(m.gear!.stickers).toHaveLength(3);
    });
  });
});
