/**
 * Generates public/favicons/lanlan-gear-megaminx.svg from the solved 3D model.
 *   npx vitest run -c tools/gearmegaminx/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { Group } from 'three';
import { it } from 'vitest';
import { Gear3Animator } from '../../src/gear3/render/animator';
import { buildGear3SceneAssets } from '../../src/gear3/render/meshes';
import { Gear3State } from '../../src/gear3/state';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { buildGearMegaminxGeometry } from '../../src/gearmegaminx/render/pieces';
import { loadManifoldKernel } from '../../src/render/manifold';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const assets = buildGear3SceneAssets(MODEL, buildGearMegaminxGeometry(await loadManifoldKernel(), MODEL));
  const root = new Group();
  for (const v of assets.visuals) {
    root.add(v.baseGroup);
    if (v.cogGroup) root.add(v.cogGroup);
  }
  root.add(assets.coreMesh);
  new Gear3Animator(assets.visuals, Gear3State.solved(MODEL));
  const svg = renderCornerFaviconSvg(
    root,
    'LanLan Gear Megaminx',
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 42, elevation: 27 },
    'lanlan-gear-megaminx solved corner',
  );
  writeFileSync('public/favicons/lanlan-gear-megaminx.svg', svg, 'utf-8');
});
