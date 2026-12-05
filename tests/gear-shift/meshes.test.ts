import { describe, expect, it } from 'vitest';
import type { Manifold, Mat4 } from 'manifold-3d';
import { SPEC } from '../../src/gear-shift/config';
import {
  AXIS_VECTOR,
  CORNERS,
  FACE_CORNERS,
  type SplitAxis,
  cornerHalfSign,
  cornerSpinAngle,
} from '../../src/gear-shift/geometry';
import { parseAlgorithm } from '../../src/gear-shift/notation';
import {
  buildCoreSolids,
  buildCornerPrototypeSolid,
  buildGearShiftGeometry,
} from '../../src/gear-shift/render/pieces';
import { GearShiftState } from '../../src/gear-shift/state';
import type { Vec3 } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

function axisAngleMat4(axis: Vec3, angle: number, tx: number, ty: number, tz: number): Mat4 {
  const [x, y, z] = axis;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  // Column-major 4x4 matrix
  return [
    t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0,
    tx, ty, tz, 1,
  ];
}

function v4Mat4(diag: readonly [1 | -1, 1 | -1, 1 | -1]): Mat4 {
  return [
    diag[0], 0, 0, 0,
    0, diag[1], 0, 0,
    0, 0, diag[2], 0,
    0, 0, 0, 1,
  ];
}

describe('Gear Shift 3D geometry & exact zero-overlap verification', () => {
  it('builds watertight rounded corner gears & all 24 single-component toothed stickers', async () => {
    const wasm = await loadManifoldKernel();
    const geo = buildGearShiftGeometry(wasm);
    expect(geo.large.components).toBe(1);
    expect(geo.small.components).toBe(1);
    expect(geo.large.volume / geo.large.sharpVolume).toBeGreaterThan(0.95);
    expect(geo.small.volume / geo.small.sharpVolume).toBeGreaterThan(0.94);
    expect(geo.large.volume).toBeGreaterThan(0.45);
    expect(geo.small.volume).toBeGreaterThan(0.15);
    expect(geo.large.volume).toBeGreaterThan(geo.small.volume * 1.6);
    for (const s of geo.large.stickers) {
      expect(s.indices.length).toBeGreaterThan(0);
      // Single connected polygon: Euler relation verts - tris === 2
      expect(s.positions.length / 3 - s.indices.length / 3).toBe(2);
    }
    for (const s of geo.small.stickers) {
      expect(s.indices.length).toBeGreaterThan(0);
      expect(s.positions.length / 3 - s.indices.length / 3).toBe(2);
    }
    expect(geo.coreHub.indices.length).toBeGreaterThan(0);
    expect(geo.coreRails.indices.length).toBeGreaterThan(0);
  }, 30_000);

  it('has zero pairwise solid overlap solved, during continuous closed G spin, during pull-apart, during split spin, and scrambled', async () => {
    const wasm = await loadManifoldKernel();
    scoped((keep) => {
      const largeProto = buildCornerPrototypeSolid(wasm, keep, 'large').body;
      const smallProto = buildCornerPrototypeSolid(wasm, keep, 'small').body;
      const { hub, rails } = buildCoreSolids(wasm, keep);
      const coreSolid = keep(hub.add(rails));

      const placedCorners = (
        angles: readonly number[],
        splitAxis: SplitAxis | null,
        splitFrac: number,
      ): Manifold[] => {
        const vec = splitAxis ? AXIS_VECTOR[splitAxis] : null;
        const off = SPEC.splitHalfOffset * splitFrac;
        return CORNERS.map((slot, i) => {
          const proto = slot.kind === 'large' ? largeProto : smallProto;
          const mounted = keep(proto.transform(v4Mat4(slot.v4Diag)));
          const s = splitAxis ? cornerHalfSign(i, splitAxis) * off : 0;
          const tx = vec ? vec[0] * s : 0;
          const ty = vec ? vec[1] * s : 0;
          const tz = vec ? vec[2] * s : 0;
          return keep(mounted.transform(axisAngleMat4(slot.axis, angles[i]!, tx, ty, tz)));
        });
      };

      const assertNoOverlap = (label: string, solids: readonly Manifold[], checkCore = true) => {
        for (let i = 0; i < solids.length; i++) {
          for (let j = i + 1; j < solids.length; j++) {
            const ov = keep(solids[i]!.intersect(solids[j]!)).volume();
            if (ov > 1e-5) {
              throw new Error(`${label}: overlap ${ov.toFixed(6)} between ${CORNERS[i]!.name} and ${CORNERS[j]!.name}`);
            }
          }
          if (checkCore) {
            const ovCore = keep(solids[i]!.intersect(coreSolid)).volume();
            if (ovCore > 1e-5) {
              throw new Error(`${label}: overlap ${ovCore.toFixed(6)} between ${CORNERS[i]!.name} and core`);
            }
          }
        }
      };

      // 1. Solved (closed)
      assertNoOverlap('solved', placedCorners([0, 0, 0, 0, 0, 0, 0, 0], null, 0));

      // 2. Continuous coupled closed spin G across full tooth cycle (verifies all 12 bevel gear meshes!)
      for (const frac of [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]) {
        const angles = CORNERS.map((_, i) => cornerSpinAngle(i, frac));
        assertNoOverlap(`closed G@${frac}`, placedCorners(angles, null, 0));
      }

      // 3. Linear pull-apart along Y, X, Z (verifies teeth extract cleanly without scraping!)
      for (const axis of ['y', 'x', 'z'] as const) {
        for (const frac of [0.1, 0.35, 0.7, 1.0]) {
          assertNoOverlap(`pull ${axis}@${frac}`, placedCorners([0, 0, 0, 0, 0, 0, 0, 0], axis, frac));
        }
      }

      // 4. Mid-spin U while pulled apart along Y (verifies full disengagement between U and D halves!)
      const uSet = new Set(FACE_CORNERS.U);
      for (const frac of [0.15, 0.33, 0.5, 0.72]) {
        const angles = CORNERS.map((_, i) => (uSet.has(i) ? cornerSpinAngle(i, frac) : 0));
        assertNoOverlap(`split-Y U@${frac}`, placedCorners(angles, 'y', 1.0));
      }

      // 5. Mid-spin R while pulled apart along X
      const rSet = new Set(FACE_CORNERS.R);
      const rAngles = CORNERS.map((_, i) => (rSet.has(i) ? cornerSpinAngle(i, 0.4) : 0));
      assertNoOverlap('split-X R@0.4', placedCorners(rAngles, 'x', 1.0));

      // 6. Scrambled state (closed)
      const parsed = parseAlgorithm("U2 R' F3 L2 D' B");
      if (!parsed.ok) throw new Error(parsed.error);
      const scrambled = GearShiftState.solved().applySequence(parsed.moves);
      assertNoOverlap('scrambled', placedCorners(CORNERS.map((_, i) => scrambled.cornerAngle(i)), null, 0));
    });
  }, 60_000);
});
