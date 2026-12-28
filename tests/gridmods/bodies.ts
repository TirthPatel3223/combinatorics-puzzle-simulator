import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { BARE, type GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import { specOf } from '../../src/gridmods/specs';

/** Builds the meshes of some puzzles. In several test files, so that they run side by side. */
export function checkBodies(ids: readonly GridModId[]): void {
  describe('bodies', () => {
    it.each(ids.map((id) => [id] as const))('%s has whole meshes inside its body', async (id) => {
      const wasm = await Module();
      wasm.setup();
      const model = new Model(specOf(id));
      const reach = model.radius + 0.02;
      const [x, y, z] = model.spec.middle;
      let i = 0;
      let colored = 0;
      let bare = 0;
      for (const b of pieceBuilder(wasm, model, model.pieces)) {
        expect(b.indices.length, `piece ${i}`).toBeGreaterThan(30);
        expect(b.paint.length * 3).toBe(b.positions.length);
        if (b.paint.some((p) => p >= 0)) colored++;
        bare += b.faults;
        // Stickerless: coloured all the way through.
        const { look, bodies } = model.spec;
        const own = bodies[model.pieces[i].block.body].skin;
        if (own === 'paint' || (!own && look.skin === 'paint' && look.border === 0)) expect(b.paint.some((p) => p < 0), `piece ${i}`).toBe(false);
        let far = 0;
        for (let k = 0; k < b.positions.length; k += 3) far = Math.max(far, Math.hypot(b.positions[k] - x, b.positions[k + 1] - y, b.positions[k + 2] - z));
        expect(far, `piece ${i}`).toBeLessThanOrEqual(reach);
        i++;
      }
      expect(i).toBe(model.pieces.length);
      // The panel leaves these out of its count of the stickers: those of the table, and those the model has counted itself (look.inner).
      if (model.stickerCount) expect(bare).toBe((BARE[id] ?? 0) + model['slivers']);
      // Every piece shows a colour, but for slivers.
      expect(colored).toBeGreaterThanOrEqual(0.9 * i);
    });
  });
}
