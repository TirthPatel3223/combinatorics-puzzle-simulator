/**
 * Generates public/favicons/gigaminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/gigaminx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/gigaminx/config';
import { buildVisuals } from '../../src/gigaminx/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Gigaminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'gigaminx solved corner',
  );
  writeFileSync('public/favicons/gigaminx.svg', svg, 'utf-8');
});
