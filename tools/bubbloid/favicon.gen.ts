/**
 * Generates public/favicons/carls-bubbloid-5x5x4.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/bubbloid/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SCENE_SCALE } from '../../src/bubbloid/config';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/bubbloid/render/meshes';
import { BubbloidState } from '../../src/bubbloid/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = BubbloidState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion, v.group.position));
  root.scale.setScalar(SCENE_SCALE);

  const svg = renderCornerFaviconSvg(
    root,
    "Carl's Bubbloid 5×5×4",
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'carls-bubbloid-5x5x4 solved corner',
  );
  writeFileSync('public/favicons/carls-bubbloid-5x5x4.svg', svg, 'utf-8');
});
