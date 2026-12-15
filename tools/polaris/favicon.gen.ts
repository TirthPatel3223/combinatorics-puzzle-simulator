/**
 * Generates public/favicons/mfjs-meilong-polaris.svg from the 3D model.
 *
 *   npx vitest run -c tools/polaris/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { buildModel } from '../../src/polaris/pieces';
import { resolveAlgorithm, parseTurns } from '../../src/polaris/notation';
import { buildAllShapeGeometries, defaultCsgOptions, loadManifold } from '../../src/polaris/render/csg';
import { buildCore, buildPolarisVisuals, setPieceTransform } from '../../src/polaris/render/meshes';
import { PolarisState } from '../../src/polaris/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the MFJS MeiLong Polaris Cube favicon', async () => {
  const wasm = await loadManifold();
  const model = buildModel();
  // Crisp sharp edges for clean 64px SVG silhouette
  const opts = { ...defaultCsgOptions(), boxRound: 0, cutRound: 0 };
  const geos = buildAllShapeGeometries(wasm, opts);
  const visuals = buildPolarisVisuals(model, geos);

  const state = PolarisState.solved(model);
  // Show a classic Skewb turn + unskewed corners so colors mix cleanly across the 4-pointed stars
  const parsed = parseTurns("ufr ufl ubr ubl dfr dfl dbr dbl UFR UFL' ufr' ufl' ubr' ubl' dfr' dfl' dbr' dbl'");
  if (!parsed.ok) throw new Error(parsed.error);
  const resolved = resolveAlgorithm(state, parsed.turns);
  if (!resolved.ok) throw new Error(resolved.error);
  for (const t of resolved.turns) state.apply(t);

  const root = new THREE.Group();
  root.add(buildCore());
  for (const v of visuals) {
    for (const child of [...v.group.children]) if (!v.meshes.includes(child as THREE.Mesh)) v.group.remove(child);
    // svgRaster uses vertexColors verbatim when enabled, ignoring mat.color; disable it so plastic colors render!
    for (const mat of v.materials) mat.vertexColors = false;
    setPieceTransform(v, state.matrix(v.pieceId));
    root.add(v.group);
  }

  const svg = renderCornerFaviconSvg(
    root,
    'MFJS MeiLong Polaris Cube',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 28 },
    'mfjs-meilong-polaris scrambled corner',
  );
  writeFileSync('public/favicons/mfjs-meilong-polaris.svg', svg, 'utf-8');
});
