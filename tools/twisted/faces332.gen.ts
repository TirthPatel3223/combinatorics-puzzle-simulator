/** npx vite-node tools/twisted/faces332.gen.ts   Every piece of the two Crazy 3×3×2s with its sides and the area of its stickers: a side with no sticker is a fault. */
import { CRAZY_BODIES } from '../../src/assorted/families/crazy332';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
for (const id of Object.keys(CRAZY_BODIES) as AssortedId[]) {
  const model = new Model({ id, ...CRAZY_BODIES[id]!() });
  buildPieces(wasm, model, [...model.pieces]).forEach((b, k) => {
    const p = model.pieces[k];
    const area = new Map<number, number>();
    for (let i = 0; i < b.indices.length; i += 3) {
      const f = b.paint[b.indices[i]];
      const [a, c, d] = [0, 1, 2].map((j) => [0, 1, 2].map((x) => b.positions[3 * b.indices[i + j] + x]));
      const [u, v] = [c.map((x, j) => x - a[j]), d.map((x, j) => x - a[j])];
      const n = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      if (f >= 0) area.set(f, (area.get(f) ?? 0) + n);
    }
    const spots = new Map<number, number>();
    for (const s of p.spots) spots.set(s.face, (spots.get(s.face) ?? 0) + 1);
    const sides = [...new Set([...area.keys(), ...spots.keys()])].sort();
    console.log(id, k, p.center.map((x) => x.toFixed(2)).join(','), sides.map((f) => `side ${f}: ${spots.get(f) ?? 0} spots ${(area.get(f) ?? 0).toFixed(4)}`).join(' | '), sides.some((f) => !area.get(f)) ? '  <-- bare' : '');
  });
}
