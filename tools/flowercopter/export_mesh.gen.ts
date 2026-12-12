/**
 * Exports the app's real CSG sticker meshes on a solved LanLan Flower Copter for
 * tools/flowercopter/layover.py and verifies watertight single-component bodies.
 *
 *   npx vitest run -c tools/flowercopter/vitest.config.ts export_mesh
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { CORE_RADIUS, LOOK, MM } from '../../src/flowercopter/config';
import { CUT_SPHERES, FACE_NAMES } from '../../src/flowercopter/geometry';
import { PIECES, SHAPES } from '../../src/flowercopter/pieces';
import { DEFAULT_FILLET, buildShapeCsg, buildShapeSolid } from '../../src/flowercopter/render/csg';
import { buildGenericShapeCsg } from '../../src/shuangfeiyan/render/csg';

function serializeStickers(built: readonly { stickers: readonly { positions: Float32Array; indices: Uint32Array }[] }[]) {
  return PIECES.flatMap((p) => {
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
}

it('exports CSG stickers and verifies watertight single-component bodies', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));

  for (let i = 0; i < SHAPES.length; i++) {
    const s = buildShapeSolid(wasm, i);
    const parts = s.decompose();
    const vol = s.volume();
    console.log(
      `shape[${i}] ${SHAPES[i].name}: parts=${parts.length}, vol=${vol.toFixed(6)}, stickers=${built[i].stickers.length}`,
    );
    expect(parts.length).toBe(1);
    expect(vol).toBeGreaterThan(0);
    for (const st of built[i].stickers) {
      const nv = st.positions.length / 3;
      const nt = st.indices.length / 3;
      expect(nv).toBeGreaterThan(6);
      expect(nt).toBeGreaterThan(4);
    }
    parts.forEach((p) => p.delete());
    s.delete();
  }

  const stickers = serializeStickers(built);
  expect(stickers.length).toBe(120);
  mkdirSync('fit-out/flowercopter', { recursive: true });
  writeFileSync('fit-out/flowercopter/stickers.json', JSON.stringify(stickers));
  console.log('exported stickers:', stickers.length);
});

it('exports perturbed control stickers for layover discrimination check', async () => {
  const wasm = await loadManifoldKernel();
  const wrongSpheres = CUT_SPHERES.map((sp, idx) =>
    idx < 12 ? { ...sp, radius: sp.radius * 0.945 } : sp,
  );
  const built = SHAPES.map((shape) =>
    buildGenericShapeCsg(wasm, shape, wrongSpheres, CORE_RADIUS, LOOK, DEFAULT_FILLET, MM),
  );
  const stickers = serializeStickers(built);
  expect(stickers.length).toBe(120);
  mkdirSync('fit-out/flowercopter', { recursive: true });
  writeFileSync('fit-out/flowercopter/wrong.json', JSON.stringify(stickers));
});
