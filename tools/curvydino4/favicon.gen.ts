/**
 * Generates public/favicons/aj-4x4-curvy-dinominx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/curvydino4/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/curvydino4/config';
import { buildShapes } from '../../src/curvydino4/render/csg';
import { buildVisuals } from '../../src/curvydino4/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', async () => {
  const { root } = buildVisuals(buildShapes(await loadManifoldKernel()));
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'AJ 4x4 Curvy Dinominx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'aj-4x4-curvy-dinominx solved corner',
  );
  writeFileSync('public/favicons/aj-4x4-curvy-dinominx.svg', svg, 'utf-8');
});
