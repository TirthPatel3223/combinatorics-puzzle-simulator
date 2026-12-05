import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TIMING } from '../../src/gear-shift/config';
import { CORNERS } from '../../src/gear-shift/geometry';
import { invertMove, parseAlgorithm } from '../../src/gear-shift/notation';
import { GearShiftAnimator } from '../../src/gear-shift/render/animator';
import type { CornerVisual } from '../../src/gear-shift/render/meshes';
import { generateScramble } from '../../src/gear-shift/scramble';
import { GearShiftState } from '../../src/gear-shift/state';
import { MoveHistory } from '../../src/puzzle/history';
import { mulberry32 } from '../../src/puzzle/moves';

function stubVisuals(): CornerVisual[] {
  return CORNERS.map((slot) => ({
    id: slot.id,
    slot,
    group: new THREE.Group(),
    bodyMat: new THREE.MeshPhysicalMaterial(),
    pickMesh: new THREE.Mesh(),
  }));
}

describe('Gear Shift animator (headless)', () => {
  it('plays an animated scramble move-by-move instead of jumping to the end state', () => {
    const visuals = stubVisuals();
    const anim = new GearShiftAnimator(visuals, GearShiftState.solved());
    const seq = generateScramble(10, mulberry32(123));
    const expected = GearShiftState.solved().applySequence(seq);

    for (const m of seq) anim.enqueue(m, TIMING.scrambleSpeedBoost);
    expect(anim.isBusy()).toBe(true);
    // Still at solved before frames advance!
    expect(anim.getState().isSolved()).toBe(true);

    // Advance mid-way: should be animating and partway through the scramble
    let now = 0;
    for (let i = 0; i < 8; i++) {
      now += 40;
      anim.update(now);
    }
    expect(anim.isBusy()).toBe(true);

    // Step to completion
    for (let i = 0; i < 200 && anim.isBusy(); i++) {
      now += 40;
      anim.update(now);
    }
    expect(anim.isBusy()).toBe(false);
    expect(anim.getState().equals(expected)).toBe(true);
    // All halves closed back to origin after scramble finishes
    for (const v of visuals) {
      expect(v.group.position.length()).toBeLessThan(1e-6);
    }
  });

  it('replays moves and undo/redo cleanly through the animator', () => {
    const visuals = stubVisuals();
    const anim = new GearShiftAnimator(visuals, GearShiftState.solved());
    const history = new MoveHistory(invertMove);
    const parsed = parseAlgorithm("U2 R' F3 G");
    if (!parsed.ok) throw new Error(parsed.error);

    let now = 0;
    const drain = () => {
      for (let i = 0; i < 200 && anim.isBusy(); i++) {
        now += 35;
        anim.update(now);
      }
      expect(anim.isBusy()).toBe(false);
    };

    for (const m of parsed.moves) {
      history.push(m);
      anim.enqueue(m, 1);
    }
    drain();
    const afterPlay = anim.getState().clone();
    expect(afterPlay.isSolved()).toBe(false);

    // Undo all moves -> back to solved
    while (history.canUndo) {
      const rev = history.undo()!;
      anim.enqueue(rev, 1.5);
    }
    drain();
    expect(anim.getState().isSolved()).toBe(true);

    // Redo all moves -> exact match with afterPlay
    while (history.canRedo) {
      const m = history.redo()!;
      anim.enqueue(m, 1.5);
    }
    drain();
    expect(anim.getState().equals(afterPlay)).toBe(true);
  });

  it('separates and re-closes halves smoothly when Hold Split Open is toggled', () => {
    const visuals = stubVisuals();
    const anim = new GearShiftAnimator(visuals, GearShiftState.solved());
    anim.setHoldSplitAxis('z', 0);
    anim.update(TIMING.splitToggleMs + 20);
    // Front corners (z = +1) moved +0.26, Back corners (z = -1) moved -0.26
    for (const v of visuals) {
      expect(Math.sign(v.group.position.z)).toBe(v.slot.signs[2]);
      expect(Math.abs(v.group.position.z)).toBeCloseTo(0.26, 3);
    }

    anim.setHoldSplitAxis(null, 500);
    anim.update(500 + TIMING.splitToggleMs + 20);
    for (const v of visuals) {
      expect(v.group.position.length()).toBeLessThan(1e-6);
    }
  });
});
