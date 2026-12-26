/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { Model } from '../../src/icosa/model';
import { buildCore, buildShapes } from '../../src/icosa/render/csg';
import { buildVisuals, pieceQuaternion } from '../../src/icosa/render/meshes';
import { SPECS } from '../../src/icosa/specs';
import { VIEWS } from '../../src/icosa/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(SPECS.filter((q) => !only || only.includes(q.id)).map((q) => [q.id, q] as const))('favicon of %s', async (id, spec) => {
  const wasm = await Module();
  wasm.setup();
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, { shapes: buildShapes(wasm, model), core: buildCore(wasm, model) });
  visuals.forEach((v) => pieceQuaternion(model.pieces[v.id].orientation, v.mesh.quaternion));
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, spec.name, VIEWS.corner, `${id} solved corner`), 'utf-8');
}, 120_000);
