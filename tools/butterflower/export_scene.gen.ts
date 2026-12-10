/**
 * Exports full 3D body + sticker triangle meshes of the LanLan Butterflower Cube
 * at key poses (solved, UF 90 deg mid-turn, UFR 120 deg + BL 180 deg) for
 * 3D perspective & post-move photo overlay checks in `tools/butterflower/perspective_check.py`.
 *
 *   npx vitest run -c tools/butterflower/vitest.config.ts export_scene
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Mat3, type Vec3, mat3Mul, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { rotationByAngle } from '../../src/curvy/orient';
import { FACE_COLORS, LOOK } from '../../src/butterflower/config';
import { AXES, AXIS_NAMES, FACE_NAMES } from '../../src/butterflower/geometry';
import { playSequence } from '../../src/butterflower/scramble';
import { ButterflowerModel, ButterflowerState } from '../../src/butterflower/state';
import { PIECES, SHAPES } from '../../src/butterflower/pieces';
import { buildShapeCsg } from '../../src/butterflower/render/csg';

const FACE_BGR: readonly [number, number, number][] = FACE_NAMES.map((f) => {
  const hex = FACE_COLORS[f];
  return [hex & 0xff, (hex >> 8) & 0xff, (hex >> 16) & 0xff];
});

interface ExportMesh {
  verts: number[];
  tris: number[];
  colors: number[][];
}

function serializePose(
  built: ReturnType<typeof buildShapeCsg>[],
  mats: readonly Mat3[],
): ExportMesh {
  const verts: number[] = [];
  const tris: number[] = [];
  const colors: number[][] = [];
  const bodyHex = LOOK.plasticColor;
  const bodyBgr = [bodyHex & 0xff, (bodyHex >> 8) & 0xff, (bodyHex >> 16) & 0xff];

  const append = (pos: Float32Array, idx: Uint32Array, m: Mat3, bgr: number[], isSticker: number) => {
    const base = verts.length / 3;
    for (let i = 0; i < pos.length; i += 3) {
      const p = mat3Vec(m, [pos[i], pos[i + 1], pos[i + 2]] as Vec3);
      verts.push(p[0], p[1], p[2]);
    }
    for (let i = 0; i < idx.length; i += 3) {
      tris.push(base + idx[i], base + idx[i + 1], base + idx[i + 2]);
      colors.push([...bgr, isSticker]);
    }
  };

  for (let i = 0; i < PIECES.length; i++) {
    const p = PIECES[i];
    const m = mats[i];
    const shape = built[p.shape];
    append(shape.body.positions, shape.body.indices, m, bodyBgr, 0);
    shape.stickers.forEach((s, k) => {
      append(s.positions, s.indices, m, [...FACE_BGR[p.colors[k]]], 1);
    });
  }
  return { verts, tris, colors };
}

it('exports 3D solved, mid-turn, and post-move poses for perspective layover', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const model = new ButterflowerModel();

  const solved = ButterflowerState.solved(model);
  const solvedMats = PIECES.map((_, i) => solved.matrix(i));

  // DL -90 deg mid-turn matching pc_2_crop.jpg (Yellow Left, Orange Right)
  const dlIdx = AXIS_NAMES.indexOf('DL');
  const r90 = rotationByAngle(AXES[dlIdx], -Math.PI / 2);
  const dlMembers = new Set(solved.members(dlIdx));
  const dl90Mats = PIECES.map((_, i) => (dlMembers.has(i) ? mat3Mul(r90, solved.matrix(i)) : solved.matrix(i)));

  // Post-move PuzzleMad 16 pose in Western BOY frame:
  // In puzzlemad_7/16, Front-Left=White(U), Front-Right=Red(R), Top=Blue(B), Back-Left=Orange(L):
  // Corner shared by U, R, B is UBR; rotating U->B->R is CW looking at UBR (step 1).
  // Plus 180 deg flip on BL (between Blue Top and Orange Back-Left).
  const pm16 = ButterflowerState.solved(model);
  for (const t of playSequence(model, 'UBR BL')) pm16.apply(t);
  const pm16Mats = PIECES.map((_, i) => pm16.matrix(i));

  mkdirSync('fit-out/butterflower', { recursive: true });
  writeFileSync(
    'fit-out/butterflower/poses.json',
    JSON.stringify({
      solved: serializePose(built, solvedMats),
      uf_90: serializePose(built, dl90Mats),
      pm_post: serializePose(built, pm16Mats),
    }),
  );
  console.log('exported 3D poses: solved, dl_90, pm_post');
});
