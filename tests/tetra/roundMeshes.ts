import { describe, expect, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { tetraModel } from '../../src/tetra/pieces';
import { buildVisuals, roundSolids } from '../../src/tetra/render/meshes';
import { generateScramble } from '../../src/tetra/scramble';
import { TETRA_IDS, TETRA_SPECS } from '../../src/tetra/specs';
import { TetraState } from '../../src/tetra/state';
import { clashes, closedSolids } from '../../tools/tetra/solids';

/** The round puzzles are many: every file takes its share of them, so that they run side by side. */
export function checkRound(part: number, parts: number): void {
  describe.each(TETRA_IDS.filter((id) => TETRA_SPECS[id].round).filter((_, i) => i % parts === part))('%s meshes', (id) => {
    const model = tetraModel(id);

    it('turns without two parts touching, solved and after a turn', async () => {
      const solids = closedSolids(await loadManifoldKernel(), model);
      const s = TetraState.solved(model);
      const bad: string[] = [];
      for (const angles of [[0, 0.23, 0.5], [0.37]]) {
        for (const t of angles) for (const [pair, v] of clashes(model, solids, s, t)) if (v >= 0.05) bad.push(`${pair} at ${t}: ${v.toFixed(2)} mm3`);
        s.apply(s.stepTurn(0, 1));
      }
      expect(bad).toEqual([]);
    }, 110_000);

    it('has no two parts in one place after a scramble', async () => {
      const solids = closedSolids(await loadManifoldKernel(), model);
      const bad = [...clashes(model, solids, generateScramble(model, 7).state, 0)].filter(([, v]) => v >= 0.05).map(([pair, v]) => `${pair}: ${v.toFixed(2)} mm3`);
      expect(bad).toEqual([]);
    }, 110_000);

    it('gives every coloured face of a stickered puzzle its sticker', async () => {
      const visuals = buildVisuals(model, roundSolids(await loadManifoldKernel(), model));
      expect(visuals).toHaveLength(model.pieces.length);
      if (!model.spec.look.stickerless) for (const v of visuals) expect(v.stickers.length, `${v.id}`).toBe(model.pieces[v.id].stickers.length);
    }, 110_000);
  });
}
