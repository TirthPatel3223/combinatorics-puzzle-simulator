/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { SHAPE_MODS } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { buildPieces } from '../../src/shapemods/render/csg';
import { buildVisuals } from '../../src/shapemods/render/meshes';
import { specOf } from '../../src/shapemods/specs';
import { viewsOf } from '../../src/shapemods/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(SHAPE_MODS.filter((q) => !only || only.includes(q.id)).map((q) => [q.id] as const))('favicon of %s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const own = specOf(id);
  // One colour all over: in the icon the grooves are black, and the faces of a black puzzle grey, so that they show; the Container Cube's get black lines for the same reason.
  const spec = own.look.skin === 'none' ? { ...own, colors: own.look.metal ? own.colors : ['#5d6169'], look: { ...own.look, metal: false, plastic: '#141416', border: 0.035, corner: 0.03, skin: 'paint' as const } } : own.look.skin === 'paint' && !own.look.border ? { ...own, look: { ...own.look, border: 0.022, corner: 0.01 } } : own;
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces));
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, spec.name, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
