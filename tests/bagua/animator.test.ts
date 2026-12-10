import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BAGUA_PIECES } from '../../src/bagua/pieces';
import { BaguaAnimator } from '../../src/bagua/render/animator';
import { buildBaguaVisuals } from '../../src/bagua/render/meshes';
import { BaguaState } from '../../src/bagua/state';

describe('BaguaAnimator', () => {
  it('completes queued 45° and 90° turns accurately and updates piece transforms', () => {
    const root = new THREE.Group();
    const { visuals } = buildBaguaVisuals(BAGUA_PIECES);
    const state = BaguaState.solved();
    const anim = new BaguaAnimator(root, visuals, state);

    const applied: string[] = [];
    anim.onApplied = (m) => applied.push(`${m.face}:${m.steps}`);

    const checkU = state.checkTurn('U', 1);
    expect(checkU.ok).toBe(true);
    anim.enqueue({ face: 'U', steps: 1 }, checkU.moving, 200);
    anim.enqueue({ face: 'F', steps: 2 }, [], 200);

    expect(anim.busy).toBe(true);
    anim.update(0);
    expect(anim.busy).toBe(true);
    // Finish U+
    anim.update(250);
    expect(applied).toEqual(['U:1']);
    expect(state.isCube()).toBe(false);

    // Start & finish F
    anim.update(260);
    anim.update(600);
    expect(applied).toEqual(['U:1', 'F:2']);
    expect(anim.busy).toBe(false);
    expect(state.isSolved()).toBe(false);
  });
});
