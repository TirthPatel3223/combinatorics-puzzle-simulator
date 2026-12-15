/**
 * Generates public/favicons/lanlan-sunflower-cube.svg from the solved 3D CSG model.
 *
 *   npx vitest run -c tools/sunflower/vitest.config.ts favicon
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SHAPES } from '../../src/sunflower/pieces';
import { buildShapeCsg } from '../../src/sunflower/render/csg';
import { buildPieceVisuals, pieceQuaternion } from '../../src/sunflower/render/meshes';
import { SunflowerModel, SunflowerState } from '../../src/sunflower/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates lanlan-sunflower-cube solved-corner favicon SVG', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const assets = buildPieceVisuals(built);
  const st = SunflowerState.solved(new SunflowerModel());
  assets.visuals.forEach((v, i) => pieceQuaternion(st.matrix(i), v.group.quaternion));

  const svg = renderCornerFaviconSvg(
    assets.root,
    'LanLan Sunflower Cube',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 28 },
    'lanlan-sunflower-cube solved corner',
  );
  mkdirSync('public/favicons', { recursive: true });
  writeFileSync('public/favicons/lanlan-sunflower-cube.svg', svg, 'utf-8');
  assets.dispose();
});
