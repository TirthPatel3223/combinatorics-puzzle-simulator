import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { ShapeModId } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { buildPieces } from '../../src/shapemods/render/csg';
import { specOf } from '../../src/shapemods/specs';

/** Builds the meshes of some puzzles. In several test files, so that they run side by side. */
export function checkBodies(ids: readonly ShapeModId[]): void {
  describe('bodies', () => {
    it.each(ids.map((id) => [id] as const))('%s has whole meshes, and no sticker in two parts', async (id) => {
      const wasm = await Module();
      wasm.setup();
      const model = new Model(specOf(id));
      const reach = model.radius + 0.011;
      const [x, y, z] = model.spec.middle ?? [0, 0, 0];
      let stickers = 0;
      buildPieces(wasm, model, model.pieces).forEach((b, i) => {
        stickers += new Set(b.paint.filter((p) => p >= 0)).size;
        expect(b.indices.length, `piece ${i}`).toBeGreaterThan(30);
        expect(b.faults, `piece ${i}`).toBe(0);
        expect(b.paint.length * 3).toBe(b.positions.length);
        // Stickerless: coloured all the way through.
        if (model.spec.look.skin === 'paint') expect(b.paint.some((p) => p < 0), `piece ${i}`).toBe(false);
        for (let k = 0; k < b.positions.length; k += 3) {
          const far = Math.hypot(b.positions[k] - x, b.positions[k + 1] - y, b.positions[k + 2] - z);
          if (!(far <= reach)) expect(far, `piece ${i}`).toBeLessThanOrEqual(reach);
        }
      });
      if (!model.spec.look.skin) expect(stickers).toBe(model.stickerCount);
    });
  });
}
