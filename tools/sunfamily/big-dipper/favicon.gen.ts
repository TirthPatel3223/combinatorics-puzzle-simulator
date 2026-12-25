/**
 * Generates public/favicons/mf8-big-dipper.svg from the solved 3D model, seen as the app's corner view.
 *
 *   npx vitest run -c tools/sunfamily/big-dipper/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../../src/render/manifold';
import { cross, dot, normalize, scale, sub } from '../../../src/puzzle/vec';
import { buildVisuals, orient } from '../../../src/sunfamily/render/meshes';
import { BIG_DIPPER } from '../../../src/sunfamily/specs/big-dipper';
import { SunState, createModel } from '../../../src/sunfamily/state';
import { renderCornerFaviconSvg } from '../../favicons/svgRaster';

it('generates the solved-corner favicon', async () => {
  const model = createModel(BIG_DIPPER);
  const visuals = buildVisuals(await loadManifoldKernel(), model);
  const state = SunState.solved(model);
  visuals.pieces.forEach((v, i) => orient(v.group, state.pose(i)));
  const { toward, up } = BIG_DIPPER.views.corner;
  const z = normalize(toward);
  const y = normalize(sub(up, scale(z, dot(up, z))));
  const svg = renderCornerFaviconSvg(
    visuals.root,
    BIG_DIPPER.name,
    { rows: [[...cross(y, z)], [...y], [...z]], azimuth: 0, elevation: 0 },
    'mf8-big-dipper solved corner',
  );
  writeFileSync(`public/favicons/${BIG_DIPPER.id}.svg`, svg, 'utf-8');
});
