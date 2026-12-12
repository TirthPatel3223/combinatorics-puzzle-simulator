/**
 * Generates public/favicons/carls-bubbloid-4x4x5.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/bubbloid445/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SCENE_SCALE } from '../../src/bubbloid4x4x5/config';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/bubbloid4x4x5/render/meshes';
import { BubbloidState } from '../../src/bubbloid4x4x5/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = BubbloidState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion, v.group.position));
  root.scale.setScalar(SCENE_SCALE);

  const svg = renderCornerFaviconSvg(
    root,
    "Carl's Bubbloid 4×4×5",
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'carls-bubbloid-4x4x5 solved corner',
  );
  writeFileSync('public/favicons/carls-bubbloid-4x4x5.svg', svg, 'utf-8');
});
