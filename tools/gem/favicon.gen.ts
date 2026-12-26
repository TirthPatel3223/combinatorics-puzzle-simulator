/**
 * Generates public/favicons/dayan-gem-<n>.svg from the solved 3D models.
 *
 *   npx vitest run -c tools/gem/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { TETRA_VIEWS, CUBE_VIEWS } from '../../src/gem/views';
import { gemModel } from '../../src/gem/pieces';
import { buildVisuals } from '../../src/gem/render/meshes';
import { GEM_IDS } from '../../src/gem/specs';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it.each(GEM_IDS)('favicon of %s', (id) => {
  const model = gemModel(id);
  const root = new THREE.Group();
  for (const v of buildVisuals(model)) {
    if (v.pick) v.group.remove(v.pick);
    root.add(v.group);
  }
  const views = model.spec.tetrahedral ? TETRA_VIEWS : CUBE_VIEWS;
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, model.spec.name, views.corner, `${id} solved corner`), 'utf-8');
});
