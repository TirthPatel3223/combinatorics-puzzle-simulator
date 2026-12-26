/**
 * Writes public/favicons/clover-octahedron-fragmentation.svg from the app's own meshes (solved, corner view).
 *
 *   npx vitest run -c tools/cloveroct/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES, SHAPES } from '../../src/cloveroct/pieces';
import { buildShapeCsg } from '../../src/cloveroct/render/csg';
import { buildPieceVisuals, pieceQuaternion } from '../../src/cloveroct/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('writes the favicon', async () => {
  const wasm = await loadManifoldKernel();
  const assets = buildPieceVisuals(SHAPES.map((_, i) => buildShapeCsg(wasm, i)));
  assets.visuals.forEach((v, i) => pieceQuaternion(PIECES[i].orientation, v.group.quaternion));
  const svg = renderCornerFaviconSvg(
    assets.root,
    'VeryPuzzle Clover Octahedron Fragmentation',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 24, elevation: 18 },
    'clover-octahedron-fragmentation solved corner view',
  );
  writeFileSync('public/favicons/clover-octahedron-fragmentation.svg', svg, 'utf-8');
  assets.dispose();
}, 600_000);
