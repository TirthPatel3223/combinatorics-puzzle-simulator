/**
 * Generates crisp solved-corner 64×64 vector SVG favicons for all models in `CUBOID_CATALOG`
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
import { buildAssets, setPieceTransform as setCuboidTransform, stageObjects } from '../../src/cuboids/render/meshes';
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

/** The rasterizer knows single meshes only, so every copy of an instanced mesh becomes one, in its own colour. */
function singly(o: THREE.Object3D): THREE.Object3D[] {
  const meshes = o.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
  if (!meshes.length) return [o];
  return meshes.flatMap((mesh) =>
    Array.from({ length: mesh.count }, (_, i) => {
      const color = new THREE.Color();
      mesh.getColorAt(i, color);
      const copy = new THREE.Mesh(mesh.geometry, new THREE.MeshStandardMaterial({ color }));
      mesh.getMatrixAt(i, copy.matrix);
      copy.matrixAutoUpdate = false;
      return copy;
    }),
  );
}

/** ONLY=10x10x10,11x11x11 writes just those. */
const ONLY = process.env.ONLY?.split(',');

it('generates solved-corner SVG favicons for all cuboids', () => {
  mkdirSync(OUT_DIR, { recursive: true });

  for (const spec of CUBOID_CATALOG.filter((c) => !ONLY || ONLY.includes(c.id))) {
    const model = buildCuboidModel(spec);
    const assets = buildAssets(model);
    const st = CuboidState.solved(model);

    const root = new THREE.Group();
    for (const vis of assets.visuals) {
      setCuboidTransform(vis, model, st.boxes[vis.pieceId], st.ori[vis.pieceId]);
    }
    root.add(...stageObjects(assets).flatMap(singly));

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
