/**
 * Solved-corner SVG favicons for the mf8 Quantum Cube V1, V2 and V3,
 * rendered from the real meshes.
 *
 * Run: npx vitest run --config tools/quantum4/vitest.config.ts tools/quantum4/favicon.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { it } from 'vitest';
import { QUANTUM_VARIANTS, type QuantumVariant } from '../../src/quantum4/config';
import { getPieceSet } from '../../src/quantum4/pieces';
import { buildQuantumVisuals, setPieceTransform } from '../../src/quantum4/render/meshes';
import { buildAllPieceMeshSpecs } from '../../src/quantum4/render/pieces';
import { QuantumState } from '../../src/quantum4/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type ViewPreset } from '../../src/render/scene';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC_FAV = join(ROOT, 'public/favicons');
const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

for (const variant of ['v1', 'v2', 'v3'] as const satisfies readonly QuantumVariant[]) {
  it(`generates the solved-corner SVG favicon for ${QUANTUM_VARIANTS[variant].title}`, async () => {
    const wasm = await loadManifoldKernel();
    const pieces = getPieceSet(variant).pieces;
    const { visuals, core } = buildQuantumVisuals(pieces, buildAllPieceMeshSpecs(pieces, wasm));
    const st = new QuantumState(pieces);
    const root = new THREE.Group();
    for (const v of visuals) {
      setPieceTransform(v, st.orientation(v.pieceId));
      root.add(v.group);
    }
    root.add(core);
    const id = `mf8-quantum-cube-${variant}`;
    const preset: ViewPreset = { rows: IDENTITY_ROWS, azimuth: -35, elevation: 26 };
    mkdirSync(PUBLIC_FAV, { recursive: true });
    writeFileSync(
      join(PUBLIC_FAV, `${id}.svg`),
      renderCornerFaviconSvg(root, QUANTUM_VARIANTS[variant].title, preset, `${id} solved corner`),
      'utf-8',
    );
  }, 600_000);
}
