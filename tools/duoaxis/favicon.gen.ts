/**
 * Generates public/favicons/mf8-duo-axis-cube.svg from the app's own meshes: the solved cube, so the
 * tab icon shows the puzzle's corner image as it should look when complete.
 *
 *   npx vitest run -c tools/duoaxis/vitest.config.ts favicon
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { DUO_PIECES } from '../../src/duoaxis/pieces';
import { buildDuoVisuals, setPieceOrientation } from '../../src/duoaxis/render/meshes';
import { DuoState } from '../../src/duoaxis/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the Duo Axis Cube favicon', () => {
  const state = DuoState.solved();

  const { visuals, core } = buildDuoVisuals(DUO_PIECES);
  const root = new THREE.Group();
  root.add(core);
  for (const v of visuals) {
    setPieceOrientation(v, state.orientationIndex(v.pieceId));
    root.add(v.group);
  }

  const svg = renderCornerFaviconSvg(
    root,
    'MF8 Duo Axis Cube',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 25 },
    'mf8-duo-axis-cube solved',
  );
  mkdirSync('public/favicons', { recursive: true });
  writeFileSync('public/favicons/mf8-duo-axis-cube.svg', svg, 'utf-8');
});
