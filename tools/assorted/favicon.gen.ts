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
import { buildPieces } from '../../src/assorted/render/csg';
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
  const plain = { ...own, look: { ...own.look, border: 0.022, corner: 0.01 } };
  // Those coloured all through as well; a black side is lightened, or its lines would not show either.
  const through = { ...own, colors: own.colors.map((c) => (c === own.look.plastic ? '#5a5d66' : c)), look: { ...plain.look, border: 0.03, through: false, plastic: '#17181b', round: 0.01, foot: 0.012 } };
  const spec = own.look.border ? own : own.look.through ? through : plain;
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces));
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, ASSORTED.find((p) => p.id === id)!.title, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
