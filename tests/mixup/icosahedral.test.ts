import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { invertMove } from '../../src/mixup/notation';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { type Vec3, dot, length, sub } from '../../src/puzzle/vec';
import { rotateVec3 } from '../../src/mixup/orient';

const spec = getMixupSpec('icosahedral-mixup');

describe('WitEden Icosahedral Mixup', () => {
  it('has 8 triangles, 12 flat squares and 6 tips in 12 colours', () => {
    const { pieces } = MixupState.solved(spec);
    expect(pieces).toHaveLength(26);
    const count = (k: number) => pieces.filter((p) => p.kind !== 'corner' && p.stickers.length === k).length;
    expect([pieces.filter((p) => p.kind === 'corner').length, count(1), count(4)]).toEqual([8, 12, 6]);
    const colors = pieces.flatMap((p) => p.stickers.map((s) => s.color!));
    expect(colors).toHaveLength(44);
    expect(new Set(colors).size).toBe(12);
  });

  it('puts the six tips on the corners of a regular octahedron', () => {
    const tips = MixupState.solved(spec).pieces.filter((p) => p.stickers.length === 4)
      .map((p) => p.poly.vertices.reduce<Vec3>((a, b) => (length(b) > length(a) ? b : a), [0, 0, 0]));
    for (const a of tips) {
      expect(length(a)).toBeCloseTo(Math.SQRT2, 9);
      expect(tips.filter((b) => Math.abs(length(sub(a, b)) - 2) < 1e-9)).toHaveLength(4);
      expect(tips.filter((b) => dot(a, b) < -1.99)).toHaveLength(1);
    }
  });

  it('never blocks, keeps its shape, and undoes to solved', () => {
    for (const seed of [1, 2, 3]) {
      const s = MixupState.solved(spec);
      expect(s.isSolved().solved).toBe(true);
      const moves = scrambleMixup(s, undefined, seed);
      expect(moves.some((m) => 'EMS'.includes(m.slice) && m.steps % 2 !== 0)).toBe(true);
      expect(s.legalSlices()).toHaveLength(9);
      expect(s.isSolved().misplacedCount).toBeGreaterThan(18);
      // Every sticker lies on a square, triangle or tip of the solid: distances from the middle never change slots.
      s.pieces.forEach((p, i) => {
        const c = rotateVec3(s.getPieceMatrix(i), p.poly.centroid).map(Math.abs).sort((a, b) => b - a);
        const isSlot = p.kind === 'corner' ? c[0] - c[2] < 1e-6 : (c[1] < 1e-6 || (Math.abs(c[0] - c[1]) < 1e-6 && c[2] < 1e-6));
        expect(isSlot).toBe(true);
      });
      for (const m of [...moves].reverse()) {
        const back = invertMove(m);
        s.turn(back.slice, back.steps);
      }
      expect(s.isSolved().solved).toBe(true);
    }
  });

  it('calls two swapped squares of one colour solved, but not two of different colours', () => {
    const s = MixupState.solved(spec);
    s.turn('R', 1);
    expect(s.isSolved().solved).toBe(false);
    s.turn('R', -1);
    s.turn('E', 8);
    expect(s.isSolved().solved).toBe(true);
    s.turn('E', 1);
    expect(s.isSolved().solved).toBe(false);
  });
});
