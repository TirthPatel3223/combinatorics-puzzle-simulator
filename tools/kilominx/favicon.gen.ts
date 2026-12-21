/**
 * Generates public/favicons/kilominx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/kilominx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/kilominx/config';
import { buildShapes } from '../../src/kilominx/render/csg';
import { buildVisuals } from '../../src/kilominx/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', async () => {
  const { root } = buildVisuals(buildShapes(await loadManifoldKernel()));
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Kilominx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'kilominx solved corner',
  );
  writeFileSync('public/favicons/kilominx.svg', svg, 'utf-8');
});
