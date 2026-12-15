/**
 * Exports the app's final rounded CSG meshes (stickers + shared shape bodies) on solved and
 * post-move states of the LanLan Sunflower Cube for orthographic and perspective layovers.
 *
 *   npx vitest run -c tools/sunflower/vitest.config.ts export_mesh
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Mat3, type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_NAMES } from '../../src/sunflower/geometry';
import { parseSequence, resolveMove } from '../../src/sunflower/notation';
import { PIECES, SHAPES } from '../../src/sunflower/pieces';
import { buildShapeCsg } from '../../src/sunflower/render/csg';
import { SunflowerModel, SunflowerState } from '../../src/sunflower/state';

function exportStickers(built: ReturnType<typeof buildShapeCsg>[], matrices: readonly Mat3[]) {
  return PIECES.flatMap((p, pid) => {
    const m = matrices[pid];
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
      return { piece: pid, face, shape: SHAPES[p.shape].name, verts, tris };
    });
  });
}

it('exports CSG stickers and body meshes', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const model = new SunflowerModel();
  const solved = SunflowerState.solved(model);

  const solvedMats = PIECES.map((_, i) => solved.matrix(i));
  const solvedStickers = exportStickers(built, solvedMats);

  // Shallow CCW turn UFR' (~62.8°) — matching single-cap turned state on top-front-right edge.
  const jumbled = SunflowerState.solved(model);
  jumbled.apply(resolveMove(jumbled, parseSequence("UFR'")[0])!);
  const jumbledMats = PIECES.map((_, i) => jumbled.matrix(i));
  const jumbledStickers = exportStickers(built, jumbledMats);

  const shapeBodies = built.map((b) => {
    const verts: number[][] = [];
    for (let i = 0; i < b.body.positions.length; i += 3) {
      verts.push([
        Number(b.body.positions[i].toFixed(5)),
        Number(b.body.positions[i + 1].toFixed(5)),
        Number(b.body.positions[i + 2].toFixed(5)),
      ]);
    }
    const tris: number[][] = [];
    for (let i = 0; i < b.body.indices.length; i += 3) {
      tris.push([b.body.indices[i], b.body.indices[i + 1], b.body.indices[i + 2]]);
    }
    return { verts, tris };
  });

  mkdirSync('fit-out/sunflower', { recursive: true });
  writeFileSync('fit-out/sunflower/stickers.json', JSON.stringify(solvedStickers));
  writeFileSync('fit-out/sunflower/stickers_jumbled.json', JSON.stringify(jumbledStickers));
  writeFileSync(
    'fit-out/sunflower/bodies.json',
    JSON.stringify({
      shapes: shapeBodies,
      pieceShapes: PIECES.map((p) => p.shape),
      solvedMats,
      jumbledMats,
    }),
  );

  const tris = built.map((b) => b.body.indices.length / 3);
  console.log('exported stickers:', solvedStickers.length, 'body tris per shape:', tris.join(' '));
});
