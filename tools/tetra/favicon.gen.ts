/**
 * Generates public/favicons/<id>.svg from the solved 3D models.
 *
 *   npx vitest run -c tools/tetra/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { tetraModel } from '../../src/tetra/pieces';
import { buildCore, buildVisuals, roundSolids } from '../../src/tetra/render/meshes';
import { TETRA_IDS } from '../../src/tetra/specs';
import { TETRA_VIEWS } from '../../src/tetra/views';
import { PUZZLE_TABS } from '../../src/ui/puzzleTabs';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it.each(TETRA_IDS)('favicon of %s', async (id) => {
  const model = tetraModel(id);
  const root = new THREE.Group();
  for (const v of buildVisuals(model, model.spec.round ? roundSolids(await loadManifoldKernel(), model) : [])) {
    if (v.pick) v.group.remove(v.pick);
    root.add(v.group);
  }
  const core = buildCore(model);
  if (core) root.add(core);
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, PUZZLE_TABS.find((t) => t.id === id)!.label, TETRA_VIEWS.corner, `${id} solved corner`), 'utf-8');
});
