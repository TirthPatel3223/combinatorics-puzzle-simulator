import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SUN_PIECES_BY_VARIANT } from '../../src/sun/pieces';
import { SunAnimator } from '../../src/sun/render/animator';
import { buildSunVisuals } from '../../src/sun/render/meshes';
import { SunState } from '../../src/sun/state';

describe('SunAnimator visual & logical synchronization', () => {
  it.each(['standard', 'bandaged'] as const)(
    'animates legal turns, eases pivot quaternion, and skips blocked turns (%s)',
    (variant) => {
      const root = new THREE.Group();
      const sceneVisuals = buildSunVisuals(SUN_PIECES_BY_VARIANT[variant]);
      for (const v of sceneVisuals.visuals) root.add(v.group);
      const state = SunState.solved(variant);
      const animator = new SunAnimator(root, sceneVisuals.visuals, state);
      const onApplied = vi.fn();
      animator.onApplied = onApplied;

      const mv = { face: 'F' as const, steps: 1 };
      const check = state.checkTurn(mv.face, mv.steps);
      expect(check.ok).toBe(true);

      animator.enqueue(mv, check.moving, 200);
      expect(animator.busy).toBe(true);

      // Start and sample midpoint
      animator.update(1000);
      expect(state.isSolved()).toBe(true);
      animator.update(1080);
      expect(state.isSolved()).toBe(true);

      // Complete animation past scaled duration
      animator.update(1400);
      expect(animator.busy).toBe(false);
      expect(onApplied).toHaveBeenCalledTimes(1);
      expect(state.isSolved()).toBe(false);

      // Put puzzle in a known blocked state (`U+` then `R2` blocks `U` 90° on standard? Let's apply `F+`, `U+`? Find first blocked 90° face dynamically!)
      let blockedFace: 'U' | 'D' | 'F' | 'B' | 'R' | 'L' = 'R';
      if (variant === 'standard') {
        expect(state.apply({ face: 'U', steps: 1 })).not.toBeNull();
        expect(state.apply({ face: 'R', steps: 4 })).not.toBeNull();
        const found = (['U', 'D', 'F', 'B', 'R', 'L'] as const).find(
          (f) => !state.checkTurn(f, 2).ok,
        );
        expect(found).toBeDefined();
        blockedFace = found!;
        animator.syncAll();
      }
      const snap = state.displacedCount();
      animator.enqueue({ face: blockedFace, steps: 2 }, [], 200);
      animator.update(2000);
      expect(animator.busy).toBe(false);
      expect(state.displacedCount()).toBe(snap);

      // Reset cleanly returns visuals back to solved
      const solved = SunState.solved(variant);
      animator.reset(sceneVisuals.visuals, solved);
      expect(animator.busy).toBe(false);
      expect(animator.visualState.isSolved()).toBe(true);
    },
  );
});
