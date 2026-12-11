/**
 * Generates public/favicons/mf8-twins-skewb.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/twins-skewb/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { buildModel } from '../../src/twinsskewb/pieces';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/twinsskewb/render/csg';
import { buildCore, buildTwinsVisuals, setPieceTransform } from '../../src/twinsskewb/render/meshes';
import { TwinsState } from '../../src/twinsskewb/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const wasm = await loadManifold();
  const model = buildModel();
  // Sharp edges: at 64 px the rounding can't be seen.
  const options = { ...defaultCsgOptions(), fillet: null, segments: 64 };
  const visuals = buildTwinsVisuals(model, model.shapes.map((s) => buildShapeGeometry(wasm, s, options)));
  const state = TwinsState.solved(model);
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
    'MF8 Twins Skewb',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 28 },
    'mf8-twins-skewb solved corner',
  );
  writeFileSync('public/favicons/mf8-twins-skewb.svg', svg, 'utf-8');
});
