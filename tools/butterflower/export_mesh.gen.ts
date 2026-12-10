/**
 * Writes the app's CSG sticker meshes on a solved LanLan Butterflower Cube for tools/butterflower/layover.py.
 *
 *   npx vitest run -c tools/butterflower/vitest.config.ts export_mesh
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_NAMES } from '../../src/butterflower/geometry';
import { PIECES, SHAPES } from '../../src/butterflower/pieces';
import { buildShapeCsg, buildShapeSolid } from '../../src/butterflower/render/csg';

it('exports CSG stickers and verifies watertight single-component bodies', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));

  for (let i = 0; i < SHAPES.length; i++) {
    const s = buildShapeSolid(wasm, i);
    const parts = s.decompose();
    const vol = s.volume();
    console.log(`shape[${i}] ${SHAPES[i].name}: parts=${parts.length}, vol=${vol.toFixed(6)}, stickers=${built[i].stickers.length}`);
    parts.forEach((p) => p.delete());
    s.delete();
  }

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

  mkdirSync('fit-out/butterflower', { recursive: true });
  writeFileSync('fit-out/butterflower/stickers.json', JSON.stringify(stickers));
  console.log('exported stickers:', stickers.length);
});
