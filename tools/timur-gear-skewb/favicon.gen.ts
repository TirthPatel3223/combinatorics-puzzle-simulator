/** Writes public/favicons/timur-gear-skewb.svg from the solved 3D model:
 *  npx vitest run --config tools/timur-gear-skewb/vitest.config.ts favicon */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { PUZZLE_NAME } from '../../src/timurgearskewb/config';
import { buildVisuals } from '../../src/timurgearskewb/render/meshes';
import { buildSkewbGeometry } from '../../src/timurgearskewb/render/solids';
import { VIEWS } from '../../src/timurgearskewb/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('favicon', async () => {
  const v = buildVisuals(buildSkewbGeometry(await loadManifoldKernel()));
  const root = new THREE.Group();
  for (const b of v.bodies) {
    b.group.remove(b.pick);
    root.add(b.group);
  }
  root.add(v.core);
  writeFileSync('public/favicons/timur-gear-skewb.svg', renderCornerFaviconSvg(root, PUZZLE_NAME, VIEWS.corner, 'timur-gear-skewb solved corner'), 'utf-8');
});
