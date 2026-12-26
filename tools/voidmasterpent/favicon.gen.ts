/**
 * Generates public/favicons/mf8-void-master-pentultimate.svg from the solved 3D model, caps out.
 *
 *   npx vitest run -c tools/voidmasterpent/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { PUZZLE_INFO } from '../../src/voidmasterpent/config';
import { buildShapes, buildVisuals } from '../../src/voidmasterpent/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const { root, visuals } = buildVisuals(buildShapes(await loadManifoldKernel()));
  // The rasteriser takes one material per mesh and draws hidden groups: no caps, outer plastic only.
  for (const v of visuals) v.cap?.removeFromParent();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && Array.isArray(mesh.material)) {
      mesh.geometry.clearGroups();
      mesh.material = mesh.material[0];
    }
  });
  const deg = (r: number) => (r * 180) / Math.PI;
  const svg = renderCornerFaviconSvg(
    root,
    PUZZLE_INFO.name,
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
    'mf8-void-master-pentultimate solved corner',
  );
  writeFileSync('public/favicons/mf8-void-master-pentultimate.svg', svg, 'utf-8');
});
