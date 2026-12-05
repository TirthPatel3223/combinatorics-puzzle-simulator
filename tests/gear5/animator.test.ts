import { describe, expect, it } from 'vitest';
import { TIMING } from '../../src/gear5/config';
import { Gear5Animator } from '../../src/gear5/render/animator';
import { buildGear5Visuals } from '../../src/gear5/render/meshes';
import { buildGear5Geometry } from '../../src/gear5/render/pieces';
import { generateScramble } from '../../src/gear5/scramble';
import { Gear5State } from '../../src/gear5/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { loadManifoldKernel } from '../../src/render/manifold';

describe('Gear 5x5x5 scramble animation', () => {
  it('animates a 22-move scramble sequence smoothly to the exact logical state', async () => {
    const wasm = await loadManifoldKernel();
    const geo = buildGear5Geometry(wasm);
    const visuals = buildGear5Visuals(geo);
    const animator = new Gear5Animator(visuals, Gear5State.solved());

    const seq = generateScramble(22, mulberry32(42));
    const expected = Gear5State.solved().applySequence(seq);

    for (const m of seq) animator.enqueue(m, TIMING.scrambleSpeedBoost);
    expect(animator.isBusy()).toBe(true);

    let now = 0;
    animator.update(now);
    expect(animator.isBusy()).toBe(true);
    for (let i = 0; i < 40; i++) {
      now += 16;
      animator.update(now);
    }
    expect(animator.isBusy()).toBe(true);

    for (let guard = 0; guard < 600 && animator.isBusy(); guard++) {
      now += 16;
      animator.update(now);
    }
    expect(animator.isBusy()).toBe(false);
    expect(animator.getState().pieces.map((p) => p.slot)).toEqual(expected.pieces.map((p) => p.slot));
    expect(animator.getState().pieces.map((p) => p.ori)).toEqual(expected.pieces.map((p) => p.ori));
  }, 30_000);
});
