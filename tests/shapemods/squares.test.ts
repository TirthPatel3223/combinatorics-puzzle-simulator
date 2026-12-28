import { describe, expect, it } from 'vitest';
import type { ShapeModId } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { parseTurns } from '../../src/shapemods/notation';
import { mulberry32, nextCut, openSteps, scramble } from '../../src/shapemods/scramble';
import { specOf } from '../../src/shapemods/specs';
import { SQUARES } from '../../src/shapemods/squares';
import { State, invertTurn, stepsOf } from '../../src/shapemods/state';
import { gap, normalAt, pillow, pillowAt, reach } from '../../src/shapemods/surface';
import { type Vec3, add, length, normalize, scale, sub } from '../../src/puzzle/vec';

const IDS = Object.keys(SQUARES) as (keyof typeof SQUARES)[];
const at = (id: ShapeModId, alg = '') => {
  const model = new Model(specOf(id));
  const state = State.solved(model);
  for (const t of parseTurns(model, alg)) expect(state.apply(t), alg).toBe(true);
  return { model, state };
};
/** How wide each piece of the top (1) or bottom (-1) layer is, in degrees, from its share of the points on the outside. */
const wedges = (id: ShapeModId, side: 1 | -1): number[] => {
  const spec = specOf(id);
  const rays = spec.cuts.flatMap((c) => (c.s.kind === 'plane' && c.within?.length === 1 && c.within[0][1] === side ? [Math.atan2((c.s as { n: Vec3 }).n[0], (c.s as { n: Vec3 }).n[2]) * (180 / Math.PI)] : []));
  const all = rays.flatMap((a) => [((a % 360) + 360) % 360, (((a + 180) % 360) + 360) % 360]).sort((a, b) => a - b);
  return all.map((a, i) => Math.round((((all[(i + 1) % all.length] - a + 360) % 360) || 360) * 10) / 10).sort((a, b) => a - b);
};
const times = (...groups: readonly (readonly [number, number])[]) => groups.flatMap(([n, w]) => Array<number>(n).fill(w));

describe('the plain Squares', () => {
  it('have the wedges of the real puzzles', () => {
    const one = times([4, 30], [4, 60]);
    const two = times([12, 30]);
    const five = times([12, 9], [8, 18], [4, 27]);
    const want: Record<keyof typeof SQUARES, readonly [number[], number[]]> = {
      'shengshou-mr-m-square-0': [times([4, 90]), times([4, 90])],
      'calvins-square-2': [two, two],
      'calvins-square-3-plus-v1': [one, two],
      'calvins-square-3-plus-v2': [two, one],
      'ylogic-square-4': [times([18, 20]), times([18, 20])],
      'square-5-cube-3-layers': [five, five],
      'lam-curvy-square-5': [five, five],
      'kanyon-square-equal': [times([8, 45]), times([8, 45])],
      'kanyon-2x3-square-1': [times([2, 36], [4, 72]), times([2, 36], [4, 72])],
      'kanyon-2x2-constrained-square-1': [one, times([4, 90])],
      'kanyon-bandaged-circle-square-1': [one, one],
    };
    for (const id of IDS) expect([wedges(id, 1), wedges(id, -1)], id).toEqual(want[id]);
  });

  it('never block the slice where all wedges are equal, and only sometimes elsewhere', () => {
    const open = (id: ShapeModId) => {
      const { model, state } = at(id);
      return [openSteps(state, model.gripNamed('U')).length, openSteps(state, model.gripNamed('D')).length, stepsOf(model.spec.grips[0])];
    };
    expect(open('shengshou-mr-m-square-0')).toEqual([4, 4, 4]);
    expect(open('calvins-square-2')).toEqual([12, 12, 12]);
    expect(open('ylogic-square-4')).toEqual([18, 18, 18]);
    expect(open('kanyon-square-equal')).toEqual([8, 8, 8]);
    expect(open('calvins-square-3-plus-v1')).toEqual([8, 12, 12]);
    expect(open('calvins-square-3-plus-v2')).toEqual([12, 8, 12]);
    expect(open('square-5-cube-3-layers')).toEqual([24, 24, 40]);
    expect(open('kanyon-2x3-square-1')).toEqual([6, 6, 10]);
    expect(open('kanyon-2x2-constrained-square-1')).toEqual([8, 4, 24]);
    expect(open('kanyon-bandaged-circle-square-1')).toEqual([8, 8, 12]);
  });

  it('turn on to the next cut', () => {
    const { model, state } = at('square-5-cube-3-layers');
    const u = model.gripNamed('U');
    let [turned, stops] = [0, 0];
    while (turned < 40) {
      const k = nextCut(state, u, false);
      expect(k).toBeGreaterThan(0);
      expect(state.apply({ grip: u, steps: k })).toBe(true);
      expect(state.canTurn(model.gripNamed('/'))).toBe(true);
      turned += k;
      stops++;
    }
    expect([turned, stops]).toEqual([40, 24]);
    expect(nextCut(state, u, true)).toBeLessThan(0);
  });

  it('trade pieces between the layers in a scramble, and come back', () => {
    for (const id of IDS) {
      const model = new Model(specOf(id));
      const top = model.pieces.flatMap((p, i) => (p.sides[0] === 1 ? [i] : []));
      let [away, shifted, turned] = [0, 0, 0];
      for (let seed = 1; seed <= 10; seed++) {
        const state = State.solved(model);
        const turns = scramble(model, mulberry32(seed));
        turns.forEach((t) => expect(state.apply(t)).toBe(true));
        const up = new Set(state.members(model.gripNamed('U')));
        away += top.filter((i) => !up.has(i)).length / top.length;
        shifted += state.inShape() ? 0 : 1;
        turned += new Set(model.pieces.map((_, i) => state.matrix(i).map((x) => x.toFixed(3)).join())).size / model.pieces.length;
        [...turns].reverse().forEach((t) => state.apply(invertTurn(t)));
        expect(state.isSolved()).toBe(true);
      }
      // About half of the top layer ends below, the shape is gone, and few pieces are turned alike.
      expect(away / 10, id).toBeGreaterThan(0.3);
      expect(away / 10, id).toBeLessThan(0.7);
      expect(shifted, id).toBeGreaterThanOrEqual(9);
      expect(turned / 10, id).toBeGreaterThan(0.35);
    }
  });
});

describe('pillow', () => {
  const s = pillow([0.1, -0.2, 0.05], [1, 0.9, 1.1], 3.3, 3.7);
  const dirs = [[1, 0, 0], [0, 1, 0], [0.3, -0.8, 0.5], [1, 1, 1], [-0.7, 0.2, 0.9]].map((d) => normalize(d as unknown as Vec3));

  it('measures distances and normals', () => {
    for (const d of dirs) {
      const c: Vec3 = [0.1, -0.2, 0.05];
      const p = add(c, scale(d, reach(s, c, d)));
      expect(Math.abs(gap(s, p))).toBeLessThan(1e-9);
      const n = normalAt(s, p);
      expect(length(n)).toBeCloseTo(1, 9);
      expect(gap(s, add(p, scale(n, 0.01)))).toBeCloseTo(0.01, 3);
      expect(gap(s, sub(p, scale(n, 0.01)))).toBeCloseTo(-0.01, 3);
      const [v, g] = pillowAt(s, p);
      const h = 1e-6;
      [0, 1, 2].forEach((i) => {
        const q = [...p] as [number, number, number];
        q[i] += h;
        expect((pillowAt(s, q)[0] - v) / h).toBeCloseTo(g[i], 4);
      });
    }
  });
});
