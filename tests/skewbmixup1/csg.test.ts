import { describe, expect, it } from 'vitest';
import { MM, type MixupVariant } from '../../src/skewbmixup1/config';
import { CORNERS } from '../../src/skewbmixup1/geometry';
import { turnFor } from '../../src/skewbmixup1/notation';
import { buildModel } from '../../src/skewbmixup1/pieces';
import {
  buildAllShapeGeometries,
  buildCenterSolid,
  buildCornerSolid,
  buildHalfCircleSolid,
  buildSectorSolid,
  defaultCsgOptions,
  loadManifold,
} from '../../src/skewbmixup1/render/csg';
import { Mixup1State } from '../../src/skewbmixup1/state';
import { scoped } from '../../src/render/manifold';
import { axisAngleMat3, type Mat3 } from '../../src/puzzle/vec';

function mat3ToColMat4(
  m: Mat3,
): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
}

describe('MeiLong Skewb Mixup I CSG & 3D collision checks', () => {
  it('builds 3 single-component watertight prototypes whose volumes fill cube - core', async () => {
    const wasm = await loadManifold();
    const opts = defaultCsgOptions();
    const shapes = buildAllShapeGeometries(wasm, opts, true);

    for (const s of shapes) {
      expect(s.components).toBe(1);
      expect(s.volume).toBeGreaterThan(0);
      expect(s.parts.length).toBeGreaterThan(0);
    }
    expect(shapes[0].parts.length).toBe(1); // Center: 1 face color
    expect(shapes[1].parts.length).toBe(3); // Corner: 3 face colors
    expect(shapes[2].parts.length).toBe(1); // Half-Circle: 1 face color

    const totalExact = 6 * shapes[0].volume + 8 * shapes[1].volume + 24 * shapes[2].volume;
    const cubeMinusCore = scoped((keep) => {
      const cube = keep(wasm.Manifold.cube([2, 2, 2], true));
      const core = keep(wasm.Manifold.sphere(opts.coreR, opts.segments));
      return keep(cube.subtract(core)).volume();
    });
    // Deep solid pieces fill 100% of cube - core (zero hollow gaps or see-through spaces)
    expect(Math.abs(totalExact - cubeMinusCore)).toBeLessThan(1e-3);
  }, 20000);

  it('has < 0.01 mm^3 overlap at rest, during Skewb sweeps, and during 180° Circle flips', async () => {
    const wasm = await loadManifold();
    const opts = defaultCsgOptions();
    const model = buildModel();
    const shrink = opts.gap / 2;
    const mm3PerUnit3 = (1 / MM) ** 3;

    scoped((keep) => {
      const proto = [
        buildCenterSolid(wasm, keep, opts, shrink),
        buildCornerSolid(wasm, keep, opts, shrink),
        buildHalfCircleSolid(wasm, keep, opts, shrink),
      ];
      const placed = model.pieces.map((p) => keep(proto[p.shape].transform(mat3ToColMat4(p.home))));

      // 1. Resting pairwise overlaps across all 38 pieces
      let maxRestMm3 = 0;
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const inter = keep(placed[i].intersect(placed[j]));
          const vol = inter.volume() * mm3PerUnit3;
          if (vol > maxRestMm3) maxRestMm3 = vol;
        }
      }
      expect(maxRestMm3).toBeLessThan(0.01);

      // 2. Skewb UFR 120° sweep at 20°, 40°, 60°, 80°, 100°
      const st = Mixup1State.solved(model);
      const ufrCheck = st.turnCheck('UFR', 2);
      expect(ufrCheck.ok).toBe(true);
      const ufrMov = new Set(ufrCheck.moving);
      const ufrAxis = CORNERS[0].axis;
      let maxSkewbMm3 = 0;
      for (const deg of [20, 40, 60, 80, 100]) {
        const mRot = mat3ToColMat4(axisAngleMat3(ufrAxis, (deg * Math.PI) / 180));
        for (const mi of ufrCheck.moving) {
          const moved = keep(placed[mi].transform(mRot));
          for (let fi = 0; fi < placed.length; fi++) {
            if (ufrMov.has(fi)) continue;
            const vol = keep(moved.intersect(placed[fi])).volume() * mm3PerUnit3;
            if (vol > maxSkewbMm3) maxSkewbMm3 = vol;
          }
        }
      }
      console.log(`Max Skewb sweep overlap: ${maxSkewbMm3.toFixed(4)} mm^3`);
      expect(maxSkewbMm3).toBeLessThan(0.01);

      // 3. After UFR+60°, sweep aligned Circle UB through 30°, 60°, 90°, 120°, 150° against ALL other 36 pieces!
      st.apply(turnFor('UFR', 1, 60));
      const skewedSolids = model.pieces.map((p) => keep(proto[p.shape].transform(mat3ToColMat4(st.matrix(p.id)))));
      const ubCircle = st.alignedCircles().find((c) => c.name === 'UB')!;
      expect(ubCircle).toBeDefined();
      const ubSet = new Set(ubCircle.pieces);
      let maxCircMm3 = 0;
      for (const deg of [30, 60, 90, 120, 150]) {
        const mRot = mat3ToColMat4(axisAngleMat3(ubCircle.axis, (deg * Math.PI) / 180));
        for (const ci of ubCircle.pieces) {
          const moved = keep(skewedSolids[ci].transform(mRot));
          for (let fi = 0; fi < skewedSolids.length; fi++) {
            if (ubSet.has(fi)) continue;
            const vol = keep(moved.intersect(skewedSolids[fi])).volume() * mm3PerUnit3;
            if (vol > maxCircMm3) maxCircMm3 = vol;
          }
        }
      }
      console.log(`Max Circle 180° sweep overlap: ${maxCircMm3.toFixed(4)} mm^3`);
      expect(maxCircMm3).toBeLessThan(0.01);
    });
  }, 30000);
});

describe('MeiLong Skewb Mixup II & III CSG & shape-shifted collision checks', () => {
  for (const spec of [
    { variant: 2 as MixupVariant, name: 'Mixup II', stepDeg: 90, sweepAngles: [30, 60] },
    { variant: 3 as MixupVariant, name: 'Mixup III', stepDeg: 60, sweepAngles: [20, 40] },
  ]) {
    it(`${spec.name}: builds ${2 + spec.variant} single-component watertight prototypes filling cube - core`, async () => {
      const wasm = await loadManifold();
      const opts = defaultCsgOptions();
      const shapes = buildAllShapeGeometries(wasm, opts, spec.variant, true);

      expect(shapes.length).toBe(2 + spec.variant);
      for (const s of shapes) {
        expect(s.components).toBe(1);
        expect(s.volume).toBeGreaterThan(0);
        expect(s.parts.length).toBeGreaterThan(0);
      }

      const sectorSum = shapes.slice(2).reduce((acc, s) => acc + s.volume, 0);
      const totalExact = 6 * shapes[0].volume + 8 * shapes[1].volume + 24 * sectorSum;
      const cubeMinusCore = scoped((keep) => {
        const cube = keep(wasm.Manifold.cube([2, 2, 2], true));
        const core = keep(wasm.Manifold.sphere(opts.coreR, opts.segments));
        return keep(cube.subtract(core)).volume();
      });
      expect(Math.abs(totalExact - cubeMinusCore)).toBeLessThan(1e-3);
    }, 30000);

    it(`${spec.name}: has < 0.01 mm^3 overlap at rest, during ${spec.stepDeg}° circle sweep, and during shape-shifted Skewb sweeps`, async () => {
      const wasm = await loadManifold();
      const opts = defaultCsgOptions();
      const model = buildModel(spec.variant);
      const shrink = opts.gap / 2;
      const mm3PerUnit3 = (1 / MM) ** 3;

      scoped((keep) => {
        const proto = [
          buildCenterSolid(wasm, keep, opts, shrink),
          buildCornerSolid(wasm, keep, opts, shrink),
          ...Array.from({ length: spec.variant }, (_, s) =>
            buildSectorSolid(wasm, keep, opts, shrink, spec.variant, s),
          ),
        ];
        const placed = model.pieces.map((p) => keep(proto[p.shape].transform(mat3ToColMat4(p.home))));

        // 1. Resting pairwise overlaps across all pieces
        let maxRestMm3 = 0;
        for (let i = 0; i < placed.length; i++) {
          for (let j = i + 1; j < placed.length; j++) {
            const vol = keep(placed[i].intersect(placed[j])).volume() * mm3PerUnit3;
            if (vol > maxRestMm3) maxRestMm3 = vol;
          }
        }
        expect(maxRestMm3).toBeLessThan(0.01);

        // 2. Circle sweep (UFR+60°, sweep UB through stepDeg)
        const st = Mixup1State.solved(model);
        st.apply(turnFor('UFR', 1, 60, spec.variant));
        const skewedSolids = model.pieces.map((p) => keep(proto[p.shape].transform(mat3ToColMat4(st.matrix(p.id)))));
        const ubCircle = st.alignedCircles().find((c) => c.name === 'UB')!;
        expect(ubCircle).toBeDefined();
        const ubSet = new Set(ubCircle.pieces);
        let maxCircMm3 = 0;
        for (const deg of spec.sweepAngles) {
          const mRot = mat3ToColMat4(axisAngleMat3(ubCircle.axis, (deg * Math.PI) / 180));
          for (const ci of ubCircle.pieces) {
            const moved = keep(skewedSolids[ci].transform(mRot));
            for (let fi = 0; fi < skewedSolids.length; fi++) {
              if (ubSet.has(fi)) continue;
              const vol = keep(moved.intersect(skewedSolids[fi])).volume() * mm3PerUnit3;
              if (vol > maxCircMm3) maxCircMm3 = vol;
            }
          }
        }
        expect(maxCircMm3).toBeLessThan(0.01);

        // 3. Shape-shifted Skewb sweeps (UB +stepDeg -> UFR-60°, then sweep UFL and UFR with protruding wings!)
        st.apply(turnFor('UB', 1, spec.stepDeg, spec.variant));
        st.apply(turnFor('UFR', -1, 60, spec.variant));
        expect(st.isSkewbAligned()).toBe(true);
        expect(st.isCubeShape()).toBe(false);

        const wingSolids = model.pieces.map((p) => keep(proto[p.shape].transform(mat3ToColMat4(st.matrix(p.id)))));
        let maxWingSkewbMm3 = 0;
        for (const cornerName of ['UFL', 'UFR'] as const) {
          const chk = st.turnCheck(cornerName, 2);
          expect(chk.ok).toBe(true);
          const movSet = new Set(chk.moving);
          const axis = CORNERS.find((c) => c.name === cornerName)!.axis;
          for (const deg of [20, 40, 60, 80, 100]) {
            const mRot = mat3ToColMat4(axisAngleMat3(axis, (deg * Math.PI) / 180));
            for (const mi of chk.moving) {
              const moved = keep(wingSolids[mi].transform(mRot));
              for (let fi = 0; fi < wingSolids.length; fi++) {
                if (movSet.has(fi)) continue;
                const vol = keep(moved.intersect(wingSolids[fi])).volume() * mm3PerUnit3;
                if (vol > maxWingSkewbMm3) maxWingSkewbMm3 = vol;
              }
            }
          }
        }
        console.log(
          `${spec.name} max overlaps — rest: ${maxRestMm3.toFixed(4)}, circle: ${maxCircMm3.toFixed(4)}, shape-shifted Skewb: ${maxWingSkewbMm3.toFixed(4)} mm^3`,
        );
        expect(maxWingSkewbMm3).toBeLessThan(0.01);
      });
    }, 60000);
  }
});
