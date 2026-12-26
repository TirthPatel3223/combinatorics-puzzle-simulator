/**
 * Generates public/favicons/xj-tutt-starminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/tuttstarminx/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { buildVisuals } from '../../src/tuttstarminx/render/meshes';
import { STARMINX_VIEWS } from '../../src/tuttstarminx/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', () => {
  const svg = renderCornerFaviconSvg(buildVisuals().root, 'XJ Tutt-Starminx', STARMINX_VIEWS.corner, 'xj-tutt-starminx solved corner');
  writeFileSync('public/favicons/xj-tutt-starminx.svg', svg, 'utf-8');
});
