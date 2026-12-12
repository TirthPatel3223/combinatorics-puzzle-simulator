/**
 * Exact Manifold 3D overlap check for LanLan Flower Copter across solved, mid-turn,
 * vertex-midway (60 deg), edge-jumble (70.53 deg), and scrambled states.
 *
 *   npx vitest run -c tools/flowercopter/vitest.config.ts overlap
 */

import { describe, expect, it } from 'vitest';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { EDGE_MM, MM } from '../../src/flowercopter/config';
import { AXES } from '../../src/flowercopter/geometry';
import { parseSequence, resolveMove } from '../../src/flowercopter/notation';
import { PIECES, SHAPES } from '../../src/flowercopter/pieces';
import { buildShapeSolid } from '../../src/flowercopter/render/csg';
import { FlowerCopterModel, FlowerCopterState } from '../../src/flowercopter/state';
import { rotation } from '../../src/curvy/orient';

function toMat4(m: Mat3): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
  return [
    m[0], m[3], m[6], 0,
    m[1], m[4], m[7], 0,
    m[2], m[5], m[8], 0,
    0, 0, 0, 1,
  ];
}

const MM3_PER_UNIT3 = (EDGE_MM / 2) ** 3;

describe('LanLan Flower Copter 3D overlap checks', () => {
  it('has < 0.01 mm^3 pairwise solid overlap at rest, mid-turn, and after 60/70.5 deg jumbles', async () => {
    const wasm = await loadManifoldKernel();
    const solids = SHAPES.map((_, i) => buildShapeSolid(wasm, i));
    const model = new FlowerCopterModel();

    const maxOverlapMm3 = (matrices: readonly Mat3[], subset?: Set<number>) => {
      const world = PIECES.map((p, i) => solids[p.shape].transform(toMat4(matrices[i])));
      let worst = 0;
      for (let i = 0; i < world.length; i++) {
        for (let j = i + 1; j < world.length; j++) {
          if (subset && subset.has(i) === subset.has(j)) continue;
          const inter = world[i].intersect(world[j]);
          const vol = inter.volume() * MM3_PER_UNIT3;
          inter.delete();
          if (vol > worst) worst = vol;
        }
      }
      world.forEach((m) => m.delete());
      return worst;
    };

    const stateMats = (st: FlowerCopterState) => PIECES.map((_, i) => st.matrix(i));

    // 1. Solved state
    const solved = FlowerCopterState.solved(model);
    const solvedOverlap = maxOverlapMm3(stateMats(solved));
    console.log(`solved worst overlap: ${solvedOverlap.toFixed(6)} mm^3`);
    expect(solvedOverlap).toBeLessThan(0.01);

    // 2. Sweeps on UF edge (35 deg, 70.53 deg, 90 deg) and UFR corner (30 deg, 60 deg, 90 deg)
    for (const [ax, degs] of [
      [0, [35, 70.53, 90]],
      [12, [30, 60, 90]],
    ] as const) {
      const mov = new Set(solved.members(ax));
      for (const deg of degs) {
        const rad = (deg * Math.PI) / 180;
        const r = rotation(AXES[ax], Math.cos(rad), Math.sin(rad));
        const mats = PIECES.map((_, i) => (mov.has(i) ? mat3Mul(r, solved.matrix(i)) : solved.matrix(i)));
        const ov = maxOverlapMm3(mats, mov);
        console.log(`axis ${ax} @ ${deg} deg worst overlap: ${ov.toFixed(6)} mm^3`);
        expect(ov).toBeLessThan(0.01);
      }
    }

    // 3. Mid-turn DF (90 deg) while UFR is at 60 deg (vertex-midway jumble!)
    const jumbleState = FlowerCopterState.solved(model);
    for (const mv of parseSequence('UFR-')) {
      const t = resolveMove(jumbleState, mv)!;
      expect(t).not.toBeNull();
      jumbleState.apply(t, true);
    }
    const dfAx = 8; // DF
    expect(jumbleState.canTurn(dfAx)).toBe(true);
    const dfMov = new Set(jumbleState.members(dfAx));
    const r90 = rotation(AXES[dfAx], 0, 1);
    const dfMidMats = PIECES.map((_, i) => (dfMov.has(i) ? mat3Mul(r90, jumbleState.matrix(i)) : jumbleState.matrix(i)));
    const dfMidOv = maxOverlapMm3(dfMidMats, dfMov);
    console.log(`DF @ 90 deg during UFR- (60 deg) worst overlap: ${dfMidOv.toFixed(6)} mm^3`);
    expect(dfMidOv).toBeLessThan(0.01);

    // 4. After UFR- DF UFR+ (thorns protruding!)
    for (const mv of parseSequence('DF UFR+')) {
      const t = resolveMove(jumbleState, mv)!;
      expect(t).not.toBeNull();
      jumbleState.apply(t, true);
    }
    const postThornOv = maxOverlapMm3(stateMats(jumbleState));
    console.log(`after UFR- DF UFR+ worst overlap: ${postThornOv.toFixed(6)} mm^3`);
    expect(postThornOv).toBeLessThan(0.01);

    solids.forEach((s) => s.delete());
    void MM;
  });
});
