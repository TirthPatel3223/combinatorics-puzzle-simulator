/**
 * Generates public/favicons/limcube-3x3-dreidel.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/dreidel/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { buildModel } from '../../src/dreidel/pieces';
import { buildShape } from '../../src/dreidel/render/csg';
import { buildPieceVisuals, pieceQuaternion } from '../../src/dreidel/render/meshes';
import { DreidelState } from '../../src/dreidel/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifoldKernel();
  const model = buildModel();
  // Sharp edges: at 64 px the rounding can't be seen.
  const built = model.shapes.map((s) => buildShape(wasm, s, null));
  const assets = buildPieceVisuals(model, built);
  const state = DreidelState.solved(model);
  const root = new THREE.Group();
  assets.visuals.forEach((v, i) => {
    pieceQuaternion(state.matrix(i), v.group.quaternion);
    root.add(v.group);
  });
  const svg = renderCornerFaviconSvg(
    root,
    'LimCube 3x3 Dreidel',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 28 },
    'limcube-3x3-dreidel solved corner',
  );
  writeFileSync('public/favicons/limcube-3x3-dreidel.svg', svg, 'utf-8');
}, 120000);
