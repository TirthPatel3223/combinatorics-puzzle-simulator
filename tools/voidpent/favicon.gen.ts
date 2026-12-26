/**
 * Generates public/favicons/mf8-void-megaminx-pentultimate.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/voidpent/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildBodies, buildVisuals } from '../../src/voidpent/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const { root } = buildVisuals(buildBodies(await loadManifoldKernel()));
  const deg = (r: number) => (r * 180) / Math.PI;
  const svg = renderCornerFaviconSvg(
    root,
    'MF8 Void Megaminx Pentultimate',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
    'mf8-void-megaminx-pentultimate solved corner',
  );
  writeFileSync('public/favicons/mf8-void-megaminx-pentultimate.svg', svg, 'utf-8');
});
