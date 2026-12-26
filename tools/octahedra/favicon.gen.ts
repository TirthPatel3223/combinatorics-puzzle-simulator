/**
 * Generates public/favicons/<id>.svg from the solved 3D models.
 *
 *   npx vitest run -c tools/octahedra/vitest.config.ts favicon -t <id>
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { VIEWS } from '../../src/octahedra/views';
import { octaModel } from '../../src/octahedra/pieces';
import { buildVisuals } from '../../src/octahedra/render/meshes';
import { OCTA_IDS } from '../../src/octahedra/specs';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it.each(OCTA_IDS)('favicon of %s', (id) => {
  const model = octaModel(id);
  const root = new THREE.Group();
  for (const v of buildVisuals(model)) {
    if (v.pick) v.group.remove(v.pick);
    root.add(v.group);
  }
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, model.spec.name, VIEWS.corner, `${id} solved corner`), 'utf-8');
});
