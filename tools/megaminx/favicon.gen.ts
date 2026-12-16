/**
 * Generates public/favicons/megaminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/megaminx/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/megaminx/config';
import { buildVisuals } from '../../src/megaminx/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Megaminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 },
    'megaminx solved corner',
  );
  writeFileSync('public/favicons/megaminx.svg', svg, 'utf-8');
});
