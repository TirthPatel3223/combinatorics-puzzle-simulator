/**
 * Writes public/favicons/<id>.svg from the solved 3D model, seen as in the app's Corner view.
 *
 *   MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { cross, dot, normalize, scale, sub } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildShapes, buildVisuals, orient } from '../../src/sunfamily/render/meshes';
import type { ModelId } from '../../src/sunfamily/spec';
import { loadSpec } from '../../src/sunfamily/specs';
import { SunState, createModel } from '../../src/sunfamily/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('writes the favicon', async () => {
  const spec = await loadSpec((process.env.MODEL ?? 'heavens-eyes') as ModelId);
  const model = createModel(spec);
  const visuals = buildVisuals(buildShapes(await loadManifoldKernel()), model);
  const state = SunState.solved(model);
  visuals.pieces.forEach((v, i) => orient(v.group, state.pose(i)));
  const z = normalize(spec.views.corner.toward);
  const y = normalize(sub(spec.views.corner.up, scale(z, dot(spec.views.corner.up, z))));
  const camera = { rows: [[...cross(y, z)], [...y], [...z]], azimuth: 0, elevation: 0 };
  writeFileSync(`public/favicons/${spec.id}.svg`, renderCornerFaviconSvg(visuals.root, spec.name, camera, `${spec.id} solved corner`), 'utf-8');
});
