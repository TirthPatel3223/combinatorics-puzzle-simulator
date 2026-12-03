import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { CUBIE_UNIT } from '../../src/crazybad/config';
import { PIECES } from '../../src/crazybad/model';
import { invertMove, parseAlgorithm } from '../../src/crazybad/notation';
import { CrazyBadAnimator } from '../../src/crazybad/render/animator';
import { buildCrazyBadVisuals } from '../../src/crazybad/render/meshes';
import { buildCrazyBadGeometry } from '../../src/crazybad/render/pieces';
import { CrazyBadState, type Move } from '../../src/crazybad/state';

function drain(animator: CrazyBadAnimator, t0 = 0): number {
  let t = t0;
  for (let i = 0; i < 400 && animator.busy; i++) {
    animator.update(t);
    t += 40;
  }
  expect(animator.busy).toBe(false);
  return t;
}

describe('CrazyBadAnimator', () => {
  it('plays R2 and rotates the top right cap pieces smoothly to the bottom plane (iy = -5)', () => {
    const geo = buildCrazyBadGeometry(true);
    const visuals = buildCrazyBadVisuals(geo);
    const animator = new CrazyBadAnimator(visuals, CrazyBadState.solved());

    // Pick a top-right cap corner: homePos = [+3, +5, +3].
    const capUFR = PIECES.find((p) => p.isCap && p.homePos[0] === 3 && p.homePos[1] === 5 && p.homePos[2] === 3)!;
    const halfStep = CUBIE_UNIT * 0.5;
    expect(visuals[capUFR.id].group.position.y).toBeCloseTo(5 * halfStep, 5);

    // Mid-turn preview at t = 0.5 of R2 (90° CW about +X): (+3, +5, +3) -> (+3, +3, -5)
    animator.previewAt({ token: 'R', amount: 2 }, 0.5);
    expect(visuals[capUFR.id].group.position.x).toBeCloseTo(3 * halfStep, 5);
    expect(visuals[capUFR.id].group.position.y).toBeCloseTo(3 * halfStep, 5);
    expect(visuals[capUFR.id].group.position.z).toBeCloseTo(-5 * halfStep, 5);
    animator.previewAt(null);

    // Enqueue R2 and run to completion: (+3, +5, +3) -> (+3, -5, -3)
    animator.enqueue({ token: 'R', amount: 2 }, 120);
    drain(animator, 0);
    expect(visuals[capUFR.id].group.position.x).toBeCloseTo(3 * halfStep, 5);
    expect(visuals[capUFR.id].group.position.y).toBeCloseTo(-5 * halfStep, 5);
    expect(visuals[capUFR.id].group.position.z).toBeCloseTo(-3 * halfStep, 5);
    expect(animator.visualState.checkMove('U').ok).toBe(false);
  });

  it('round-trips undo and redo through the real animator', () => {
    const geo = buildCrazyBadGeometry(true);
    const visuals = buildCrazyBadVisuals(geo);
    const animator = new CrazyBadAnimator(visuals, CrazyBadState.solved());
    const history = new MoveHistory<Move>(invertMove);

    const parsed = parseAlgorithm("R2 D2 L2 D2 R2 U R F' 2R");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    let t = 0;
    for (const m of parsed.moves) {
      history.push(m);
      animator.enqueue(m, 60);
    }
    t = drain(animator, t);
    const afterKey = animator.visualState.stateKey();
    expect(animator.visualState.isSolved()).toBe(false);

    // Undo everything -> back to solved.
    while (history.canUndo) {
      const m = history.undo()!;
      animator.enqueue(m, 60);
    }
    t = drain(animator, t);
    expect(animator.visualState.isSolved()).toBe(true);

    // Redo everything -> exact same scrambled state.
    while (history.canRedo) {
      const m = history.redo()!;
      animator.enqueue(m, 60);
    }
    drain(animator, t);
    expect(animator.visualState.stateKey()).toBe(afterKey);
  });
});
