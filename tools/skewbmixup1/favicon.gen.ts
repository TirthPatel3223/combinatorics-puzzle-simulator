/**
 * Generates public/favicons/mfjs-meilong-skewb-mixup-{1,2,3}.svg from the 3D models.
 *
 *   npx vitest run -c tools/skewbmixup1/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { VARIANT_INFO } from '../../src/skewbmixup1/config';
import { buildModel } from '../../src/skewbmixup1/pieces';
import { buildAllShapeGeometries, defaultCsgOptions, loadManifold } from '../../src/skewbmixup1/render/csg';
import { buildCore, buildMixup1Visuals, setPieceTransform } from '../../src/skewbmixup1/render/meshes';
import { Mixup1State } from '../../src/skewbmixup1/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the MFJS MeiLong Skewb Mixup I, II, III favicons', async () => {
  const wasm = await loadManifold();
  const opts = { ...defaultCsgOptions(), boxRound: 0, cutRound: 0 };

  for (const variant of [1, 2, 3] as const) {
    const info = VARIANT_INFO[variant];
    const model = buildModel(variant);
    const geos = buildAllShapeGeometries(wasm, opts, variant);
    const visuals = buildMixup1Visuals(model, geos);

    const state = Mixup1State.solved(model);
    const root = new THREE.Group();
    root.add(buildCore());
    for (const v of visuals) {
      for (const child of [...v.group.children]) if (!v.meshes.includes(child as THREE.Mesh)) v.group.remove(child);
      for (const mat of v.materials) mat.vertexColors = false;
      setPieceTransform(v, state.matrix(v.pieceId));
      root.add(v.group);
    }

    const svg = renderCornerFaviconSvg(
      root,
      info.name,
      { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 28 },
      `${info.tabId} solved corner`,
    );
    writeFileSync(`public/favicons/${info.tabId}.svg`, svg, 'utf-8');
  }
});
