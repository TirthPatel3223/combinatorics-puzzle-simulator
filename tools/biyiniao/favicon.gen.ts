/**
 * Generates public/favicons/dayan-biyiniao.svg using the solved 3D CSG model.
 *
 *   npx vitest run -c tools/biyiniao/vitest.config.ts favicon
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SHAPES } from '../../src/biyiniao/pieces';
import { buildPieceVisuals, buildShapeCsg, pieceQuaternion } from '../../src/biyiniao/render/meshes';
import { BiYiNiaoModel, BiYiNiaoState } from '../../src/biyiniao/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates dayan-biyiniao solved-corner favicon SVG', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const assets = buildPieceVisuals(built);
  const st = BiYiNiaoState.solved(new BiYiNiaoModel());
  assets.visuals.forEach((v, i) => pieceQuaternion(st.matrix(i), v.group.quaternion));

  const svg = renderCornerFaviconSvg(
    assets.root,
    'DaYan BiYiNiao',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 28 },
    'dayan-biyiniao solved corner',
  );
  mkdirSync('public/favicons', { recursive: true });
  writeFileSync('public/favicons/dayan-biyiniao.svg', svg, 'utf-8');
  assets.dispose();
});
