/**
 * Generates public/favicons/cto.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/cto/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/cto/config';
import { buildVisuals } from '../../src/cto/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const svg = renderCornerFaviconSvg(
    root,
    'Corner-Turning Octahedron',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 24, elevation: 18 },
    'corner-turning octahedron solved, corner view',
  );
  writeFileSync('public/favicons/cto.svg', svg, 'utf-8');
});
