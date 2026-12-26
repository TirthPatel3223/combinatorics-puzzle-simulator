/**
 * Generates public/favicons/pyraminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/pyraminx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/pyraminx/config';
import { buildVisuals } from '../../src/pyraminx/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Pyraminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 60, elevation: 12 },
    'pyraminx solved, two faces',
  );
  writeFileSync('public/favicons/pyraminx.svg', svg, 'utf-8');
});
