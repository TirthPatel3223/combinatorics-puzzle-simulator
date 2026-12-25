/**
 * Writes the app's own solved meshes (body and stickers, world coordinates, in units of the face
 * distance) for layover.py.
 *
 *   npx vitest run -c tools/sunfamily/big-dipper/vitest.config.ts export
 *
 * With BIG_DIPPER_DEPTH set, builds the model with that CUT_DEPTH instead and writes meshes_<depth>.json:
 * a deliberately wrong model for the layover to tell apart.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it, vi } from 'vitest';
import { loadManifoldKernel } from '../../../src/render/manifold';
import { buildVisuals, orient } from '../../../src/sunfamily/render/meshes';
import { BIG_DIPPER } from '../../../src/sunfamily/specs/big-dipper';
import { SunState, createModel } from '../../../src/sunfamily/state';
import { SHAPES } from '../../../src/sunfamily/pieces';

vi.mock('../../../src/sunminx/config', async (original) => {
  const real = await original<typeof import('../../../src/sunminx/config')>();
  return { ...real, CUT_DEPTH: Number(process.env.BIG_DIPPER_DEPTH ?? real.CUT_DEPTH) };
});

it('exports the solved meshes', async () => {
  const model = createModel(BIG_DIPPER);
  const visuals = buildVisuals(await loadManifoldKernel(), model);
  const state = SunState.solved(model);
  const unit = model.geometry.faces.reduce((s, f) => s + f.distance, 0) / 12;
  const v = new THREE.Vector3();
  const meshes: { piece: number; kind: string; face: string | null; points: number[]; index: number[] }[] = [];
  visuals.pieces.forEach((piece, id) => {
    orient(piece.group, state.pose(id));
    piece.group.updateMatrixWorld(true);
    piece.group.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      const points: number[] = [];
      for (let k = 0; k < pos.count; k++) {
        v.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld).divideScalar(unit);
        points.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4));
      }
      meshes.push({
        piece: id,
        kind: SHAPES[model.pieces[id].shape].kind,
        face: i === 0 ? null : BIG_DIPPER.faces[model.pieces[id].colors[i - 1]].name,
        points,
        index: Array.from(mesh.geometry.getIndex()!.array),
      });
    });
  });
  mkdirSync('fit-out/sunfamily/big-dipper', { recursive: true });
  const suffix = process.env.BIG_DIPPER_DEPTH ? `_${process.env.BIG_DIPPER_DEPTH}` : '';
  writeFileSync(`fit-out/sunfamily/big-dipper/meshes${suffix}.json`, JSON.stringify(meshes));
});
