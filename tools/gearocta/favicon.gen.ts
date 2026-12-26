/** Writes public/favicons/timur-gear-octahedron.svg from the solved 3D model:
 *  npx vitest run -c tools/gearocta/vitest.config.ts favicon */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildVisuals } from '../../src/gearocta/render/meshes';
import { buildGearOctaGeometry } from '../../src/gearocta/render/solids';
import { VIEWS } from '../../src/gearocta/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('favicon', async () => {
  const v = buildVisuals(buildGearOctaGeometry(await loadManifoldKernel()));
  const root = new THREE.Group();
  for (const p of [...v.pieces, ...v.carriers.map((c) => c.visual)]) {
    p.group.remove(p.pick);
    root.add(p.group);
  }
  root.add(v.core);
  writeFileSync('public/favicons/timur-gear-octahedron.svg', renderCornerFaviconSvg(root, 'Timur Corner-Turning Gear Octahedron', VIEWS.corner, 'timur-gear-octahedron solved corner'), 'utf-8');
});
