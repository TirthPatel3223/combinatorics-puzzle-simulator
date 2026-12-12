/**
 * Generates public/favicons/mf8-skewby-copter-plus.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/skewby-copter/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { buildModel } from '../../src/skewbycopter/pieces';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/skewbycopter/render/csg';
import { buildCore, buildSkewbyVisuals, setPieceTransform } from '../../src/skewbycopter/render/meshes';
import { SkewbyState } from '../../src/skewbycopter/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifold();
  const model = buildModel();
  // Sharp edges: at 64 px the rounding can't be seen.
  const options = { ...defaultCsgOptions(), fillet: null, segments: 64 };
  const visuals = buildSkewbyVisuals(model, model.shapes.map((s) => buildShapeGeometry(wasm, s, options)));
  const state = SkewbyState.solved(model);
  const root = new THREE.Group();
  root.add(buildCore());
  for (const v of visuals) {
    // The invisible picking meshes would draw over the stickers.
    for (const child of [...v.group.children]) if (!v.meshes.includes(child as THREE.Mesh)) v.group.remove(child);
    setPieceTransform(v, state.matrix(v.pieceId));
    root.add(v.group);
  }
  const svg = renderCornerFaviconSvg(
    root,
    'MF8 Skewby Copter Plus',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 28 },
    'mf8-skewby-copter-plus solved corner',
  );
  writeFileSync('public/favicons/mf8-skewby-copter-plus.svg', svg, 'utf-8');
});
