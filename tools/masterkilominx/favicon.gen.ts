/**
 * Generates public/favicons/master-kilominx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/masterkilominx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/masterkilominx/config';
import { buildShapes } from '../../src/masterkilominx/render/csg';
import { buildVisuals } from '../../src/masterkilominx/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', async () => {
  const { root } = buildVisuals(buildShapes(await loadManifoldKernel()));
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Master Kilominx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'master-kilominx solved corner',
  );
  writeFileSync('public/favicons/master-kilominx.svg', svg, 'utf-8');
});
