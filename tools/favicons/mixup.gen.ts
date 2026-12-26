/**
 * Generates crisp solved-corner 64×64 vector SVG favicons for all Mixup Cubes
 * (`public/favicons/mixup/<id>.svg` and `public/favicons/mixup.svg`) using each model's real
 * 3D Three.js meshes and the app's corner view preset.
 *
 * Run: npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/mixup.gen.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { getMixupSpec, MIXUP_CATALOG, type MixupSpec } from '../../src/mixup/catalog';
import { buildMixupVisuals, mixupMeshSpecs } from '../../src/mixup/render/meshes';
import { MixupState } from '../../src/mixup/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { OCTA_VIEWS } from '../../src/mixup/octaPieces';
import { type ViewPreset } from '../../src/render/scene';
import { renderCornerFaviconSvg } from './svgRaster';

const ROOT = join(__dirname, '../..');
const PUBLIC_FAV = join(ROOT, 'public/favicons');
const MIXUP_FAV = join(PUBLIC_FAV, 'mixup');

const MIXUP_CORNER_PRESET: ViewPreset = {
  rows: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  azimuth: 38,
  elevation: 25,
};

function generateSpecIcon(
  spec: MixupSpec,
  wasm: Awaited<ReturnType<typeof loadManifoldKernel>>,
  titleOverride?: string,
): string {
  const st = MixupState.solved(spec);
  const visuals = buildMixupVisuals(spec, st.pieces, mixupMeshSpecs(spec, st.pieces, wasm));
  const root = new THREE.Group();
  root.add(visuals.core);
  for (const v of visuals.visuals) root.add(v.group);

  const svg = renderCornerFaviconSvg(
    root,
    titleOverride ?? spec.name,
    spec.octa ? { ...MIXUP_CORNER_PRESET, azimuth: OCTA_VIEWS[spec.octa.solid].corner[0], elevation: OCTA_VIEWS[spec.octa.solid].corner[1] } : MIXUP_CORNER_PRESET,
    `mixup/${spec.id} solved corner`,
  );
  visuals.dispose();
  return svg;
}

it('generates solved-corner SVG favicons for all Mixup Cubes', async () => {
  mkdirSync(MIXUP_FAV, { recursive: true });
  const wasm = await loadManifoldKernel();

  // MIXUP_ONLY=<id>,<id> regenerates only those models (leaves the other icons untouched)
  const only = process.env.MIXUP_ONLY?.split(',');
  for (const spec of MIXUP_CATALOG) {
    if (only && !only.includes(spec.id)) continue;
    const svg = generateSpecIcon(spec, wasm);
    writeFileSync(join(MIXUP_FAV, `${spec.id}.svg`), svg, 'utf-8');
  }

  if (only) return;
  writeFileSync(
    join(PUBLIC_FAV, 'mixup.svg'),
    generateSpecIcon(getMixupSpec('3x3-mixup'), wasm, 'Mixup Cubes'),
    'utf-8',
  );
}, 600_000);
