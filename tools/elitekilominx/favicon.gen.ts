/**
 * Generates public/favicons/elite-kilominx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/elitekilominx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/elitekilominx/config';
import { buildShapes } from '../../src/elitekilominx/render/csg';
import { buildVisuals } from '../../src/elitekilominx/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', async () => {
  const { root } = buildVisuals(buildShapes(await loadManifoldKernel()));
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Elite Kilominx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'elite-kilominx solved corner',
  );
  writeFileSync('public/favicons/elite-kilominx.svg', svg, 'utf-8');
});
