import { describe, expect, it } from 'vitest';
import { CALVIN_HOUSES } from '../../src/gridmods/calvin';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { checkBodies } from './bodies';

const IDS = Object.keys(CALVIN_HOUSES) as GridModId[];
/** Pieces of each body, in the order the draft lists the bodies. */
const BODIES: Record<string, readonly number[]> = {
  // see-through cube, black Fisher cube
  'calvins-4x4-inverted-glassy-house-cube-v3': [28, 28],
  'calvins-4x4-inverted-glassy-house-cube-v4': [28, 28],
  // cabin, hull: the cabin's middle piece has no outside
  'calvins-noah-ark-4x4': [19, 37],
  // plain cube, turned cube
  'calvins-sydney-opera-house-3x3-v1': [17, 9],
  'calvins-sydney-opera-house-3x3-v2': [9, 17],
};

checkBodies(IDS);

describe.each(IDS)("Calvin's house %s", (id) => {
  const model = new Model(specOf(id));

  it('takes its pieces from two bodies', () => {
    const count = model.spec.bodies.map((_, b) => model.pieces.filter((p) => p.block.body === b).length);
    expect(count).toEqual(BODIES[id]);
  });

  it('mixes every piece and uses every layer, over several scrambles', () => {
    const solved = State.solved(model);
    const moved = new Set<number>();
    const used = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        used.add(t.grip);
        expect(s.apply(t)).toBe(true);
      }
      model.pieces.forEach((_, k) => {
        if (String(s.matrix(k)) !== String(solved.matrix(k))) moved.add(k);
      });
    }
    expect(used.size).toBe(model.spec.grips.length);
    expect(moved.size).toBe(model.pieces.length);
  });
});
