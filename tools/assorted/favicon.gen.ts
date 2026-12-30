/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { SHADES } from '../../src/assorted/families/fruitshapes';
import { Model } from '../../src/assorted/model';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { buildVisuals } from '../../src/assorted/render/meshes';
import { specOf } from '../../src/assorted/specs';
import { viewsOf } from '../../src/assorted/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(ASSORTED.filter((q) => !only || only.includes(q.id)).map((q) => [q.id] as const))('favicon of %s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const own = specOf(id);
  // Stickerless puzzles get black lines in the icon, or their pieces would not show.
  const plain = { ...own, look: { ...own.look, plastic: '#141416', border: 0.022, corner: 0.01 } };
  // Those coloured all through as well; a black side is lightened, or its lines would not show either.
  const through = { ...own, colors: own.colors.map((c) => (c === own.look.plastic ? '#5a5d66' : c)), look: { ...plain.look, border: 0.03, through: false, plastic: '#17181b', round: 0.01, foot: 0.012 } };
  // A sculpted shell is drawn as it is, its shades as light or dark.
  const lined = own.look.border || own.sculpt ? own : own.look.through ? through : plain;
  // Pieces dyed as a whole get their colour after the lines, which it would cover.
  const { dye } = own.look.border || own.sculpt ? { dye: undefined } : own;
  const spec = dye ? { ...lined, dye: undefined } : lined;
  const model = new Model(spec);
  const pieces = model.core ? [...model.pieces, model.core] : model.pieces;
  // Without `through` the engine leaves out the colours of the parts of a face.
  const built = buildPieces(wasm, model, pieces).map((b, i) => (dye && pieces[i].spots.length ? { ...b, paint: b.paint.map((f) => (f < 0 ? f : INK + dye(pieces[i].spots[0].p))) } : own.look.through && own.look.skin && own.ink ? { ...b, paint: b.paint.map((f) => { const s = pieces[i].spots.find((q) => q.face === f); return s ? INK + s.color : f; }) } : b));
  const twoTone = (f: number) => (f >= INK && f < INK + SHADES ? INK + (2 * (f - INK) < SHADES ? 0 : SHADES - 1) : f);
  const { root, visuals } = buildVisuals(model, own.sculpt ? built.map((b) => ({ ...b, paint: b.paint.map(twoTone) })) : built);
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, ASSORTED.find((p) => p.id === id)!.title, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
