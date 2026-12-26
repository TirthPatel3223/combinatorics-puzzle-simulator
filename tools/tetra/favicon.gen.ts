/**
 * Generates public/favicons/<id>.svg from the solved 3D models.
 *
 *   npx vitest run -c tools/tetra/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { PYRA_IDS } from '../../src/tetra/ids';
import { buildModel, tetraModel } from '../../src/tetra/pieces';
import { buildCore, buildVisuals, roundSolids } from '../../src/tetra/render/meshes';
import { TETRA_IDS, TETRA_SPECS } from '../../src/tetra/specs';
import { viewsOf } from '../../src/tetra/views';
import { PUZZLE_TABS } from '../../src/ui/puzzleTabs';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

// ONLY=<regular expression> makes some of them.
it.each(TETRA_IDS.filter((x) => new RegExp(process.env.ONLY ?? '').test(x)))('favicon of %s', async (id) => {
  // The fine gaps of bare plastic vanish at the size of an icon: those of the Pyraminx family get black ones there.
  const { look } = TETRA_SPECS[id];
  const plain = look.stickerless && (PYRA_IDS as readonly string[]).includes(id) && !/tori|dna/.test(id);
  const model = plain ? buildModel({ ...TETRA_SPECS[id], look: { ...look, stickerless: false, body: 0x111113, border: 0.04, rim: 0.07, corner: 0.02 } }) : tetraModel(id);
  const root = new THREE.Group();
  for (const v of buildVisuals(model, model.spec.round ? roundSolids(await loadManifoldKernel(), model) : [])) {
    if (v.pick) v.group.remove(v.pick);
    root.add(v.group);
  }
  const core = buildCore(model);
  if (core) root.add(core);
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, PUZZLE_TABS.find((t) => t.id === id)!.label, viewsOf(id)[id === 'qiyi-tori-pyraminx' ? 'edge' : 'corner'], `${id} solved corner`), 'utf-8');
});
