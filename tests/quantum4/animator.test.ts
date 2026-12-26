import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { formatAlgorithm, parseAlgorithm } from '../../src/quantum4/notation';
import { QUANTUM_PIECES } from '../../src/quantum4/pieces';
import { QuantumAnimator } from '../../src/quantum4/render/animator';
import { buildQuantumVisuals } from '../../src/quantum4/render/meshes';
import { buildAllPieceMeshSpecs } from '../../src/quantum4/render/pieces';
import { generateQuantumScramble } from '../../src/quantum4/scramble';
import { QuantumState } from '../../src/quantum4/state';
import { loadManifoldKernel } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

describe('QuantumAnimator sequential queue and visual synchronization', () => {
  it('plays every move in an algorithmic scramble in sequence instead of skipping', () => {
    const root = new THREE.Group();
    const visuals = buildQuantumVisuals(QUANTUM_PIECES, buildAllPieceMeshSpecs(QUANTUM_PIECES, wasm));
    for (const v of visuals.visuals) root.add(v.group);

    const logical = new QuantumState(QUANTUM_PIECES);
    const animator = new QuantumAnimator(root, visuals.visuals, logical.clone());
    const appliedMoves: string[] = [];
    const onDone = vi.fn((m) => appliedMoves.push(formatAlgorithm([m])));
    animator.onApplied = onDone;

    const scramble = generateQuantumScramble(42);
    expect(scramble.length).toBeGreaterThanOrEqual(15);

    for (const m of scramble) {
      const chk = logical.applyMut(m);
      expect(chk.ok).toBe(true);
      animator.enqueue(m, chk.moving, 120);
    }
    expect(animator.busy).toBe(true);
    expect(animator.queueLength).toBe(scramble.length);
    // At t = 0, visual state has not jumped to the end yet
    expect(animator.visualState.isSolved()).toBe(true);

    // Step frame-by-frame until the entire queue finishes
    let t = 1000;
    let frames = 0;
    while (animator.busy && frames < 10000) {
      animator.update(t);
      t += 40;
      frames++;
    }

    const solved = new QuantumState(QUANTUM_PIECES);
    expect(animator.busy).toBe(false);
    expect(appliedMoves.length).toBe(scramble.length);
    expect(appliedMoves.join(' ')).toBe(formatAlgorithm(scramble));
    expect(animator.visualState.surfaceDisplacementCount(solved)).toBe(
      logical.surfaceDisplacementCount(solved),
    );

    // Visual orientations on every piece match the logical final state
    for (const p of QUANTUM_PIECES) {
      const mLog = logical.orientation(p.id);
      const mVis = animator.visualState.orientation(p.id);
      for (let k = 0; k < 9; k++) {
        expect(mVis[k]).toBeCloseTo(mLog[k], 6);
      }
    }

    // Reset returns visuals back to solved
    animator.reset(visuals.visuals, new QuantumState(QUANTUM_PIECES));
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved()).toBe(true);
  });

  it('rejects blocked moves queued against stale state', () => {
    const root = new THREE.Group();
    const visuals = buildQuantumVisuals(QUANTUM_PIECES, buildAllPieceMeshSpecs(QUANTUM_PIECES, wasm));
    for (const v of visuals.visuals) root.add(v.group);

    const state = new QuantumState(QUANTUM_PIECES);
    const animator = new QuantumAnimator(root, visuals.visuals, state.clone());
    // Edge UR is bandaged from solved; animator must ignore an illegal turn
    animator.enqueue({ kind: 'edge', axis: 'UR', stop: 'q+' }, [], 150);
    animator.update(500);
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved()).toBe(true);

    // Legal commutator executes cleanly
    const comm = parseAlgorithm("R L F+ B- UR F UR F3- B+ L' R'");
    const runner = new QuantumState(QUANTUM_PIECES);
    for (const m of comm) {
      const chk = runner.applyMut(m);
      expect(chk.ok).toBe(true);
      animator.enqueue(m, chk.moving, 100);
    }
    let now = 1000;
    while (animator.busy) {
      animator.update(now);
      now += 60;
    }
    expect(animator.visualState.isCubeShape()).toBe(true);
    expect(animator.visualState.isSolved()).toBe(false);
  });
});
