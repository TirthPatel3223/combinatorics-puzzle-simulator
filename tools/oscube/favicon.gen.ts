/**
 * Generates public/favicons/os-cube.svg from the 3D model, one turn from solved so that some tiles stand out.
 *
 *   npx vitest run -c tools/oscube/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { parseSequence } from '../../src/oscube/notation';
import { buildVisuals, placeAll } from '../../src/oscube/render/meshes';
import { OsCubeState } from '../../src/oscube/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the favicon', () => {
  const state = OsCubeState.solved();
  const visuals = buildVisuals(state.poles);
  for (const m of parseSequence("R' F'")) state.apply(m);
  placeAll(visuals, state);
  const svg = renderCornerFaviconSvg(visuals.root, 'OS Cube', { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 40, elevation: 30 }, "os-cube after R' F'");
  writeFileSync('public/favicons/os-cube.svg', svg, 'utf-8');
});
