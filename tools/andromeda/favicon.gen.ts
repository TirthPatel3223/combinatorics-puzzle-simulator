/**
 * Writes public/favicons/lanlan-andromeda-cube.svg from the puzzle's own meshes (solved corner view).
 *
 *   npx vitest run -c tools/andromeda/vitest.config.ts favicon
 */

import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PUZZLE_INFO } from '../../src/andromeda/config';
import { SHAPES } from '../../src/andromeda/pieces';
import { buildShapeGeometry, defaultCsgOptions } from '../../src/andromeda/render/csg';
import { buildCore, buildVisuals, pieceQuaternion } from '../../src/andromeda/render/meshes';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('writes the favicon', async () => {
  const wasm = await loadManifoldKernel();
  const options = defaultCsgOptions();
  const root = new THREE.Group();
  const visuals = buildVisuals(SHAPES.map((s) => buildShapeGeometry(wasm, s, options)));
  const solved = AndromedaState.solved(new AndromedaModel());
  visuals.forEach((v, i) => pieceQuaternion(solved.matrix(i), v.group.quaternion));
  root.add(buildCore(), ...visuals.map((v) => v.group));
  const rows = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ] as const;
  const svg = renderCornerFaviconSvg(root, PUZZLE_INFO.name, { rows, azimuth: 45, elevation: 28 }, `${PUZZLE_INFO.id} solved corner`);
  expect(svg).toContain('fill="#141416"');
  writeFileSync(`public/favicons/${PUZZLE_INFO.id}.svg`, svg, 'utf-8');
});
