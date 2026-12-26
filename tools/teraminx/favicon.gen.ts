/**
 * Generates public/favicons/teraminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/teraminx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/teraminx/config';
import { buildVisuals } from '../../src/teraminx/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Teraminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'teraminx solved corner',
  );
  writeFileSync('public/favicons/teraminx.svg', svg, 'utf-8');
});
