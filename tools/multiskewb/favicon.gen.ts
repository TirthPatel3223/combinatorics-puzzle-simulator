/**
 * Generates public/favicons/yuxin-multi-skewb-cube.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/multiskewb/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/multiskewb/config';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/multiskewb/render/meshes';
import { MultiSkewbState } from '../../src/multiskewb/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = MultiSkewbState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion));
  root.scale.setScalar(SCENE_SCALE);
  // the rasteriser draws both sides of a mesh, which the lining must not
  root.getObjectByName('liner')!.removeFromParent();

  const svg = renderCornerFaviconSvg(
    root,
    'YuXin Multi-Skewb Cube',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'yuxin-multi-skewb-cube solved corner',
  );
  writeFileSync('public/favicons/yuxin-multi-skewb-cube.svg', svg, 'utf-8');
});
