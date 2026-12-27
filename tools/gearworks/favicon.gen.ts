/** Writes the favicons from the solved models: npx vitest run --config tools/gearworks/vitest.config.ts favicon */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { GEARWORKS } from '../../src/gearworks/ids';
import { buildVisuals } from '../../src/gearworks/render/meshes';
import { buildGeometry } from '../../src/gearworks/render/solids';
import { specOf } from '../../src/gearworks/specs';
import { VIEWS } from '../../src/gearworks/views';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('favicons', async () => {
  const wasm = await loadManifoldKernel();
  for (const { id, title } of GEARWORKS) {
    const spec = specOf(id);
    const v = buildVisuals(spec, spec.machine(), buildGeometry(wasm, spec, null));
    const root = new THREE.Group();
    for (const b of v.bodies) {
      b.group.remove(b.pick);
      root.add(b.group);
    }
    root.add(v.core);
    writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, title.replace('&', '&amp;'), VIEWS.corner, `${id} solved corner`), 'utf-8');
  }
});
