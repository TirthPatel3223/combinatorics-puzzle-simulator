import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { Model, solidOf, wallsOf } from '../../src/gridmods/model';
import { stickerOutline } from '../../src/gridmods/render/outline';
import { GAP, buildFlat } from '../../src/gridmods/render/rounded';
import { specOf } from '../../src/gridmods/specs';
import { type Vec3, cross, dot, length, scale, sub } from '../../src/puzzle/vec';

describe('stickers in the middle of their pieces', () => {
  it.each([['calvins-4x4-windmill-cube-extreme'], ['chester-4x4-windmill-ultimate-cube']] as const)('%s: as much flat plastic on every side of a sticker, beside sharp and blunt edges', (id) => {
    const { spec, pieces } = new Model(specOf(id));
    const even = spec.look.border - spec.look.round - GAP;
    let stickers = 0;
    for (const piece of pieces) {
      const built = buildFlat(spec, piece);
      const top = [...new Set(built.indices.slice(built.stickersFrom))].map((v) => ({ p: [0, 1, 2].map((k) => built.positions[3 * v + k]) as unknown as Vec3, n: [0, 1, 2].map((k) => built.normals[3 * v + k]) as unknown as Vec3 }));
      for (const f of solidOf(spec, piece.block, GAP + spec.look.round, spec.look.round)) {
        const own = 'face' in f.tag ? top.filter(({ n }) => dot(n, f.n) > 0.9999) : [];
        if (!own.length) continue;
        stickers++;
        f.pts.forEach((a, i) => {
          const side = sub(f.pts[(i + 1) % f.pts.length], a);
          if (length(side) < 1e-3) return;
          const out = scale(cross(side, f.n), 1 / length(side));
          expect(dot(out, a) - Math.max(...own.map(({ p }) => dot(out, p)))).toBeCloseTo(even, 4);
        });
      }
    }
    expect(stickers).toBe(96);
  });

  it('the Penrose Mirror: every sticker reaches the border at both ends of its piece', async () => {
    const wasm = await Module();
    wasm.setup();
    const model = new Model(specOf('manqube-4x4-penrose-mirror'));
    const { border } = model.spec.look;
    for (const piece of model.pieces) {
      const walls = wallsOf(model.spec, piece.block);
      for (const face of piece.faces) {
        const { chart, loops } = stickerOutline(wasm, model, piece, face);
        const points = loops.flat().map(([x, y]) => chart.from(x, y, 0));
        const own = piece.solid.filter((f) => 'face' in f.tag && f.tag.face === face).flatMap((f) => f.pts);
        for (const w of walls) {
          // Only walls that this side of the piece runs up to.
          if (own.filter((p) => w.d - dot(w.n, p) < 1e-6).length < 2) continue;
          expect(w.d - Math.max(...points.map((p) => dot(w.n, p)))).toBeCloseTo(border, 2);
        }
      }
    }
  });
});
