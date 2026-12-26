/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/remold/vitest.config.ts tools/remold/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { REMOLD_IDS } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { buildPieces } from '../../src/remold/render/csg';
import { buildVisuals } from '../../src/remold/render/meshes';
import { specOf } from '../../src/remold/specs';
import { viewsOf } from '../../src/remold/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(REMOLD_IDS.filter((id) => !only || only.includes(id)).map((id) => [id] as const))('favicon of %s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const own = specOf(id);
  // Grooves without borders are too thin for an icon.
  const spec = own.look.paint ? { ...own, look: { ...own.look, gap: 0.016 } }
    // White on pale plastic would vanish on a white tab.
    : own.look.art ? { ...own, look: { ...own.look, plastic: '#5d58ad', border: 0.034 } } : own;
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, buildPieces(wasm, model, model.pieces));
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, spec.name, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
