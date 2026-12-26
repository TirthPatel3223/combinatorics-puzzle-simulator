import Module from 'manifold-3d';
import { expect, it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { Model } from '../../src/remold/model';
import { buildPieces } from '../../src/remold/render/csg';
import { specOf } from '../../src/remold/specs';
import { State } from '../../src/remold/state';

/** The white cones of the Windmill reach past the cuts. Swept once round, a layer and the rest must still stay apart. */
it('the Windmill turns without its cones touching anything', async () => {
  const wasm = await Module();
  wasm.setup();
  const model = new Model(specOf('fanxin-pyraminx-v2'));
  const { axis } = model.spec.grips[0];
  const layer = new Set(State.solved(model).members(0)!);
  const swept = { layer: new Map<string, number[]>(), rest: new Map<string, number[]>() };
  buildPieces(wasm, model).forEach((b, k) => {
    const at = (i: number) => [b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]];
    for (let i = 0; i < b.indices.length; i += 3) {
      const [p, q, r] = [at(b.indices[i]), at(b.indices[i + 1]), at(b.indices[i + 2])];
      const cone = b.paint[b.indices[i]] === 4 ? 1 : 0;
      for (const [u, w] of [[0, 0], [1, 0], [0, 1], [0.5, 0.5], [0.5, 0], [0, 0.5], [0.33, 0.33]]) {
        const x = [0, 1, 2].map((a) => p[a] * (1 - u - w) + q[a] * u + r[a] * w) as [number, number, number];
        const h = dot(x, axis);
        const far = Math.sqrt(Math.max(0, dot(x, x) - h * h));
        swept[layer.has(k) ? 'layer' : 'rest'].set(`${cone} ${Math.round(h / 0.01)} ${Math.round(far / 0.01)}`, [h, far, cone]);
      }
    }
  });
  let least = Infinity;
  for (const a of swept.layer.values()) for (const b of swept.rest.values()) {
    if (a[2] || b[2]) least = Math.min(least, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  expect(least).toBeGreaterThan(0.03);
}, 120_000);
