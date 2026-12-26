/**
 * Generates public/favicons/master-pyraminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/master-pyraminx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/masterpyraminx/config';
import { buildVisuals } from '../../src/masterpyraminx/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Master Pyraminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 60, elevation: 12 },
    'master pyraminx solved, two faces',
  );
  writeFileSync('public/favicons/master-pyraminx.svg', svg, 'utf-8');
});
