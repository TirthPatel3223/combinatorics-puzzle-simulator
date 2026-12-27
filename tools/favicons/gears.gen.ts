/**
 * Generates crisp solved-corner 64×64 vector SVG favicons for all 17 Unified 3×3 Gear Family
 * puzzles (`public/favicons/gears/<id>.svg` and `public/favicons/gear-3x3.svg`) directly from
 * their real 3D Three.js meshes in the app's corner view preset.
 *
 * ONLY=<id prefix> limits it to some of them.
 *
 * Run: npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/gears.gen.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { GEAR3_CATALOG } from '../../src/gear3/catalog';
import { buildGear3Model } from '../../src/gear3/model';
import { Gear3Animator } from '../../src/gear3/render/animator';
import { buildGear3SceneAssets } from '../../src/gear3/render/meshes';
import { buildGear3Geometry } from '../../src/gear3/render/pieces';
import { Gear3State } from '../../src/gear3/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type ViewPreset } from '../../src/render/scene';
import { renderCornerFaviconSvg } from './svgRaster';

const ROOT = join(__dirname, '../..');
const PUBLIC_FAV = join(ROOT, 'public/favicons');
const GEARS_FAV = join(PUBLIC_FAV, 'gears');

const GEAR3_CORNER_PRESET: ViewPreset = {
  rows: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  azimuth: 42,
  elevation: 27,
};

it('generates solved-corner SVG favicons for all 17 Unified 3×3 Gear Cubes', async () => {
  mkdirSync(GEARS_FAV, { recursive: true });
  const wasm = await loadManifoldKernel();

  for (const spec of GEAR3_CATALOG) {
    if (!spec.id.startsWith(process.env.ONLY ?? '')) continue;
    const model = buildGear3Model(spec);
    const geo = buildGear3Geometry(wasm, model);
    const assets = buildGear3SceneAssets(model, geo);
    const root = new THREE.Group();
    for (const v of assets.visuals) {
      root.add(v.baseGroup);
      if (v.cogGroup) root.add(v.cogGroup);
    }
    root.add(assets.coreMesh);

    const anim = new Gear3Animator(assets.visuals, Gear3State.solved(model));
    anim.reset(Gear3State.solved(model));

    const svg = renderCornerFaviconSvg(
      root,
      spec.name,
      GEAR3_CORNER_PRESET,
      `gears/${spec.id} solved corner`,
    );
    writeFileSync(join(GEARS_FAV, `${spec.id}.svg`), svg, 'utf-8');
    if (spec.id === 'gear-cube') {
      const tabSvg = renderCornerFaviconSvg(
        root,
        'Gear Cubes (3×3)',
        GEAR3_CORNER_PRESET,
        'gear-3x3 solved corner',
      );
      writeFileSync(join(PUBLIC_FAV, 'gear-3x3.svg'), tabSvg, 'utf-8');
    }
    assets.dispose();
  }
}, 600_000);
