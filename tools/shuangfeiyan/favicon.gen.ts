/**
 * Generates public/favicons/dayan-shuangfeiyan.svg using the solved 3D CSG model.
 *
 *   npx vitest run -c tools/shuangfeiyan/vitest.config.ts favicon
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { SHAPES } from '../../src/shuangfeiyan/pieces';
import { buildShapeCsg } from '../../src/shuangfeiyan/render/csg';
import { buildPieceVisuals, pieceQuaternion } from '../../src/shuangfeiyan/render/meshes';
import { ShuangFeiYanModel, ShuangFeiYanState } from '../../src/shuangfeiyan/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates dayan-shuangfeiyan solved-corner favicon SVG', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  const assets = buildPieceVisuals(built);
  const st = ShuangFeiYanState.solved(new ShuangFeiYanModel());
  assets.visuals.forEach((v, i) => pieceQuaternion(st.matrix(i), v.group.quaternion));

  const svg = renderCornerFaviconSvg(
    assets.root,
    'DaYan ShuangFeiYan',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 28 },
    'dayan-shuangfeiyan solved corner',
  );
  mkdirSync('public/favicons', { recursive: true });
  writeFileSync('public/favicons/dayan-shuangfeiyan.svg', svg, 'utf-8');
  assets.dispose();
});
