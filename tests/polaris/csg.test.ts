import { beforeAll, describe, expect, it } from 'vitest';
import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { MM } from '../../src/polaris/config';
import { CORNERS, FACE_NORMAL } from '../../src/polaris/geometry';
import { turnFor } from '../../src/polaris/notation';
import { buildModel } from '../../src/polaris/pieces';
import { PolarisState } from '../../src/polaris/state';
import {
  type ShapeGeometry,
  buildAllShapeGeometries,
  buildCenterSolid,
  buildCornerSolid,
  buildEdgeSolid,
  capProfile,
  defaultCsgOptions,
  loadManifold,
  starProfile,
} from '../../src/polaris/render/csg';
import { scoped } from '../../src/render/manifold';
import { type Mat3, axisAngleMat3 } from '../../src/puzzle/vec';

type Mat4 = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
const colMat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
const MM3 = (1 / MM) ** 3;
const RAD = Math.PI / 180;

describe('Polaris Cube solids', () => {
  const opts = defaultCsgOptions();
  const model = buildModel();
  let wasm: ManifoldToplevel;
  let shapes: ShapeGeometry[];
  beforeAll(async () => {
    wasm = await loadManifold();
    shapes = buildAllShapeGeometries(wasm, opts);
  }, 60000);

  it('has one-piece bodies that fill the cube down to the small ball in the middle', () => {
    for (const s of shapes) expect(s.components).toBe(1);
    expect(shapes.map((s) => s.parts.length)).toEqual([1, 3, 2]);
    // The rest is the gaps between the pieces, the notches at the rounded tips and the ball.
    const filled = (6 * shapes[0].volume + 8 * shapes[1].volume + 24 * shapes[2].volume) / (8 - (4 / 3) * Math.PI * opts.coreR ** 3);
    console.log(`filled: ${(100 * filled).toFixed(1)} %`);
    expect(filled).toBeGreaterThan(0.85);
    expect(filled).toBeLessThan(1);
    for (const s of shapes) {
      let least = Infinity;
      for (let i = 0; i < s.pick.positions.length; i += 3) least = Math.min(least, Math.hypot(...s.pick.positions.slice(i, i + 3)));
      expect(least).toBeLessThan(opts.coreR + opts.gap);
    }
  });

  it('is solid right through: a ray from the ball to the outside stays inside its piece', () => {
    // Directions well inside each piece; the ray must cross its surface exactly twice, at the ball and at the outside.
    const dirs = [
      [[0, 0, 1], [0.1, 0.1, 1], [0, 0.45, 1]],
      [[1, 1, 1], [0.6, 0.6, 1], [0.45, 0.45, 1]],
      [[0.12, 1, 1], [0.2, 0.9, 1], [0.2, 0.75, 1]],
    ];
    shapes.forEach((s, k) => {
      const { positions: p, indices } = s.pick;
      for (const d of dirs[k]) {
        const hits: number[] = [];
        for (let t = 0; t < indices.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map((j) => [...p.slice(3 * indices[t + j], 3 * indices[t + j] + 3)]);
          // The slightest shift keeps the ray off edges shared by two triangles.
          const dir = [d[0] + 1.3e-4, d[1] + 0.7e-4, d[2]];
          const e1 = b.map((x, j) => x - a[j]);
          const e2 = c.map((x, j) => x - a[j]);
          const cr = (x: number[], y: number[]) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
          const dt = (x: number[], y: number[]) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
          const h = cr(dir, e2);
          const det = dt(e1, h);
          if (Math.abs(det) < 1e-14) continue;
          const o = a.map((x) => -x);
          const u = dt(o, h) / det;
          const q = cr(o, e1);
          const v = dt(dir, q) / det;
          const at = dt(e2, q) / det;
          if (u >= 0 && v >= 0 && u + v <= 1 && at > 0) hits.push(at * Math.hypot(...dir));
        }
        hits.sort((x, y) => x - y);
        expect(hits.length, `shape ${k}, ${d}`).toBe(2);
        expect(hits[0]).toBeLessThan(opts.coreR + opts.gap);
      }
    });
  });

  it('gives every spot of a piece the colour of its own nearest face', () => {
    for (const s of shapes) {
      for (const part of s.parts) {
        const own = FACE_NORMAL[part.localFace];
        for (let i = 0; i < part.positions.length; i += 3) {
          const depth = (n: readonly number[]) => n[0] * part.positions[i] + n[1] * part.positions[i + 1] + n[2] * part.positions[i + 2];
          for (const other of s.parts) expect(depth(own)).toBeGreaterThan(depth(FACE_NORMAL[other.localFace]) - 1e-4);
        }
      }
    }
  });

  it('keeps a gap between the swept outlines of stars and corners', () => {
    const [star, cap] = [starProfile(opts), capProfile(opts)];
    for (const [r, h] of cap) {
      if (r <= 0) continue;
      for (const [r2, h2] of star) expect(Math.hypot(r - r2, h - h2)).toBeGreaterThan(opts.sweepGap - 1e-6);
      expect(r).toBeLessThan(star.find(([, h2]) => h2 === h)![0]);
    }
  });

  /** Greatest overlap (mm^3) of moving with standing pieces over a turn. */
  const worst = (st: PolarisState, turn: Parameters<PolarisState['turnCheck']>[0], corner: number, angles: readonly number[]): number =>
    scoped((keep) => {
      const proto = [buildCenterSolid(wasm, keep, opts), buildCornerSolid(wasm, keep, opts), buildEdgeSolid(wasm, keep, opts)];
      const placed = model.pieces.map((p, i) => keep(proto[p.shape].transform(colMat4(st.matrix(i)))));
      const check = st.turnCheck(turn);
      expect(check.ok).toBe(true);
      const moving = keep(wasm.Manifold.union(check.moving.map((i) => placed[i])));
      const still: Manifold = keep(wasm.Manifold.union(placed.filter((_, i) => !check.moving.includes(i))));
      return Math.max(...angles.map((deg) => keep(keep(moving.transform(colMat4(axisAngleMat3(CORNERS[corner].axis, deg * RAD)))).intersect(still)).volume() * MM3));
    });

  it('has no overlaps at rest, solved or with all corners turned', () => {
    const solved = PolarisState.solved(model);
    const turned = PolarisState.solved(model);
    for (const c of CORNERS) turned.apply(turnFor(c.twistName, 1, 60));
    for (const st of [solved, turned]) {
      const sum = scoped((keep) => {
        const proto = [buildCenterSolid(wasm, keep, opts), buildCornerSolid(wasm, keep, opts), buildEdgeSolid(wasm, keep, opts)];
        const placed = model.pieces.map((p, i) => keep(proto[p.shape].transform(colMat4(st.matrix(i)))));
        return placed.reduce((v, m) => v + m.volume(), 0) - keep(wasm.Manifold.union(placed)).volume();
      });
      expect(Math.abs(sum) * MM3).toBeLessThan(0.01);
    }
  }, 60000);

  it('turns a corner freely, next to standing and to turned corners', () => {
    const angles = Array.from({ length: 24 }, (_, i) => 2.5 * (i + 0.5));
    const st = PolarisState.solved(model);
    expect(worst(st, 'ufr', 0, angles)).toBeLessThan(0.001);
    for (const c of CORNERS.slice(1)) st.apply(turnFor(c.twistName, 1, 60));
    expect(worst(st, 'ufr', 0, angles)).toBeLessThan(0.001);
  }, 60000);

  it('makes Skewb turns freely', () => {
    const st = PolarisState.solved(model);
    for (const c of CORNERS) st.apply(turnFor(c.twistName, -1, 60));
    const angles = Array.from({ length: 12 }, (_, i) => 10 * (i + 0.5));
    expect(worst(st, 'UFR', 0, angles)).toBeLessThan(0.001);
    st.apply(turnFor('UFL', 1, 120));
    expect(worst(st, 'DBR', 6, angles)).toBeLessThan(0.001);
  }, 60000);
});
