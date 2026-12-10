/**
 * Generates public/favicons/mf8-elite-skewb-cube.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/elite-skewb/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/eliteskewb/config';
import { buildVisuals } from '../../src/eliteskewb/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'MF8 Elite Skewb Cube',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'mf8-elite-skewb-cube solved corner',
  );
  writeFileSync('public/favicons/mf8-elite-skewb-cube.svg', svg, 'utf-8');
});
