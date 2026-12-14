/**
 * Generates public/favicons/limcube-skewby-copter-extreme.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/skewby-extreme/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/skewbyextreme/render/csg';
import { buildCore, buildExtremeVisuals, setPieceTransform } from '../../src/skewbyextreme/render/meshes';
import { ExtremeState } from '../../src/skewbyextreme/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifold();
  const model = buildModel();
  // Sharp edges: at 64 px the rounding can't be seen.
  const options = { ...defaultCsgOptions(), fillet: null, segments: 64 };
  const visuals = buildExtremeVisuals(model, model.shapes.map((s) => buildShapeGeometry(wasm, s, options)));
  const state = ExtremeState.solved(model);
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
    'LimCube Skewby Copter Extreme',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 28 },
    'limcube-skewby-copter-extreme solved corner',
  );
  writeFileSync('public/favicons/limcube-skewby-copter-extreme.svg', svg, 'utf-8');
});
