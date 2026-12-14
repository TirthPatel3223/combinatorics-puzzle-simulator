/**
 * Generates public/favicons/limcube-discrete-pyraminx.svg from the solved 3D model.
 *
 *   npx vitest run -c tools/discrete-pyraminx/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { buildVisuals, setCellPose, setHalfPose, setWingPose } from '../../src/discretepyraminx/render/meshes';
import { DiscreteState } from '../../src/discretepyraminx/state';
import { DISCRETE_VIEWS } from '../../src/discretepyraminx/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', () => {
  const { halves, wings, cells, core } = buildVisuals();
  const state = DiscreteState.solved();
  const root = new THREE.Group();
  root.add(core);
  halves.forEach((v, id) => {
    setHalfPose(v, state.halves[id]);
    root.add(v.group);
  });
  wings.forEach((v) => {
    setWingPose(v, state.wings[v.id]);
    root.add(v.group);
  });
  cells.forEach((v) => {
    setCellPose(v, state.cells.findIndex((c) => c === v.id));
    root.add(v.group);
  });
  const svg = renderCornerFaviconSvg(
    root,
    'LimCube Discrete Pyraminx',
    DISCRETE_VIEWS.corner,
    'limcube-discrete-pyraminx solved corner',
  );
  writeFileSync('public/favicons/limcube-discrete-pyraminx.svg', svg, 'utf-8');
});
