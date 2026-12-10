import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupAnimator } from '../../src/mixup/render/animator';
import { buildMixupVisuals } from '../../src/mixup/render/meshes';
import { MixupState } from '../../src/mixup/state';

describe('MixupAnimator lifecycle', () => {
  it('animates queued outer and middle moves sequentially without drift', () => {
    const spec = getMixupSpec('3x3-mixup');
    const st = MixupState.solved(spec);
    const root = new THREE.Group();
    const sceneVis = buildMixupVisuals(spec, st.pieces);
    const animator = new MixupAnimator(root, sceneVis.visuals, st);

    const applied: string[] = [];
    animator.onApplied = (m) => applied.push(`${m.slice}:${m.steps}`);

    animator.enqueue({ slice: 'E', steps: 1 }, 120);
    animator.enqueue({ slice: 'U', steps: 1 }, 120);
    expect(animator.busy).toBe(true);

    // Complete first turn
    animator.update(0);
    animator.update(100);
    animator.update(300);
    expect(applied).toEqual(['E:1']);
    expect(animator.busy).toBe(true);

    // Complete second turn
    animator.update(301);
    animator.update(600);
    expect(applied).toEqual(['E:1', 'U:1']);
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved().solved).toBe(false);

    sceneVis.dispose();
  });

  it('animates a multi-move scramble progressively from solved rather than snapping immediately', () => {
    const spec = getMixupSpec('3x3-mixup-30deg');
    const st = MixupState.solved(spec);
    const root = new THREE.Group();
    const sceneVis = buildMixupVisuals(spec, st.pieces);
    const animator = new MixupAnimator(root, sceneVis.visuals, st);

    const moves = [
      { slice: 'M' as const, steps: 1 },
      { slice: 'U' as const, steps: 1 },
      { slice: 'S' as const, steps: -1 },
    ];
    for (const m of moves) animator.enqueue(m, 155);

    expect(animator.busy).toBe(true);
    expect(animator.visualState.isSolved().solved).toBe(true);

    // Mid-first-turn: animator is busy and only partially turned
    animator.update(0);
    animator.update(40);
    expect(animator.busy).toBe(true);
    expect(animator.visualState.isSolved().solved).toBe(true);

    // Advance frame-by-frame until queue completes
    let t = 40;
    while (animator.busy && t < 5000) {
      t += 50;
      animator.update(t);
    }
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved().solved).toBe(false);

    sceneVis.dispose();
  });
});
