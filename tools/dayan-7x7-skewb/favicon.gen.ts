/**
 * Generates public/favicons/dayan-7x7-skewb.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/dayan7skewb/config';
import { buildVisuals } from '../../src/dayan7skewb/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'DaYan 7x7 Skewb',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 30 },
    'dayan-7x7-skewb solved corner',
  );
  writeFileSync('public/favicons/dayan-7x7-skewb.svg', svg, 'utf-8');
});
