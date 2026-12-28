/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/gridmods/vitest.config.ts tools/gridmods/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { GRID_MODS } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { buildVisuals } from '../../src/gridmods/render/meshes';
import { specOf } from '../../src/gridmods/specs';
import { viewsOf } from '../../src/gridmods/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(GRID_MODS.map((p) => p.id).filter((id) => !only || only.includes(id)).map((id) => [id] as const))('favicon of %s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const own = specOf(id);
  // Grooves without borders are too thin for an icon.
  const bare = own.look.skin === 'paint' && !own.look.border;
  const spec = bare ? { ...own, look: { ...own.look, border: 0.016, corner: 0.01 } } : own;
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, [...pieceBuilder(wasm, model, model.pieces)]);
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, spec.name, viewsOf(spec)[id === 'yj-star-cube' ? 'face' : 'corner'], `${id} solved corner`), 'utf-8');
});
