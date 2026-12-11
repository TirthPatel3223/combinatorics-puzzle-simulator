/**
 * Generates public/favicons/mf8-grilles-2.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/grilles2/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SCENE_SCALE } from '../../src/grilles2/config';
import { buildShapes, buildVisuals, groupPlacement } from '../../src/grilles2/render/meshes';
import { GrillesState } from '../../src/grilles2/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const { root, visuals } = buildVisuals(buildShapes(wasm));
  const state = GrillesState.solved();
  visuals.forEach((v, i) => groupPlacement(i, state.pose(i), v.group.quaternion));
  root.scale.setScalar(SCENE_SCALE);

  const svg = renderCornerFaviconSvg(
    root,
    'MF8 Grilles II',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'mf8-grilles-2 solved corner',
  );
  writeFileSync('public/favicons/mf8-grilles-2.svg', svg, 'utf-8');
});
