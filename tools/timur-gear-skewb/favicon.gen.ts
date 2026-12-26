/**
 * Generates public/favicons/timur-gear-skewb.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/timur-gear-skewb/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SCENE_SCALE } from '../../src/timurgearskewb/config';
import { buildVisuals } from '../../src/timurgearskewb/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const { root } = buildVisuals(wasm);
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Timur Gear Skewb',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'timur-gear-skewb solved corner',
  );
  writeFileSync('public/favicons/timur-gear-skewb.svg', svg, 'utf-8');
});
