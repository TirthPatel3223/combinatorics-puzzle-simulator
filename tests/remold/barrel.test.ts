import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/puzzle/vec';
import { FIT } from '../../src/remold/config';
import { Model } from '../../src/remold/model';
import { buildPieces } from '../../src/remold/render/csg';
import { specOf } from '../../src/remold/specs';

/** The real Barrel Redi has eight corners and twelve edges and nothing else: no scraps where the cuts meet in the middle of a face. */
describe('MFJS Barrel Redi Cube', () => {
  const model = new Model(specOf('mfjs-barrel-redi'));
  const { r, half } = FIT.barrelRedi;
  const layers = (p: { sides: readonly number[] }) => p.sides.filter((s) => s > 0).length;

  it('has eight corners and twelve edges', () => {
    expect(model.pieces.filter((p) => layers(p) === 1)).toHaveLength(8);
    expect(model.pieces.filter((p) => layers(p) === 2)).toHaveLength(12);
    expect(model.pieces).toHaveLength(20);
  });

  it('shows eight pieces above and below, and eight round the middle of each side', () => {
    /** The pieces met on small and large circles round a point of the outside. */
    const around = (at: (x: number, y: number) => Vec3) => {
      const seen = new Set<string>();
      for (const radius of [0.03, 0.06, 0.12, 0.25, 0.45, 0.6, 0.8]) for (let i = 0; i < 720; i++) {
        const t = (i * Math.PI) / 360;
        const cell = model.cellOf(at(radius * Math.cos(t), radius * Math.sin(t)));
        if (cell && layers(cell)) seen.add(cell.sides.join());
      }
      return seen.size;
    };
    for (const s of [1, -1]) {
      expect(around((x, y) => [x, s * (half - 1e-4), y])).toBe(8);
      const out = (x: number) => s * Math.sqrt((r - 1e-4) ** 2 - x * x);
      expect(around((x, y) => [x, y, out(x)])).toBe(8);
      expect(around((x, y) => [out(x), y, x])).toBe(8);
    }
  });

  it('has a small hole in the middle of each face', () => {
    for (const p of [[0, half, 0], [0, -half, 0], [r, 0, 0], [-r, 0, 0], [0, 0, r], [0, 0, -r]] as Vec3[]) {
      const cell = model.cellOf([p[0] * 0.999, p[1] * 0.999, p[2] * 0.999]);
      expect(cell && layers(cell)).toBe(0);
      expect(model.colorAt(p)).toBeNull();
    }
  });

  it('is of one colour all the way through, piece by piece', { timeout: 120_000 }, async () => {
    const wasm = await Module();
    wasm.setup();
    buildPieces(wasm, model).forEach((b, i) => {
      const { sites } = model.pieces[i];
      expect(new Set(sites.map((s) => s.color)).size).toBe(1);
      expect([...new Set(b.paint)]).toEqual([sites[0].color]);
    });
    // Five pieces of each colour: two corners and three edges.
    expect([0, 1, 2, 3].map((c) => model.pieces.filter((p) => p.sites[0].color === c).length)).toEqual([5, 5, 5, 5]);
  });
});
