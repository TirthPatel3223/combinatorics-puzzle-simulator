/**
 * Solved-corner SVG favicon for the MF8 Son-Mum 3x3 V2 (`public/favicons/mixup/son-mum-v2.svg`), same renderer and
 * view as tools/favicons/mixup.gen.ts but only for this model so the other 13 icons stay byte-identical.
 *
 * Run: npx vitest run --config tools/sonmum/vitest.config.ts tools/sonmum/favicon.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { buildMixupVisuals, mixupMeshSpecs } from '../../src/mixup/render/meshes';
import { MixupState } from '../../src/mixup/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type ViewPreset } from '../../src/render/scene';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const ROOT = join(__dirname, '../..');
const PRESET: ViewPreset = {
  rows: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  azimuth: 38,
  elevation: 25,
};

it('generates the solved-corner favicon for the Son-Mum 3x3 V2', async () => {
  const dir = join(ROOT, 'public/favicons/mixup');
  mkdirSync(dir, { recursive: true });
  const wasm = await loadManifoldKernel();
  const spec = getMixupSpec('son-mum-v2');
  const st = MixupState.solved(spec);
  const visuals = buildMixupVisuals(spec, st.pieces, mixupMeshSpecs(spec, st.pieces, wasm));
  const root = new THREE.Group();
  root.add(visuals.core);
  for (const v of visuals.visuals) root.add(v.group);
  const svg = renderCornerFaviconSvg(root, spec.name, PRESET, `mixup/${spec.id} solved corner`);
  visuals.dispose();
  writeFileSync(join(dir, `${spec.id}.svg`), svg, 'utf-8');
}, 600_000);
