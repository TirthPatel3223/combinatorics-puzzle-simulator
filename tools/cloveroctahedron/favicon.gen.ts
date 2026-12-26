/**
 * Writes public/favicons/verypuzzle-clover-octahedron.svg from the app's own meshes (solved, corner view).
 *
 *   npx vitest run -c tools/cloveroctahedron/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { buildShapeCsg } from '../../src/cloveroctahedron/render/csg';
import { buildPieceVisuals, pieceQuaternion } from '../../src/cloveroctahedron/render/meshes';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('writes the favicon', async () => {
  const wasm = await loadManifoldKernel();
  const assets = buildPieceVisuals(SHAPES.map((_, i) => buildShapeCsg(wasm, i)));
  assets.visuals.forEach((v, i) => pieceQuaternion(PIECES[i].orientation, v.group.quaternion));
  const svg = renderCornerFaviconSvg(
    assets.root,
    'VeryPuzzle Clover Octahedron',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 24, elevation: 18 },
    'verypuzzle-clover-octahedron solved corner view',
  );
  writeFileSync('public/favicons/verypuzzle-clover-octahedron.svg', svg, 'utf-8');
  assets.dispose();
}, 600_000);
