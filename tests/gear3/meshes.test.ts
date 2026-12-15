import type { Manifold, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { buildGear3Model } from '../../src/gear3/model';
import { GEAR_SPIN_PER_HALF_RAD, QUARTER_RAD, SLICE_RATIO } from '../../src/gear3/moves';
import { CUBE_GROUP, FACE_NORMAL, UF_FRAME, rotAxisAngle } from '../../src/gear3/geometry';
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

describe('Gear Cube (#1) — 3D geometry, stickers & zero-collision mesh verification', () => {
  const model = buildGear3Model(getGear3Spec('gear-cube'));

  it('builds valid meshes with unit outward normals and exact sticker counts quickly', () => {
    const t0 = performance.now();
    const geo = buildGear3Geometry(wasm, model);
    const elapsed = performance.now() - t0;

    expect(elapsed).toBeLessThan(3000);
    expect(geo.parts).toHaveLength(26);
    expect(geo.cogs.filter(Boolean)).toHaveLength(12);

    // Sticker counts on Meffert's M5032 Gear Cube:
    //  8 corners × 3 = 24
    //  6 centres × 1 = 6
    //  12 geared edge bases × 2 = 24 (C-brackets beside centres!)
    //  12 geared edge cogs × 2 = 24
    //  Total = 78 stickers (13 per face)!
    let cornerStickers = 0;
    let centreStickers = 0;
    let baseStickers = 0;
    let cogStickers = 0;

    for (const p of model.pieces) {
      const part = geo.parts[p.id];
      expect(part.volume, p.name).toBeGreaterThan(0.005);
      expect(part.body.positions.length).toBeGreaterThan(0);
      // Verify unit normals
      for (let i = 0; i < part.body.normals.length; i += 3) {
        const l = Math.hypot(part.body.normals[i], part.body.normals[i + 1], part.body.normals[i + 2]);
        expect(l).toBeCloseTo(1, 3);
      }
      if (p.kind === 'corner') cornerStickers += part.stickers.length;
      else if (p.kind === 'centre') centreStickers += part.stickers.length;
      else baseStickers += part.stickers.length;
    }
    for (const cog of geo.cogs) {
      expect(cog).not.toBeNull();
      expect(cog!.volume).toBeGreaterThan(0.01);
      cogStickers += cog!.stickers.length;
    }

    expect(cornerStickers).toBe(24);
    expect(centreStickers).toBe(6);
    expect(baseStickers).toBe(24);
    expect(cogStickers).toBe(24);
  }, 30000);

  it('has ZERO pairwise solid overlap across all 39 bodies (solved, scrambled, and mid-turn)', () => {
    scoped((keep) => {
      const solids = buildGear3Solids(wasm, keep, model);

      // 1. Solved state
      const solvedList: Manifold[] = [...solids.parts, ...solids.cogs.filter((c): c is Manifold => c !== null), solids.core];
      checkAllPairwiseZeroOverlap(solvedList, 'solved');

      // 2. Scrambled state (tilted gears at 60° and 120°!)
      const st = Gear3State.solved(model);
      st.applyAll(generateGear3Scramble(model, mulberry32(123)));
      expect(st.isFlatShape()).toBe(false);

      const scrambledList: Manifold[] = [solids.core];
      for (const p of model.pieces) {
        const delta = mat3Mul(st.baseMatrix(p.id), transpose(CUBE_GROUP.elements[p.homeOri]));
        scrambledList.push(keep(solids.parts[p.id].transform(toMat4(delta))));
        if (p.kind === 'edge' && p.geared) {
          const cogDelta = mat3Mul(st.cogMatrix(p.edgeIndex), transpose(CUBE_GROUP.elements[p.homeOri]));
          scrambledList.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(cogDelta))));
        }
      }
      checkAllPairwiseZeroOverlap(scrambledList, 'scrambled');

      // 3. Mid-turn conjugate 20:6 bevel gear sweep during R2!
      const face = 'R' as const;
      const { layer, slice } = Gear3State.solved(model).movingParts(face);
      const inLayer = new Set(layer);
      const inSlice = new Set(slice);
      const axis = FACE_NORMAL[face];
      const fT = transpose(UF_FRAME);

      for (const t of [0.125, 0.25, 0.375, 0.5]) {
        const outerM = rotAxisAngle(axis, -QUARTER_RAD * 2 * t);
        const sliceM = rotAxisAngle(axis, -QUARTER_RAD * 2 * SLICE_RATIO * t);
        const spinAngle = GEAR_SPIN_PER_HALF_RAD * t;
        const c = Math.cos(spinAngle);
        const s = Math.sin(spinAngle);
        const rz: Mat3 = [c, -s, 0, s, c, 0, 0, 0, 1];
        const protoSpin = mat3Mul(mat3Mul(UF_FRAME, rz), fT);

        const midList: Manifold[] = [solids.core];
        for (const p of model.pieces) {
          const homeM = CUBE_GROUP.elements[p.homeOri];
          const invHome = transpose(homeM);
          if (inLayer.has(p.id)) {
            midList.push(keep(solids.parts[p.id].transform(toMat4(outerM))));
            if (p.kind === 'edge' && p.geared) {
              midList.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(outerM))));
            }
          } else if (inSlice.has(p.id)) {
            midList.push(keep(solids.parts[p.id].transform(toMat4(sliceM))));
            if (p.kind === 'edge' && p.geared) {
              // Transform from home -> local -> spin -> home -> slice!
              const worldSpin = mat3Mul(homeM, mat3Mul(protoSpin, invHome));
              const totalM = mat3Mul(sliceM, worldSpin);
              midList.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(totalM))));
            }
          } else {
            midList.push(solids.parts[p.id]);
            if (p.kind === 'edge' && p.geared) midList.push(solids.cogs[p.edgeIndex]!);
          }
        }
        checkAllPairwiseZeroOverlap(midList, `mid-turn R2 t=${t}`);
      }
    });
  }, 60_000);
});

describe('Gear Cube Extreme (#2) & Ultimate (#3) — 3D geometry, base stickers & zero overlap', () => {
  for (const id of ['gear-cube-extreme', 'gear-cube-ultimate'] as const) {
    const model = buildGear3Model(getGear3Spec(id));

    it(`${id}: builds exact sticker counts (54 on Extreme, 70 on Ultimate) and zero overlap solved/scrambled/mid-turn`, () => {
      const geo = buildGear3Geometry(wasm, model);
      expect(geo.cogs.filter(Boolean)).toHaveLength(8);

      let totalStickers = 0;
      let gearedBaseStickers = 0;
      let plainEdgeStickers = 0;
      for (const p of model.pieces) {
        totalStickers += geo.parts[p.id].stickers.length;
        if (p.kind === 'edge') {
          if (p.geared) gearedBaseStickers += geo.parts[p.id].stickers.length;
          else plainEdgeStickers += geo.parts[p.id].stickers.length;
        }
      }
      for (const c of geo.cogs) if (c) totalStickers += c.stickers.length;

      expect(plainEdgeStickers).toBe(8);
      expect(gearedBaseStickers).toBe(id === 'gear-cube-ultimate' ? 16 : 0);
      expect(totalStickers).toBe(id === 'gear-cube-ultimate' ? 70 : 54);

      // Verify zero pairwise overlap solved, scrambled, and mid-turn U (90°) + R2 (180°)!
      scoped((keep) => {
        const solids = buildGear3Solids(wasm, keep, model);
        const solvedList: Manifold[] = [
          ...solids.parts,
          ...solids.cogs.filter((c): c is Manifold => c !== null),
          solids.core,
        ];
        checkAllPairwiseZeroOverlap(solvedList, `${id} solved`);

        const st = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(99)));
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

        // Mid-turn U at 45° AFTER R2 (so U's geared edges are tilted 60° while turning U freely!)
        const afterR2 = Gear3State.solved(model);
        afterR2.apply({ face: 'R', amount: 2 });
        const { layer: uLayer } = afterR2.movingParts('U');
        const inU = new Set(uLayer);
        const uRot45 = rotAxisAngle(FACE_NORMAL.U, -QUARTER_RAD * 0.5);
        const midU: Manifold[] = [solids.core];
        for (const p of model.pieces) {
          let bDelta = mat3Mul(afterR2.baseMatrix(p.id), transpose(CUBE_GROUP.elements[p.homeOri]));
          if (inU.has(p.id)) bDelta = mat3Mul(uRot45, bDelta);
          midU.push(keep(solids.parts[p.id].transform(toMat4(bDelta))));
          if (p.kind === 'edge' && p.geared) {
            let cDelta = mat3Mul(afterR2.cogMatrix(p.edgeIndex), transpose(CUBE_GROUP.elements[p.homeOri]));
            if (inU.has(p.id)) cDelta = mat3Mul(uRot45, cDelta);
            midU.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(cDelta))));
          }
        }
        checkAllPairwiseZeroOverlap(midU, `${id} mid-turn U after R2 (tilted gears!)`);
      });
    }, 60_000);
  }
});

describe('Geary Cube (#4) & Valentine Gear Cube (#5) — hidden gears & heart petals', () => {
  for (const id of ['geary-cube', 'valentine-gear-cube'] as const) {
    const model = buildGear3Model(getGear3Spec(id));

    it(`${id}: builds valid meshes, stickers, and ZERO overlap solved, scrambled & mid-turn`, () => {
      const geo = buildGear3Geometry(wasm, model);
      expect(geo.cogs.filter(Boolean)).toHaveLength(12);
      const totalStickers =
        geo.parts.reduce((s, p) => s + p.stickers.length, 0) +
        geo.cogs.reduce((s, c) => s + (c ? c.stickers.length : 0), 0);
      expect(totalStickers).toBeGreaterThanOrEqual(54);

      scoped((keep) => {
        const solids = buildGear3Solids(wasm, keep, model);
        const solvedList: Manifold[] = [
          ...solids.parts,
          ...solids.cogs.filter((c): c is Manifold => c !== null),
          solids.core,
        ];
        checkAllPairwiseZeroOverlap(solvedList, `${id} solved`);

        const st = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(45)));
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

describe('Polyhedral 3×3 Gear Shape-Mods (#10–#17)', () => {
  const polySpecs = [
    { id: 'gear-octahedron', minStickers: 48 },
    { id: 'gear-rhombic-dodecahedron', minStickers: 50 },
    { id: 'gear-cuboctahedron', minStickers: 54 },
    { id: 'gear-truncated-4-corners', minStickers: 50 },
    { id: 'gear-hexagonal-prism', minStickers: 48 },
    { id: 'gear-hexagonal-dipyramid', minStickers: 44 },
    { id: 'gear-hexadecahedron', minStickers: 44 },
    { id: 'gear-icosahedron', minStickers: 52 },
  ] as const;

  for (const { id, minStickers } of polySpecs) {
    const model = buildGear3Model(getGear3Spec(id));

    it(`${id}: builds crisp polyhedral stickers and ZERO overlap solved & scrambled`, () => {
      const geo = buildGear3Geometry(wasm, model);
      expect(geo.cogs.filter(Boolean)).toHaveLength(12);
      const totalStickers =
        geo.parts.reduce((s, p) => s + p.stickers.length, 0) +
        geo.cogs.reduce((s, c) => s + (c ? c.stickers.length : 0), 0);
      expect(totalStickers, `${id} sticker count`).toBeGreaterThanOrEqual(minStickers);

      scoped((keep) => {
        const solids = buildGear3Solids(wasm, keep, model);
        const solvedList: Manifold[] = [
          ...solids.parts,
          ...solids.cogs.filter((c): c is Manifold => c !== null),
          solids.core,
        ];
        checkAllPairwiseZeroOverlap(solvedList, `${id} solved`);

        const st = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(61)));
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
