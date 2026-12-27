import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { SOLIDS } from '../../src/gridmods/solids';
import { specOf } from '../../src/gridmods/specs';
import { State, type Turn } from '../../src/gridmods/state';
import { bend, chartOf, gap, normalAt } from '../../src/gridmods/surface';
import { type Vec3, dot, length, sub } from '../../src/puzzle/vec';
import { checkBodies } from './bodies';

const IDS = Object.keys(SOLIDS) as GridModId[];
checkBodies(IDS);

/** Stickers in all, colours, and whether a quarter turn always leaves the solid's shape as it was. */
const FACTS: Partial<Record<GridModId, readonly [stickers: number, colors: number, keeps: boolean]>> = {
  'maru-octagonal-prism': [42, 10, false],
  'fanxin-3x3-octahedron': [56, 8, true],
  'lanlan-3x3-diamond': [60, 6, true],
  'yj-diamond-cube': [54, 6, true],
  'diansheng-ufo-cube': [74, 8, false],
  'lanlan-rhombic-dodecahedron': [96, 12, true],
  'lanlan-ddr-pillowed-3x3-rhombohedron': [48, 6, false],
  'z-penrose-3x3': [45, 3, false],
  'ghost-hand-phoenix-3x3': [54, 6, true],
};

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { spec } = model;
  const [stickers, colors, keeps] = FACTS[id]!;

  it('has its stickers and colours', () => {
    expect(model.pieces.reduce((n, p) => n + p.faces.length, 0)).toBe(stickers);
    expect(new Set(spec.bodies.flatMap((b) => b.faces.map((f) => f.color))).size).toBe(colors);
    expect(spec.colors).toHaveLength(colors);
  });

  it('is never blocked, however it is mixed', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        expect(state.free().size).toBe(spec.grips.length);
        expect(state.apply(t)).toBe(true);
      }
    }
  });

  it(keeps ? 'keeps its shape' : 'changes its shape', () => {
    const shaped = spec.grips.map((_, grip) => {
      const s = State.solved(model);
      s.apply({ grip, steps: 1 } as Turn);
      return s.inShape();
    });
    expect(shaped.every((x) => x)).toBe(keeps);
  });
});

it('a round edge joins two sides smoothly and unrolls without stretching', () => {
  const s = bend([0, 0, 1], [1, 0, 0], 1, 0.66);
  for (const p of [[-0.4, 0.3, 1], [1, 0.1, -0.5], [0.34 + 0.66 * Math.SQRT1_2, 0, 0.34 + 0.66 * Math.SQRT1_2]] as Vec3[]) expect(gap(s, p)).toBeCloseTo(0, 9);
  const chart = chartOf(s, [1, 0, 1]);
  let last: Vec3 | null = null;
  for (let x = -1.6; x <= 1.6; x += 0.01) {
    const p = chart.from(x, 0.2, 0);
    expect(gap(s, p)).toBeCloseTo(0, 9);
    const [u, v] = chart.to(p);
    expect(u).toBeCloseTo(x, 9);
    expect(v).toBeCloseTo(0.2, 9);
    expect(gap(s, chart.from(x, 0.2, 0.01))).toBeCloseTo(0.01, 9);
    if (last) {
      expect(length(sub(p, last))).toBeGreaterThan(0.0099);
      expect(length(sub(p, last))).toBeLessThan(0.0101);
      expect(dot(normalAt(s, p), normalAt(s, last))).toBeGreaterThan(0.999);
    }
    last = p;
  }
});
