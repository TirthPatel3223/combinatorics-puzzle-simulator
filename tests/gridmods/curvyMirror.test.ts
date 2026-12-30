import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { Model, wallsOf } from '../../src/gridmods/model';
import { stickerOutline } from '../../src/gridmods/render/outline';
import { specOf } from '../../src/gridmods/specs';
import { across, dip, gap, normalAt } from '../../src/gridmods/surface';
import type { Vec3 } from '../../src/puzzle/vec';

describe('the Curvy Mirror', () => {
  const model = new Model(specOf('manqube-3x5x7-curvy-mirror-cube'));
  const strips = model.spec.bodies[0].faces.flatMap(({ s }) => (s.kind === 'scoop' ? [s] : []));

  it('knows the true distance to its strips, also where one is nearly level with a side', () => {
    expect(strips).toHaveLength(12);
    for (const s of strips) {
      for (const along of [-0.98, -0.7, -0.3, 0.1, 0.5, 0.9, 0.98]) {
        for (const t of [0.05, 0.3, 0.6, 0.95]) {
          const [x, y] = [dip(s.r, along)[0] * across(s.dent, t), dip(s.r, -along)[0] * t];
          const on = [0, 1, 2].map((k) => s.at[k] + along * s.a[k] + (1 - x) * s.u[k] + (1 - y) * s.w[k]) as unknown as Vec3;
          expect(Math.abs(gap(s, on))).toBeLessThan(1e-6);
          const n = normalAt(s, on);
          // As deep as the rounded edges go.
          const under = [0, 1, 2].map((k) => on[k] - 0.012 * n[k]) as unknown as Vec3;
          expect(gap(s, under)).toBeCloseTo(-0.012, 4);
        }
      }
    }
  });

  it('has one whole sticker for every part, with its border on every side', async () => {
    const wasm = await Module();
    wasm.setup();
    const { border } = model.spec.look;
    let stickers = 0;
    for (const piece of model.pieces) {
      const walls = wallsOf(model.spec, piece.block);
      for (const face of piece.faces) {
        const { chart, loops } = stickerOutline(wasm, model, piece, face);
        expect(loops).toHaveLength(1);
        stickers++;
        const others = model.spec.bodies[piece.block.body].faces.filter((f) => f.s !== chart.s);
        for (const [x, y] of loops[0]) {
          const p = chart.from(x, y, 0);
          // The smallest get seven tenths of the border.
          for (const w of walls) expect(w.d - (w.n[0] * p[0] + w.n[1] * p[1] + w.n[2] * p[2])).toBeGreaterThan(0.69 * border);
          for (const f of others) expect(gap(f.s, p)).toBeLessThan(1e-6);
        }
      }
    }
    expect(stickers).toBe(model.stickerCount);
  });
});
