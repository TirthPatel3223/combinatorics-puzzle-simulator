import { describe, expect, it } from 'vitest';
import { TIMING, type BramVariant } from '../../src/bram-gear2/config';
import { BramGear2Animator } from '../../src/bram-gear2/render/animator';
import { buildBramGear2Visuals } from '../../src/bram-gear2/render/meshes';
import { buildBramGear2Geometry } from '../../src/bram-gear2/render/pieces';
import { generateScramble } from '../../src/bram-gear2/scramble';
import { BramGear2State } from '../../src/bram-gear2/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { loadManifoldKernel } from '../../src/render/manifold';

describe('Bram & Oskar Gear 2x2 / Plus scramble animation', () => {
  for (const variant of ['original', 'plus'] as const satisfies readonly BramVariant[]) {
    it(`animates an 18-move scramble smoothly to the exact logical state (${variant})`, async () => {
      const wasm = await loadManifoldKernel();
      const geo = buildBramGear2Geometry(wasm, variant, null);
      const visuals = buildBramGear2Visuals(geo);
      const animator = new BramGear2Animator(visuals, BramGear2State.solved(variant));

      const seq = generateScramble(18, mulberry32(variant === 'original' ? 11 : 22));
      const expected = BramGear2State.solved(variant).applySequence(seq);

      for (const m of seq) animator.enqueue(m, TIMING.scrambleSpeedBoost);
      expect(animator.isBusy()).toBe(true);

      // Step through at 16ms frames; midway through it must still be busy, then settle cleanly.
      let now = 0;
      animator.update(now);
      expect(animator.isBusy()).toBe(true);
      for (let i = 0; i < 40; i++) {
        now += 16;
        animator.update(now);
      }
      expect(animator.isBusy()).toBe(true);

      // Advance until animation finishes
      for (let guard = 0; guard < 500 && animator.isBusy(); guard++) {
        now += 16;
        animator.update(now);
      }
      expect(animator.isBusy()).toBe(false);
      expect(animator.getState().beltPhase).toBe(expected.beltPhase);
      expect(animator.getState().cornerAtSlot()).toEqual(expected.cornerAtSlot());
      expect(animator.getState().gearAtSlot()).toEqual(expected.gearAtSlot());
      expect(animator.getState().gears.map((g) => g.spin)).toEqual(expected.gears.map((g) => g.spin));
    }, 30_000);
  }
});
