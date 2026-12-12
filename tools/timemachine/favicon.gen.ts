/**
 * Generates public/favicons/time-machine.svg from the solved 3D model (a corner view, wheels and all).
 *
 *   npx vitest run -c tools/timemachine/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/timemachine/config';
import { buildVisuals, placeAll } from '../../src/timemachine/render/meshes';
import { TimeMachineState } from '../../src/timemachine/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', () => {
  const { root, visuals } = buildVisuals();
  placeAll(visuals, TimeMachineState.solved());
  root.scale.setScalar(SCENE_SCALE);

  const svg = renderCornerFaviconSvg(
    root,
    '2×2 Time Machine',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 28 },
    'time-machine solved corner',
  );
  writeFileSync('public/favicons/time-machine.svg', svg, 'utf-8');
});
