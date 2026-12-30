/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   ONLY=id,id npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { cornersOf } from '../../src/bandaged/geom';
import { Model } from '../../src/bandaged/model';
import { type BuiltPiece, buildPieces } from '../../src/bandaged/render/build';
import { buildVisuals } from '../../src/bandaged/render/meshes';
import { specOf } from '../../src/bandaged/specs';
import { BALL } from '../../src/bandaged/specs/overlapping';
import { viewsOf } from '../../src/bandaged/views';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const only = env.ONLY?.split(',');

/** Puzzles with parts of a ball or notched edges. */
const isCarved = (model: Model) => model.pieces.some((p) => p.ghost && !p.hidden);
/** There the walls of a cut are painted through, so in the icon those with another part right in front go dark. A notch counts as filled. */
function darkCuts(model: Model, built: readonly BuiltPiece[]): BuiltPiece[] {
  if (!isCarved(model)) return [...built];
  const isBall = (i: number) => model.pieces[i].kind.startsWith('ball');
  const boxes = model.pieces.map(({ cells }) => [0, 1, 2].map((a) => cells.flatMap(cornersOf).map((p) => p[a])).map((x) => [Math.min(...x), Math.max(...x)]));
  const inside = (i: number, q: readonly number[]) => {
    const p = model.pieces[i];
    if (p.ghost && !isBall(i)) return boxes[i].every(([lo, hi], a) => q[a] > lo && q[a] < hi);
    return !p.hidden && (!isBall(i) || Math.hypot(...q) < BALL) && p.cells.some((c) => c.every(({ n, d }) => n[0] * q[0] + n[1] * q[1] + n[2] * q[2] < d));
  };
  return built.map((b, i) => {
    if (model.pieces[i].hidden) return b;
    const order = [...b.indices];
    const each = (from: Float32Array) => Float32Array.from(order.flatMap((v) => [from[3 * v], from[3 * v + 1], from[3 * v + 2]]));
    const [positions, normals] = [each(b.positions), each(b.normals)];
    const paint = Int8Array.from(order, (v) => b.paint[v]);
    for (let t = 0; t < order.length; t += 3) {
      const ahead = (far: number) => [0, 1, 2].map((a) => [0, 1, 2].reduce((sum, k) => sum + (positions[3 * (t + k) + a] + far * normals[3 * (t + k) + a]) / 3, 0));
      if ([0.12, 0.25, 0.4, 0.55].map(ahead).some((q) => model.pieces.some((_, j) => j !== i && inside(j, q)))) paint.fill(-1, t, t + 3);
    }
    return { positions, normals, indices: Uint32Array.from(order, (_, k) => k), paint, stickersFrom: b.stickersFrom };
  });
}
it.each(BANDAGED.filter((q) => !only || only.includes(q.id)).map((q) => [q.id, q.title] as const))('favicon of %s', (id, title) => {
  const own = specOf(id);
  const carved = isCarved(new Model(own));
  // In the icon the cuts of coloured plastic have to show.
  const spec = own.look.paint ? { ...own, look: { ...own.look, gap: Math.max(own.look.gap, carved ? 0.045 : 0.035), radius: carved ? 0.008 : own.look.radius, plastic: '#141416' } } : own;
  const model = new Model(spec);
  const { root, visuals } = buildVisuals(model, darkCuts(model, buildPieces(model)));
  // The drawing tool knows one material a mesh; the colours are in the vertices.
  for (const { mesh } of visuals) Object.assign(mesh, { material: mesh.material[0] });
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, title, viewsOf(spec).corner, `${id} solved corner`), 'utf-8');
});
