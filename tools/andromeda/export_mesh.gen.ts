/**
 * Writes the app's own sticker meshes, placed on the solved cube, for tools/andromeda/layover.py.
 *
 *   npx vitest run -c tools/andromeda/vitest.config.ts export_mesh
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUBE_ROTATIONS } from '../../src/andromeda/geometry';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { buildShapeGeometry, defaultCsgOptions } from '../../src/andromeda/render/csg';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';

it('export meshes', async () => {
  const wasm = await loadManifoldKernel();
  const geos = SHAPES.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
  const stickers = PIECES.flatMap((p) => {
    const m = CUBE_ROTATIONS[p.home];
    return geos[p.shape].stickers.map((s) => {
      const face = p.stickers[SHAPES[p.shape].faces.indexOf(s.face)].color;
      const verts: number[][] = [];
      for (let i = 0; i < s.positions.length; i += 3) verts.push([...mat3Vec(m, [s.positions[i], s.positions[i + 1], s.positions[i + 2]] as Vec3)]);
      const tris: number[][] = [];
      for (let i = 0; i < s.indices.length; i += 3) tris.push([s.indices[i], s.indices[i + 1], s.indices[i + 2]]);
      return { face, kind: SHAPES[p.shape].kind, verts, tris };
    });
  });
  mkdirSync('fit-out/andromeda', { recursive: true });
  writeFileSync('fit-out/andromeda/stickers.json', JSON.stringify(stickers));
  const tris = geos.map((g) => g.body.indices.length / 3);
  console.log('stickers', stickers.length, 'body triangles per shape', tris.join(' '), 'total drawn', PIECES.reduce((n, p) => n + tris[p.shape], 0));
});
