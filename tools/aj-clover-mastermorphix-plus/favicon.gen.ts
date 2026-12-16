/**
 * Writes public/favicons/aj-clover-mastermorphix-plus.svg from the app's own meshes (solved, the
 * face-on view with one tetrahedron face towards the viewer).
 *
 *   npx vitest run -c tools/aj-clover-mastermorphix-plus/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildCoreSolid, buildShapeCsg } from '../../src/ajmorphix/render/csg';
import { PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import { type LoadedShapes, buildPieceVisuals, pieceQuaternion } from '../../src/ajmorphix/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);
const S6 = 1 / Math.sqrt(6);

it('writes the favicon', async () => {
  const wasm = await loadManifoldKernel();
  const loaded: LoadedShapes = { shapes: SHAPES.map((_, i) => buildShapeCsg(wasm, i)), core: buildCoreSolid(wasm) };
  const assets = buildPieceVisuals(loaded);
  assets.visuals.forEach((v, i) => pieceQuaternion(PIECES[i].orientation, v.group.quaternion));
  const root: THREE.Object3D = assets.root;
  const svg = renderCornerFaviconSvg(
    root,
    'AJ Clover Mastermorphix Plus',
    {
      rows: [
        [S2, S2, 0],
        [-S6, S6, 2 * S6],
        [S3, -S3, S3],
      ],
      azimuth: 0,
      elevation: 0,
    },
    'aj-clover-mastermorphix-plus solved face view',
  );
  writeFileSync('public/favicons/aj-clover-mastermorphix-plus.svg', svg, 'utf-8');
  assets.dispose();
}, 600_000);
