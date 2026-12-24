/**
 * Generates public/favicons/kilominx-8x8.svg from the solved 3D model. The shared rasteriser reads plain
 * meshes, so every instance is first copied out as a mesh of its own colour.
 *
 *   npx vitest run -c tools/kilominx8/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { SCENE_SCALE } from '../../src/kilominx8/config';
import { buildShapes } from '../../src/kilominx8/render/csg';
import { Kilominx8Visuals } from '../../src/kilominx8/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', async () => {
  const shapes = buildShapes(await loadManifoldKernel());
  const root = new THREE.Group();
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  const colour = new THREE.Color();
  for (const { body, stickers } of new Kilominx8Visuals(shapes).kinds) {
    for (const mesh of [body, ...stickers]) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, colour);
        let material = materials.get(colour.getHex());
        if (!material) materials.set(colour.getHex(), (material = new THREE.MeshStandardMaterial({ color: colour.clone() })));
        const copy = new THREE.Mesh(mesh.geometry, material);
        mesh.getMatrixAt(i, copy.matrix);
        copy.matrix.decompose(copy.position, copy.quaternion, copy.scale);
        root.add(copy);
      }
    }
  }
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    '8×8 Kilominx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'kilominx-8x8 solved corner',
  );
  writeFileSync('public/favicons/kilominx-8x8.svg', svg, 'utf-8');
});
