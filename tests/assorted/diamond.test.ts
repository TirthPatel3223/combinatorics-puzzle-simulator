import { describe, expect, it } from 'vitest';
import { DIAMOND_SIZES, HIGH, sweep } from '../../src/assorted/families/diamond';
import { FACES } from '../../src/assorted/kit';
import { Model } from '../../src/assorted/model';
import { State } from '../../src/assorted/state';
import { specOf } from '../../src/assorted/specs';
import { gap } from '../../src/assorted/surface';
import { type Vec3, axisAngleMat3, mat3Vec } from '../../src/puzzle/vec';

describe('ji-dia-in-dia-octahedron', () => {
  const model = new Model(specOf('ji-dia-in-dia-octahedron'));

  it('has six tips with four colours, twelve edges with two and eight corners with one', () => {
    const by = [1, 2, 4].map((n) => model.pieces.filter((p) => p.faces.length === n).length);
    expect(by).toEqual([8, 12, 6]);
    // Seven stickers on every side.
    expect(model.pieces.reduce((n, p) => n + p.faces.length, 0)).toBe(8 * 7);
  });

  it('turns nine pieces with every side, eight with every middle layer, and nothing ever blocks', () => {
    const s = State.solved(model);
    model.spec.grips.forEach((g, i) => expect(s.members(i)!.filter((p) => model.pieces[p].faces.length)).toHaveLength(g.name.match(/[MES]/) ? 8 : 9));
    for (let i = 0; i < 200; i++) {
      expect(s.free()).toHaveLength(9);
      s.apply(s.step((i * 7 + (i >> 2)) % 9, 1 + (i % 3)));
    }
  });

  it('keeps its shape, and knows a turned tip from a solved one', () => {
    const s = State.solved(model);
    const [r, u] = ['R', 'U'].map((n) => model.gripNamed(n));
    for (let i = 0; i < 105; i++) for (const g of [r, u]) s.apply(s.step(g, 1));
    // R U comes round after 105 on a cube; here the tips show that they have turned.
    expect(s.isSolved()).toBe(false);
    for (let i = 0; i < 315; i++) for (const g of [r, u]) s.apply(s.step(g, 1));
    expect(s.isSolved()).toBe(true);
  });

  it('hollows the tips just where the neighbouring layers need the room', () => {
    // Points of the top layer at its rim, carried round, all stay inside the room; the sides of the tips stay outside.
    const { tip, layer } = DIAMOND_SIZES;
    const room = sweep(FACES[0].n);
    for (let y = layer + 0.01; y < tip - 0.01; y += 0.02) {
      const at: Vec3 = [HIGH * tip, HIGH * y, HIGH * (1 - tip - y)];
      for (let a = 0; a < 360; a += 10) expect(gap(room, mat3Vec(axisAngleMat3([0, 1, 0], (a * Math.PI) / 180), at))).toBeGreaterThan(-3e-3);
      for (const x of [tip + 0.02, (1 + tip - y) / 2]) if (1 - x - y > 0) expect(gap(room, [HIGH * x, HIGH * y, HIGH * (1 - x - y)])).toBeLessThan(0);
    }
  });
});
