/**
 * Writes public/favicons/aj-bauhinia-dodecahedron-ii.svg from the app's own meshes (solved, one face
 * towards the viewer).
 *
 *   npx vitest run -c tools/bauhinia2/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { buildShapeCsg } from '../../src/bauhinia2/render/csg';
import { buildPieceVisuals, pieceQuaternion } from '../../src/bauhinia2/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('writes the favicon', async () => {
  const wasm = await loadManifoldKernel();
  const assets = buildPieceVisuals(SHAPES.map((_, i) => buildShapeCsg(wasm, i)));
  assets.visuals.forEach((v, i) => pieceQuaternion(PIECES[i].orientation, v.group.quaternion));
  const svg = renderCornerFaviconSvg(
    assets.root,
    'AJ Bauhinia Dodecahedron II',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: (Math.asin(1.8944 / 2.384) * 180) / Math.PI },
    'aj-bauhinia-dodecahedron-ii solved corner view',
  );
  writeFileSync('public/favicons/aj-bauhinia-dodecahedron-ii.svg', svg, 'utf-8');
  assets.dispose();
}, 600_000);
