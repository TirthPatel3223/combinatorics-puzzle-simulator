/**
 * Writes the app's own sticker meshes, solved, to fit-out/multiskewb/stickers.json for the layover
 * check (layover.py).
 *
 *   npx vitest run -c tools/multiskewb/vitest.config.ts export
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/multiskewb/render/meshes';
import { MultiSkewbState } from '../../src/multiskewb/state';
import { loadManifoldKernel } from '../../src/render/manifold';

const OUT = 'fit-out/multiskewb';

it('exports the solved stickers', async () => {
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = MultiSkewbState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion));
  root.updateMatrixWorld(true);

  const stickers: object[] = [];
  const p = new THREE.Vector3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.name.startsWith('sticker-')) return;
    const [, layer] = mesh.name.split('-');
    const pos = mesh.geometry.getAttribute('position');
    const points = Array.from({ length: pos.count }, (_, i) =>
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).toArray(),
    );
    stickers.push({ layer, points, indices: Array.from(mesh.geometry.index!.array) });
  });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/stickers.json`, JSON.stringify(stickers));
});
