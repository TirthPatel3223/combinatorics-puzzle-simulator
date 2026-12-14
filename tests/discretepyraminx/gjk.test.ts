import { describe, expect, it } from 'vitest';
import { hullsIntersect } from '../../src/discretepyraminx/gjk';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, type Vec3, axisAngleMat3, cross, dot, mat3Vec, normalize } from '../../src/puzzle/vec';

/** A box: centre, half sizes, rotation. */
interface Box {
  c: Vec3;
  h: Vec3;
  m: Mat3;
}

const axes = (b: Box): Vec3[] => [0, 1, 2].map((i) => [b.m[i], b.m[3 + i], b.m[6 + i]] as Vec3);

function corners(b: Box): number[] {
  const out: number[] = [];
  for (let s = 0; s < 8; s++) {
    const l: Vec3 = [s & 1 ? b.h[0] : -b.h[0], s & 2 ? b.h[1] : -b.h[1], s & 4 ? b.h[2] : -b.h[2]];
    const p = mat3Vec(b.m, l);
    out.push(b.c[0] + p[0], b.c[1] + p[1], b.c[2] + p[2]);
  }
  return out;
}

/** Exact separating-axis test for two boxes. */
function satBoxes(a: Box, b: Box): boolean {
  const A = axes(a);
  const B = axes(b);
  const cand: Vec3[] = [...A, ...B];
  for (const x of A) for (const y of B) {
    const c = cross(x, y);
    if (dot(c, c) > 1e-12) cand.push(normalize(c));
  }
  const d: Vec3 = [b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]];
  for (const n of cand) {
    const ra = A.reduce((s, x, i) => s + a.h[i] * Math.abs(dot(x, n)), 0);
    const rb = B.reduce((s, x, i) => s + b.h[i] * Math.abs(dot(x, n)), 0);
    if (Math.abs(dot(d, n)) > ra + rb) return false;
  }
  return true;
}

describe('GJK', () => {
  it('agrees with the separating-axis test on random boxes', () => {
    const rnd = mulberry32(17);
    const box = (): Box => ({
      c: [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1],
      h: [0.1 + rnd(), 0.05 + rnd() * 0.5, 0.02 + rnd() * 0.3],
      m: axisAngleMat3(normalize([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), rnd() * 6.3),
    });
    let hits = 0;
    for (let i = 0; i < 4000; i++) {
      const a = box();
      const b = box();
      const want = satBoxes(a, b);
      expect(hullsIntersect(corners(a), corners(b)), `case ${i}`).toBe(want);
      if (want) hits++;
    }
    expect(hits).toBeGreaterThan(400);
    expect(hits).toBeLessThan(3600);
  });
});
