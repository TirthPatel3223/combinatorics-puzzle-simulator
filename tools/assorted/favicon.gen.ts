/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { buildVisuals } from '../../src/assorted/render/meshes';
import { BLACK } from '../../src/assorted/kit';
import { specOf } from '../../src/assorted/specs';
import { viewsOf } from '../../src/assorted/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(ASSORTED.filter((q) => !only || only.includes(q.id)).map((q) => [q.id] as const))('favicon of %s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const own = specOf(id);
  // Stickerless puzzles get black lines in the icon, or their pieces would not show.
  const spec = own.look.border ? own : { ...own, look: { ...own.look, plastic: '#141416', border: 0.022, corner: 0.01, ...(own.look.through ? { through: undefined } : {}) } };
  const model = new Model(spec);
  const pieces = model.core ? [...model.pieces, model.core] : model.pieces;
  // Without `through` the engine leaves out the colours of the parts of a face.
  const built = buildPieces(wasm, model, pieces).map((b, i) => (own.look.through && own.ink ? { ...b, paint: b.paint.map((f) => { const s = pieces[i].spots.find((q) => q.face === f); return s ? INK + s.color : f; }) } : b));
  const { root, visuals } = buildVisuals(model, built);
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, ASSORTED.find((p) => p.id === id)!.title, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
