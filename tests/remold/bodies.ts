import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { dot, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { BARE, type RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { mulberry32, scramble } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State } from '../../src/remold/state';
import { gap } from '../../src/remold/surface';
import { buildPieces } from '../../src/remold/render/csg';

/**
 * Pieces with a sticker in several parts or without one: a Pillowed Skewb's centre wears five parts and a Dinomorphix corner a ring and a
 * panel, as the real ones do, and the core of the Pitcher 4-Corner Cube two on each face; between the uneven cuts of the Master F Skewb, round the
 * discs of the Pentacle Cube, on the ghosts and on shifted or turned mechanisms some pieces show a sliver too thin for a sticker.
 */
const SPLIT: Partial<Record<RemoldId, number>> = {
  'z-pillowed-skewb': 6,
  'calvins-bai-niao': 10,
  'traiphums-dinomorphix': 12,
  'lanlan-squished-skewb': 2,
  'dayan-master-f-skewb': 83,
  'qiyi-pentacle': 12,
  'pitcher-4-corner': 1,
  'manqube-icosahedron-skewb': 2,
  'manqube-rhombic-kilominx': 6,
  'ghost-gigaminx': 18,
  'ghost-megaminx': 6,
  'ji-ghost-fto': 3,
  'lee-mirror-skewb': 3,
  'lefun-ghost-pyraminx': 1,
  'manish-curvy-copter-mirror': 8,
  'manish-hexaminx-ghost': 2,
  'manish-rhomdo-ghost-skewb': 1,
};

/**
 * Builds the final meshes of some puzzles (every `step`-th piece) and checks that they are whole, stay in the body, carry stickers in one
 * piece each, and clear every cut. A cut is a surface of revolution about the axis of its turn, so a layer whose points all lie on their own
 * side of it cannot touch the rest at any angle of the turn. In several test files, so that they run side by side.
 */
export function checkBodies(ids: readonly RemoldId[], step = 1): void {
  describe('bodies', () => {
    it.each(ids.map((id) => [id] as const))('%s has whole meshes that clear each other', { timeout: 240_000 }, async (id) => {
      const wasm = await Module();
      wasm.setup();
      const model = new Model(specOf(id));
      const { spec } = model;
      const chosen = [...model.pieces.keys()].filter((i) => i % step === 0);
      const built = buildPieces(wasm, model, chosen.map((i) => model.pieces[i]));
      const points = built.map((b, k): Vec3[] => {
        expect(b.indices.length, `piece ${chosen[k]}`).toBeGreaterThanOrEqual(12);
        expect(b.paint.length * 3).toBe(b.positions.length);
        // Stickerless: coloured all the way through.
        if (spec.look.paint) expect(b.paint.some((p) => p < 0), `piece ${chosen[k]}`).toBe(false);
        const count = b.positions.length / 3;
        const at = (i: number): Vec3 => [b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]];
        for (const x of b.positions) if (!Number.isFinite(x)) expect.fail(`piece ${chosen[k]} has a point nowhere`);
        const every = Math.max(1, Math.floor(count / 500));
        const list = Array.from({ length: Math.floor(count / every) }, (_, i) => i * every)
          // The Windmill's cones have a test of their own.
          .filter((i) => !spec.posts || b.paint[i] !== 4)
          .map(at);
        // Stickers stand out a little.
        expect(Math.max(...list.map((p) => model.under(p).h)), `piece ${chosen[k]}`).toBeLessThan(0.012);
        return list;
      });
      if (step === 1 && BARE[id]) expect(built.flatMap((b) => b.parts).filter((n) => n === 0).length).toBe(BARE[id]);
      if (step === 1) expect(built.filter((b) => b.parts.some((n) => n !== 1)).length).toBe(SPLIT[id] ?? 0);
      for (const seed of [1, 2]) {
        const state = State.solved(model);
        for (const t of scramble(model, mulberry32(seed))) expect(state.apply(t)).toBe(true);
        spec.grips.forEach((g, grip) => {
          const members = state.members(grip);
          if (!members) return;
          const layer = new Set(members);
          let worst = Infinity;
          points.forEach((list, k) => {
            const m = state.matrix(chosen[k]);
            for (const p of list) {
              const q = mat3Vec(m, p);
              // Straight above the middle both sides of a cone's tip are far away.
              if (dot(q, q) < 1e-4) continue;
              const side = Math.min(...g.region.map(([s, x]) => gap(s, q) * x));
              worst = Math.min(worst, layer.has(chosen[k]) ? side : -side);
            }
          });
          expect(worst, `${g.name} after scramble ${seed}`).toBeGreaterThan(-1e-4);
        });
      }
    });
  });
}
