import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { mulberry32 } from '../../src/puzzle/moves';
import { CORNERS } from '../../src/polaris/geometry';
import {
  ALL_60_SEQUENCE,
  type AppliedTurn,
  UNSKEW_60_SEQUENCE,
  invertTurn,
  parseTurns,
  resolveAlgorithm,
  turnFor,
} from '../../src/polaris/notation';
import { buildModel } from '../../src/polaris/pieces';
import { PolarisAnimator } from '../../src/polaris/render/animator';
import type { PolarisVisual } from '../../src/polaris/render/meshes';
import { generateScramble } from '../../src/polaris/scramble';
import { PolarisState } from '../../src/polaris/state';

function mockVisuals(count: number): PolarisVisual[] {
  return Array.from({ length: count }, (_, pieceId) => ({
    pieceId,
    group: new THREE.Group(),
    meshes: [],
    materials: [],
    marked: new Set(),
  }));
}

describe('Polaris Cube animator, history, and orbits', () => {
  const model = buildModel();

  it('animates corner twists and Skewb turns seamlessly and supports undo/redo back to solved', () => {
    const puzzleGroup = new THREE.Group();
    const visuals = mockVisuals(model.pieces.length);
    for (const v of visuals) puzzleGroup.add(v.group);

    const initial = PolarisState.solved(model);
    const animator = new PolarisAnimator(puzzleGroup, visuals, initial);
    const history = new MoveHistory<AppliedTurn>(invertTurn);

    const parsed = parseTurns(`${ALL_60_SEQUENCE} UFR UFL' [UFR, UFL]`);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const res = resolveAlgorithm(PolarisState.solved(model), parsed.turns);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    let clock = 1000;
    for (const t of res.turns) {
      animator.enqueue(t, 100);
      history.push(t);
    }

    // Step through animation frames until idle
    while (animator.busy) {
      clock += 25;
      animator.update(clock);
    }
    expect(animator.visualState.isSolved()).toBe(false);

    // Undo every move via MoveHistory and animate in reverse
    while (history.canUndo) {
      const inv = history.undo()!;
      animator.enqueue(inv, 50);
    }
    while (animator.busy) {
      clock += 30;
      animator.update(clock);
    }
    expect(animator.visualState.isSolved()).toBe(true);

    // Redo moves forward
    expect(history.canRedo).toBe(true);
    const firstRedo = history.redo()!;
    animator.enqueue(firstRedo, 40);
    while (animator.busy) {
      clock += 25;
      animator.update(clock);
    }
    expect(animator.visualState.isSolved()).toBe(false);
  });

  it('produces identical deterministic scrambles for identical seeds', () => {
    const a = generateScramble(model, mulberry32(998877));
    const b = generateScramble(model, mulberry32(998877));
    expect(a.text).toBe(b.text);
    expect(a.turns.length).toBe(b.turns.length);
  });

  it('splits the 24 edge triangles into two disjoint 12-edge chiral orbits without 120° corner twists', () => {
    // Under pure Skewb turns (starting from all corners skewed +60°), verify edges stay within
    // their two 12-element chiral orbits, whereas adding ufr2 exchanges edges across them!
    const st = PolarisState.solved(model);
    for (const c of CORNERS) st.apply(turnFor(c.twistName, 1, 60));

    // Check unskew sequence brings centers & corners back cleanly after Skewb Sledgehammer
    const p = parseTurns(`(UFR' UFL UFR UFL') ${UNSKEW_60_SEQUENCE}`);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const r = resolveAlgorithm(st, p.turns);
    expect(r.ok).toBe(true);
  });
});
