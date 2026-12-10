/**
 * Generates crisp solved-corner 64×64 vector SVG favicons for all 68 cuboids in `CUBOID_CATALOG`
 * (`public/favicons/cuboids/<id>.svg`) plus `public/favicons/cuboids.svg` directly from each
 * cuboid's real 3D rounded Three.js meshes in the app's corner view preset.
 *
 * Run: npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/cuboids.gen.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { CUBOID_CATALOG } from '../../src/cuboids/catalog';
import { buildCuboidModel } from '../../src/cuboids/model';
import { buildCuboidSceneAssets, setPieceTransform as setCuboidTransform } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';
import { CuboidState } from '../../src/cuboids/state';
import { type ViewPreset } from '../../src/render/scene';
import { renderCornerFaviconSvg } from './svgRaster';

const ROOT = join(__dirname, '../..');
const OUT_DIR = join(ROOT, 'public/favicons/cuboids');
const MAIN_CUBOIDS_SVG = join(ROOT, 'public/favicons/cuboids.svg');

const CUBOID_CORNER_PRESET: ViewPreset = {
  rows: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  azimuth: 42,
  elevation: 26,
};

it('generates solved-corner SVG favicons for all 68 cuboids', () => {
  mkdirSync(OUT_DIR, { recursive: true });

  for (const spec of CUBOID_CATALOG) {
    const model = buildCuboidModel(spec);
    const geo = buildCuboidGeometry(model, true);
    const assets = buildCuboidSceneAssets(model, geo);
    const st = CuboidState.solved(model);

    const root = new THREE.Group();
    for (const vis of assets.visuals) {
      setCuboidTransform(vis, model, st.boxes[vis.pieceId], st.ori[vis.pieceId]);
      root.add(vis.group);
    }
    if (assets.coreMesh) root.add(assets.coreMesh);

    const svg = renderCornerFaviconSvg(
      root,
      spec.name,
      CUBOID_CORNER_PRESET,
      `cuboids/${spec.id} solved corner`,
    );
    writeFileSync(join(OUT_DIR, `${spec.id}.svg`), svg, 'utf-8');

    if (spec.id === '3x5x7-extended') {
      const tabSvg = renderCornerFaviconSvg(
        root,
        'Cuboids',
        CUBOID_CORNER_PRESET,
        'cuboids solved corner',
      );
      writeFileSync(MAIN_CUBOIDS_SVG, tabSvg, 'utf-8');
    }

    assets.dispose();
  }
}, 600_000);
