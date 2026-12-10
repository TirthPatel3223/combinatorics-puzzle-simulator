/**
 * Writes the app's CSG sticker meshes on a solved DaYan ShuangFeiYan Cube for tools/shuangfeiyan/layover.py.
 *
 *   npx vitest run -c tools/shuangfeiyan/vitest.config.ts export_mesh
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_NAMES } from '../../src/shuangfeiyan/geometry';
import { PIECES, SHAPES } from '../../src/shuangfeiyan/pieces';
import { buildShapeCsg } from '../../src/shuangfeiyan/render/csg';

it('exports CSG stickers and body counts', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const stickers = PIECES.flatMap((p) => {
    const m = p.orientation;
    return built[p.shape].stickers.map((s, idx) => {
      const face = FACE_NAMES[p.colors[idx]];
      const verts: number[][] = [];
      for (let i = 0; i < s.positions.length; i += 3) {
        verts.push([...mat3Vec(m, [s.positions[i], s.positions[i + 1], s.positions[i + 2]] as Vec3)]);
      }
      const tris: number[][] = [];
      for (let i = 0; i < s.indices.length; i += 3) {
        tris.push([s.indices[i], s.indices[i + 1], s.indices[i + 2]]);
      }
      return { face, shape: SHAPES[p.shape].name, verts, tris };
    });
  });
  mkdirSync('fit-out/shuangfeiyan', { recursive: true });
  writeFileSync('fit-out/shuangfeiyan/stickers.json', JSON.stringify(stickers));
  const tris = built.map((b) => b.body.indices.length / 3);
  console.log(
    'exported stickers:',
    stickers.length,
    'body tris per shape:',
    tris.join(' '),
    'total body tris:',
    PIECES.reduce((sum, p) => sum + tris[p.shape], 0),
  );
});
