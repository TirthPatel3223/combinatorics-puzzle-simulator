/** Generates public/favicons/lanlan-edge-turning-octahedron.svg: npx vitest run -c tools/eto/vitest.config.ts favicon */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { etoModel } from '../../src/eto/pieces';
import { buildVisuals } from '../../src/eto/render/meshes';
import { VIEWS } from '../../src/eto/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('favicon', () => {
  const root = new THREE.Group();
  for (const v of buildVisuals(etoModel())) {
    if (v.pick) v.group.remove(v.pick);
    root.add(v.group);
  }
  const id = 'lanlan-edge-turning-octahedron';
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, 'Eitan & LanLan Edge Turning Octahedron'.replace('&', 'and'), VIEWS.corner, `${id} solved corner`), 'utf-8');
});
