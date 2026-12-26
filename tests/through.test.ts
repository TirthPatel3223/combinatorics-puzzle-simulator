import { describe, expect, it } from 'vitest';
import { type OwnFace, type PaintedMesh, colourThrough, flatFace } from '../src/render/through';

type P = readonly number[];
const areaOf = ([a, b, c]: readonly P[]): number => {
  const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
};
const triangles = (m: PaintedMesh) =>
  Array.from({ length: m.indices.length / 3 }, (_, t) => {
    const v = [0, 1, 2].map((k) => m.indices[3 * t + k]);
    return { points: v.map((i) => [0, 1, 2].map((k) => m.positions[3 * i + k])), paint: v.map((i) => m.paint[i]) };
  });
const nearest = (own: readonly OwnFace[], p: P): number => own.reduce((a, b) => (b.depth([p[0], p[1], p[2]]) > a.depth([p[0], p[1], p[2]]) ? b : a)).color;

/** A square wall below the corner of a cube, in two large triangles. */
const wall = (paint: readonly number[]): PaintedMesh => ({ positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], normals: Array(4).fill([0, 0, 1]).flat(), indices: [0, 1, 2, 0, 2, 3], paint });

describe('stickerless pieces, coloured all the way through', () => {
  const faces = [flatFace([1, 0, 0], 1, 4), flatFace([0, 1, 0], 1, 2), flatFace([0, 0, 1], 0.3, 7)];
  const dome: OwnFace = { color: 5, depth: (p) => Math.hypot(p[0] + 1, p[1] + 1, p[2]) - 2.4 };

  it.each([['flat faces', faces, false, 1e-9], ['a curved face', [faces[0], dome], true, 0.05]] as const)('gives every spot the colour of the nearest of its own faces: %s', (_, own, curved, slack) => {
    const out = triangles(colourThrough(wall([-1, -1, -1, -1]), own, curved));
    expect(out.reduce((s, t) => s + areaOf(t.points), 0)).toBeCloseTo(4, 6);
    expect(new Set(out.flatMap((t) => t.paint)).size).toBe(own.length);
    for (const { points, paint } of out) {
      expect(new Set(paint).size).toBe(1);
      const middle = [0, 1, 2].map((k) => (points[0][k] + points[1][k] + points[2][k]) / 3) as [number, number, number];
      const mine = own.find((f) => f.color === paint[0])!;
      if (nearest(own, middle) !== paint[0]) expect(Math.max(...own.map((f) => f.depth(middle))) - mine.depth(middle)).toBeLessThan(slack);
    }
  });

  it('leaves what has a colour as it is, and a piece without faces bare', () => {
    expect(new Set(colourThrough(wall([3, 3, 3, 3]), faces).paint)).toEqual(new Set([3]));
    expect(new Set(colourThrough(wall([-1, -1, -1, -1]), []).paint)).toEqual(new Set([-1]));
  });

  it('draws each spot once where two faces share a plane and a colour', () => {
    const twice = [faces[0], flatFace([1, 0, 0], 1, 4), faces[1]];
    expect(triangles(colourThrough(wall([-1, -1, -1, -1]), twice)).reduce((s, t) => s + areaOf(t.points), 0)).toBeCloseTo(4, 6);
  });
});
