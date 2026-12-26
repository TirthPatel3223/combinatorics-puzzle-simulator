/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { buildPieces } from '../../src/bandaged/render/build';
import { buildVisuals } from '../../src/bandaged/render/meshes';
import { specOf } from '../../src/bandaged/specs';
import { viewsOf } from '../../src/bandaged/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');
it.each(BANDAGED.filter((q) => !only || only.includes(q.id)).map((q) => [q.id, q.title] as const))('favicon of %s', (id, title) => {
  const own = specOf(id);
  // In the icon the cuts of coloured plastic have to show.
  const spec = own.look.paint ? { ...own, look: { ...own.look, gap: Math.max(own.look.gap, 0.035), plastic: '#141416' } } : own;
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, buildPieces(model));
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, title, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
