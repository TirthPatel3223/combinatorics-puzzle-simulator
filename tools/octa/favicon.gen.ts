/** Generates public/favicons/mefferts-4d8.svg from the solved 3D model: npx vitest run -c tools/octa/vitest.config.ts favicon */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SCENE_SCALE } from '../../src/mefferts4d8/config';
import { buildVisuals } from '../../src/mefferts4d8/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved favicon', () => {
  const { root } = buildVisuals();
  root.scale.setScalar(SCENE_SCALE);
  const view = { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as [[number, number, number], [number, number, number], [number, number, number]], azimuth: 45, elevation: 35.26 };
  writeFileSync('public/favicons/mefferts-4d8.svg', renderCornerFaviconSvg(root, "Meffert's 4D8", view, 'mefferts-4d8 solved, a tip'), 'utf-8');
});
