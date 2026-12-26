import { beforeAll, describe, expect, it } from 'vitest';
import { buildBallParts } from '../../src/gear3/render/ball';
import { meshVolume, toManifold } from '../../src/gear3/render/ballSolid';
import { loadManifoldKernel } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 30_000);

describe('Gear Ball meshes', () => {
  const parts = buildBallParts();
  const meshes = Object.entries(parts).flatMap(([k, p]) => [
    ...p.black.map((mesh, i) => ({ name: `${k} black ${i}`, mesh })),
    ...p.tiles.map(({ mesh }, i) => ({ name: `${k} tile ${i}`, mesh })),
  ]);

  it.each(meshes)('$name is a closed, outward-facing solid with matching normals', ({ mesh }) => {
    const v = meshVolume(mesh);
    expect(v).toBeGreaterThan(0);
    const solid = toManifold(wasm, mesh);
    expect(solid.status()).toBe('NoError');
    expect(solid.volume()).toBeCloseTo(v, 5);
    expect(solid.genus()).toBe(0);
    const pieces = solid.decompose();
    expect(pieces).toHaveLength(1);
    solid.delete();

    // Smooth shading: every vertex normal is a unit vector close to the normal of each triangle around it.
    const { positions: p, normals: n, indices: x } = mesh;
    let worst = 1;
    for (let t = 0; t < x.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => x[t + k] * 3);
      const u = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
      const w = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
      const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...g);
      if (l < 2e-6) continue; // slivers have no reliable direction
      for (const q of [a, b, c]) {
        expect(Math.abs(Math.hypot(n[q], n[q + 1], n[q + 2]) - 1)).toBeLessThan(1e-4);
        worst = Math.min(worst, (g[0] * n[q] + g[1] * n[q + 1] + g[2] * n[q + 2]) / l);
      }
    }
    expect(worst).toBeGreaterThan(Math.cos((30 * Math.PI) / 180));
  });
});
