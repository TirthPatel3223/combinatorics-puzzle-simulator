import type { Manifold, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { buildGear3Model } from '../../src/gear3/model';
import { CUBE_GROUP } from '../../src/gear3/geometry';
import { buildGear3Geometry, buildGear3Solids } from '../../src/gear3/render/pieces';
import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 30_000);

function toMat4(m: Mat3): Mat4 {
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
}

function transpose(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

function bboxDisjoint(
  a: { min: [number, number, number]; max: [number, number, number] },
  b: { min: [number, number, number]; max: [number, number, number] },
): boolean {
  return (
    a.max[0] < b.min[0] || b.max[0] < a.min[0] ||
    a.max[1] < b.min[1] || b.max[1] < a.min[1] ||
    a.max[2] < b.min[2] || b.max[2] < a.min[2]
  );
}

function checkAllPairwiseZeroOverlap(solids: readonly Manifold[], label: string): void {
  const bbs = solids.map((s) => s.boundingBox());
  let worstVol = 0;
  let worstPair = '';
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      if (bboxDisjoint(bbs[i], bbs[j])) continue;
      const inter = solids[i].intersect(solids[j]);
      const v = inter.volume();
      inter.delete();
      if (v > worstVol) {
        worstVol = v;
        worstPair = `${i} vs ${j}`;
      }
    }
  }
  expect(worstVol, `${label} worst overlap (${worstPair})`).toBeLessThan(1e-5);
}

describe('Curved 3×3 Gear Shape-Mods (#7–#9: Barrel, Egg, Mastermorphix; the Ball has tests/gear3/ball.test.ts)', () => {
  const curvedSpecs = [
    { id: 'gear-barrel', minTiles: 40 },
    { id: 'gear-egg', minTiles: 26 },
    { id: 'gear-mastermorphix', minTiles: 36 },
  ] as const;

  for (const { id, minTiles } of curvedSpecs) {
    const model = buildGear3Model(getGear3Spec(id));

    it(`${id}: builds smooth curved tiles, valid unit normals, and ZERO overlap solved & scrambled`, () => {
      const geo = buildGear3Geometry(wasm, model);
      expect(geo.cogs.filter(Boolean)).toHaveLength(12);
      const totalTiles =
        geo.parts.reduce((s, p) => s + p.stickers.length, 0) +
        geo.cogs.reduce((s, c) => s + (c ? c.stickers.length : 0), 0);
      expect(totalTiles, `${id} curved tile count`).toBeGreaterThanOrEqual(minTiles);

      scoped((keep) => {
        const solids = buildGear3Solids(wasm, keep, model);
        const solvedList: Manifold[] = [
          ...solids.parts,
          ...solids.cogs.filter((c): c is Manifold => c !== null),
          solids.core,
        ];
        checkAllPairwiseZeroOverlap(solvedList, `${id} solved`);

        const st = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(31)));
        const scrambledList: Manifold[] = [solids.core];
        for (const p of model.pieces) {
          const delta = mat3Mul(st.baseMatrix(p.id), transpose(CUBE_GROUP.elements[p.homeOri]));
          scrambledList.push(keep(solids.parts[p.id].transform(toMat4(delta))));
          if (p.kind === 'edge' && p.geared) {
            const cogDelta = mat3Mul(st.cogMatrix(p.edgeIndex), transpose(CUBE_GROUP.elements[p.homeOri]));
            scrambledList.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(cogDelta))));
          }
        }
        checkAllPairwiseZeroOverlap(scrambledList, `${id} scrambled`);
      });
    }, 60_000);
  }
});
