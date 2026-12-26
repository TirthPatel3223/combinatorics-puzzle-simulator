/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/cubemods/vitest.config.ts tools/cubemods/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { buildPieces } from '../../src/cubemods/render/csg';
import { buildVisuals } from '../../src/cubemods/render/meshes';
import { specOf } from '../../src/cubemods/specs';
import { viewsOf } from '../../src/cubemods/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(CUBEMODS.filter((q) => !only || only.includes(q.id)).map((q) => [q.id] as const))('favicon of %s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const own = specOf(id);
  // Stickerless puzzles get black lines in the icon, or their pieces would not show.
  const spec = own.look.border ? own : { ...own, look: { ...own.look, border: 0.022, corner: 0.01 } };
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces));
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, CUBEMODS.find((p) => p.id === id)!.title, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
