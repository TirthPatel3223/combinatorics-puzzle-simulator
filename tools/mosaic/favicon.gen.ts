/**
 * Generates public/favicons/lanlan-mosaic-cube.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/mosaic/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SCENE_SCALE } from '../../src/mosaic/config';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/mosaic/render/meshes';
import { MosaicState } from '../../src/mosaic/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = MosaicState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion));
  root.scale.setScalar(SCENE_SCALE);

  const svg = renderCornerFaviconSvg(
    root,
    "LanLan Mosaic Cube",
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'lanlan-mosaic-cube solved corner',
  );
  writeFileSync('public/favicons/lanlan-mosaic-cube.svg', svg, 'utf-8');
});
