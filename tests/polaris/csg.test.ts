import { describe, expect, it } from 'vitest';
import { MM } from '../../src/polaris/config';
import { CORNERS } from '../../src/polaris/geometry';
import { turnFor } from '../../src/polaris/notation';
import { buildModel } from '../../src/polaris/pieces';
import { PolarisState } from '../../src/polaris/state';
import {
  buildAllShapeGeometries,
  buildCenterSolid,
  buildCornerSolid,
  buildEdgeSolid,
  defaultCsgOptions,
  loadManifold,
} from '../../src/polaris/render/csg';
import { scoped } from '../../src/render/manifold';
import { axisAngleMat3, type Mat3 } from '../../src/puzzle/vec';

function mat3ToColMat4(m: Mat3): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
}

describe('Polaris Cube CSG & 3D collision checks', () => {
  it('builds 3 single-component watertight prototypes whose volumes sum to cube - core', async () => {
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
    expect(shapes[2].parts.length).toBe(2); // Edge: 2 face colors

    const totalExact = 6 * shapes[0].volume + 8 * shapes[1].volume + 24 * shapes[2].volume;
    const cubeMinusCore = 8 - (4 / 3) * Math.PI * opts.coreR ** 3;
    // Exact solids fill ~90% of cube - core with smooth circular raceways down to coreR = 0.36
    expect(totalExact).toBeGreaterThan(cubeMinusCore * 0.72);
    expect(totalExact).toBeLessThanOrEqual(cubeMinusCore + 1e-3);
  }, 20000);

  it('has < 0.01 mm^3 solid overlap at rest and across 60° corner + 120° Skewb mid-turn sweeps', async () => {
    const wasm = await loadManifold();
    const opts = defaultCsgOptions();
    const model = buildModel();
    const shrink = opts.gap / 2;
    const mm3PerUnit3 = (1 / MM) ** 3;

    scoped((keep) => {
      const proto = [
        buildCenterSolid(wasm, keep, opts, shrink),
        buildCornerSolid(wasm, keep, opts, shrink),
        buildEdgeSolid(wasm, keep, opts, shrink),
      ];
      // Place all 38 pieces at solved
      const placed = model.pieces.map((p) => keep(proto[p.shape].transform(mat3ToColMat4(p.home))));

      // 1. Check resting pairwise overlaps (especially center vs neighboring corner & edges)
      let maxRestMm3 = 0;
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const inter = keep(placed[i].intersect(placed[j]));
          const vol = inter.volume() * mm3PerUnit3;
          if (vol > maxRestMm3) maxRestMm3 = vol;
        }
      }
      expect(maxRestMm3).toBeLessThan(0.01);

      // 2. Check UFR 60° corner turn sweep at t = 10°, 20°, 30°, 40°, 50°, 60° against ALL non-cap pieces (centers + neighboring corners/edges)!
      const ufrAxis = CORNERS[0].axis;
      const capIds = model.pieces.filter((p) => p.homeCorner === 0).map((p) => p.id);
      const capSet = new Set(capIds);
      let maxTurnMm3 = 0;
      let worstAngle = 0;
      let worstTurnPair = '';
      for (const deg of [10, 20, 30, 40, 50, 60]) {
        const mRot = mat3ToColMat4(axisAngleMat3(ufrAxis, (deg * Math.PI) / 180));
        for (const ci of capIds) {
          const moved = keep(placed[ci].transform(mRot));
          for (let oi = 0; oi < placed.length; oi++) {
            if (capSet.has(oi)) continue;
            const inter = keep(moved.intersect(placed[oi]));
            const vol = inter.volume() * mm3PerUnit3;
            if (vol > maxTurnMm3) {
              maxTurnMm3 = vol;
              worstAngle = deg;
              worstTurnPair = `${model.pieces[ci].name} vs ${model.pieces[oi].name}`;
            }
          }
        }
      }
      console.log(`Max corner-turn mid-sweep overlap: ${maxTurnMm3.toFixed(4)} mm^3 (at ${worstAngle}°, ${worstTurnPair})`);
      expect(maxTurnMm3).toBeLessThan(0.01);

      // 3. Check 120° Skewb turn mid-sweep overlap (after twisting all 8 corners +60°!)
      const skewed = placed.map((m, idx) => {
        const p = model.pieces[idx];
        if (p.kind === 'center') return m;
        const cAxis = CORNERS[p.homeCorner].axis;
        return keep(m.transform(mat3ToColMat4(axisAngleMat3(cAxis, Math.PI / 3))));
      });
      const st = PolarisState.solved(model);
      for (const c of CORNERS) st.apply(turnFor(c.twistName, -1, 60)); // +60 right-handed
      const check = st.turnCheck('UFR');
      expect(check.ok).toBe(true);
      const movSet = new Set(check.moving);
      let maxSkewbMm3 = 0;
      let worstSkewbDeg = 0;
      let worstPair = '';
      for (const deg of [20, 40, 60, 80, 100]) {
        const mRot = mat3ToColMat4(axisAngleMat3(ufrAxis, (deg * Math.PI) / 180));
        for (const mi of check.moving) {
          const moved = keep(skewed[mi].transform(mRot));
          for (let fi = 0; fi < skewed.length; fi++) {
            if (movSet.has(fi)) continue;
            const inter = keep(moved.intersect(skewed[fi]));
            const vol = inter.volume() * mm3PerUnit3;
            if (vol > maxSkewbMm3) {
              maxSkewbMm3 = vol;
              worstSkewbDeg = deg;
              worstPair = `${model.pieces[mi].name} vs ${model.pieces[fi].name}`;
            }
          }
        }
      }
      console.log(`Max Skewb-turn mid-sweep overlap: ${maxSkewbMm3.toFixed(4)} mm^3 (at ${worstSkewbDeg}°, ${worstPair})`);
      expect(maxSkewbMm3).toBeLessThan(0.01);
    });
  }, 30000);
});
