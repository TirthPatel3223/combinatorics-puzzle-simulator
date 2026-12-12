/**
 * Exports full 3D scene meshes (bodies + stickers) in solved, vertex-midway (UFR-),
 * edge-jumble (UF+), and thorn-scrambled (UFR- DF UFR+) poses for perspective_check.py.
 *
 *   npx vitest run -c tools/flowercopter/vitest.config.ts export_scene
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Mat3, type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_COLORS } from '../../src/flowercopter/config';
import { FACE_NAMES } from '../../src/flowercopter/geometry';
import { parseSequence, resolveMove } from '../../src/flowercopter/notation';
import { PIECES, SHAPES } from '../../src/flowercopter/pieces';
import { buildShapeCsg } from '../../src/flowercopter/render/csg';
import { FlowerCopterModel, FlowerCopterState } from '../../src/flowercopter/state';

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

function hexToBgr(hex: number): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [b, g, r];
}

it('exports solved and jumbled 3D scenes for perspective verification', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const model = new FlowerCopterModel();

  const exportPose = (state: FlowerCopterState) => {
    const verts: number[] = [];
    const tris: number[] = [];
    const colors: number[] = [];
    let base = 0;

    for (let i = 0; i < PIECES.length; i++) {
      const p = PIECES[i];
      const sh = built[p.shape];
      const m: Mat3 = state.matrix(i);

      // Body triangles (dark charcoal)
      const bp = sh.body.positions;
      const bi = sh.body.indices;
      for (let k = 0; k < bp.length; k += 3) {
        const v = mat3Vec(m, [bp[k], bp[k + 1], bp[k + 2]] as Vec3);
        verts.push(v[0], v[1], v[2]);
      }
      for (let k = 0; k < bi.length; k += 3) {
        tris.push(base + bi[k], base + bi[k + 1], base + bi[k + 2]);
        colors.push(28, 30, 34, 0);
      }
      base += bp.length / 3;

      // Sticker triangles
      sh.stickers.forEach((st, idx) => {
        const fname = FACE_NAMES[p.colors[idx]];
        const [b, g, r] = hexToBgr(FACE_COLORS[fname]);
        for (let k = 0; k < st.positions.length; k += 3) {
          const v = mat3Vec(m, [st.positions[k], st.positions[k + 1], st.positions[k + 2]] as Vec3);
          verts.push(v[0], v[1], v[2]);
        }
        for (let k = 0; k < st.indices.length; k += 3) {
          tris.push(base + st.indices[k], base + st.indices[k + 1], base + st.indices[k + 2]);
          colors.push(b, g, r, 1);
        }
        base += st.positions.length / 3;
      });
    }
    return { verts, tris, colors };
  };

  const applySeq = (seq: string) => {
    const st = FlowerCopterState.solved(model);
    for (const mv of parseSequence(seq)) {
      const t = resolveMove(st, mv);
      if (!t) throw new Error(`Blocked in export_scene: ${seq}`);
      st.apply(t, false);
    }
    return st;
  };

  const poses = {
    solved: exportPose(FlowerCopterState.solved(model)),
    ufr_60: exportPose(applySeq('UFR-')),
    uf_jumble: exportPose(applySeq('UF+')),
    thorn: exportPose(applySeq('UFR- DF UFR+')),
  };

  mkdirSync('fit-out/flowercopter', { recursive: true });
  writeFileSync('fit-out/flowercopter/poses.json', JSON.stringify(poses));
  console.log('exported poses:', Object.keys(poses));
});
