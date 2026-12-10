import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PuppetAnimator } from '../../src/puppet/render/animator';
import { buildPuppetVisuals } from '../../src/puppet/render/meshes';
import { buildPuppetGeometry } from '../../src/puppet/render/pieces';
import { PuppetState, invertMove } from '../../src/puppet/state';
import { loadManifoldKernel } from '../../src/render/manifold';

describe('PuppetAnimator visual & logical synchronization', () => {
  it('animates turns around the offset core and supports undo/reset', async () => {
    const wasm = await loadManifoldKernel();
    const geom = buildPuppetGeometry(wasm, 'v2', false);
    const { visuals } = buildPuppetVisuals('v2', geom);
    const root = new THREE.Group();
    for (const v of visuals) root.add(v.group);

    const state = PuppetState.solved('v2');
    const animator = new PuppetAnimator(root, visuals, state);
    const onApplied = vi.fn();
    animator.onApplied = onApplied;

    const chk = state.checkTurn('M', 1, 'slice');
    expect(chk.ok).toBe(true);
    animator.enqueue(chk.move, chk.moving, 200);
    expect(animator.busy).toBe(true);

    animator.update(1000);
    expect(state.isSolved(true)).toBe(true);
    animator.update(1100);
    expect(state.isSolved(true)).toBe(true);
    animator.update(1300);
    expect(animator.busy).toBe(false);
    expect(onApplied).toHaveBeenCalledTimes(1);
    expect(state.isSolved(true)).toBe(false);

    // Undo via inverse move
    const inv = invertMove(chk.move);
    const invChk = state.checkTurn(inv.axis, inv.turns, 'slice', inv.layers);
    expect(invChk.ok).toBe(true);
    animator.enqueue(invChk.move, invChk.moving, 150);
    animator.update(2000);
    animator.update(2300);
    expect(state.isSolved(true)).toBe(true);

    animator.reset(visuals, PuppetState.solved('v2'));
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved(true)).toBe(true);
  });
});
