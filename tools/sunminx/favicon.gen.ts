/**
 * Generates public/favicons/mf8-sunminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/sunminx/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildShapes, buildVisuals, orient } from '../../src/sunminx/render/meshes';
import { SunminxState } from '../../src/sunminx/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const visuals = buildVisuals(buildShapes(await loadManifoldKernel()));
  const state = SunminxState.solved();
  visuals.pieces.forEach((v, i) => orient(v.group, state.orientation(i)));
  const deg = (r: number) => (r * 180) / Math.PI;
  const svg = renderCornerFaviconSvg(
    visuals.root,
    'MF8 Sunminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
    'mf8-sunminx solved corner',
  );
  writeFileSync('public/favicons/mf8-sunminx.svg', svg, 'utf-8');
});
