import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { parseTurns, resolveTurn } from '../../src/insanity/notation';
import { INSANITY_PIECES } from '../../src/insanity/pieces';
import { InsanityAnimator } from '../../src/insanity/render/animator';
import { buildInsanityVisuals } from '../../src/insanity/render/meshes';
import { InsanityState } from '../../src/insanity/state';

describe('InsanityAnimator visual & logical synchronization', () => {
  it('animates legal stops, eases pivot quaternion, and skips blocked turns', () => {
    const root = new THREE.Group();
    const { visuals } = buildInsanityVisuals(INSANITY_PIECES);
    for (const v of visuals) root.add(v.group);
    const state = InsanityState.solved();
    const animator = new InsanityAnimator(root, visuals, state);
    const onApplied = vi.fn();
    animator.onApplied = onApplied;

    const parsed = parseTurns('U1');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const resolved = resolveTurn(state, parsed.turns[0]);
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;

    animator.enqueue(resolved.turn, 200);
    expect(animator.busy).toBe(true);

    animator.update(1000);
    expect(state.isSolved()).toBe(true);
    animator.update(1080);
    expect(state.isSolved()).toBe(true);

    animator.update(1400);
    expect(animator.busy).toBe(false);
    expect(onApplied).toHaveBeenCalledTimes(1);
    expect(state.isSolved()).toBe(false);

    // After U1 (82.8° CW), axis L (0) was unlocked while F (2) is bandaged.
    const blocked = state.blockedAxes();
    expect(blocked.length).toBeGreaterThan(0);
    const snap = [...state.orient];
    animator.enqueue({ axis: blocked[0], dir: 1, angle: -1.4, stopIndex: 1 }, 200);
    animator.update(2000);
    expect(animator.busy).toBe(false);
    expect(state.orient).toEqual(snap);

    const fresh = InsanityState.solved();
    animator.reset(visuals, fresh);
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved()).toBe(true);
  });
});
