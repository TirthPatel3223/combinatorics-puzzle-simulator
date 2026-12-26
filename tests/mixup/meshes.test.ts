import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MIXUP_CATALOG as ALL_MIXUP, type MixupSpec } from '../../src/mixup/catalog';
import { coreRadiusForFamily } from '../../src/mixup/config';
import { type SliceId } from '../../src/mixup/geometry';
import {
  axisTurnAngleMat3,
} from '../../src/mixup/orient';
import { parseMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs, SCENE_HALF_EXTENT, SCENE_MM } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

/** The 13 WitEden cubes plus the Son-Mum V1; Son-Mum V2 has its own tests in sonmum.test.ts (shell cells, not core-anchored). */
// The octahedral Mixups rub a little as they turn, as the real ones do: octahedral.test.ts checks theirs.
const MIXUP_CATALOG = ALL_MIXUP.filter((s) => s.family !== 'sonmum' && s.family !== 'octahedral');

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 60_000);

function toMat4(m: Mat3): Mat4 {
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
}

function bufferGeoToManifold(geo: THREE.BufferGeometry): Manifold {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;

  const vertMap = new Map<string, number>();
  const vertProps: number[] = [];
  const triVerts: number[] = [];

  const getVertIdx = (vi: number): number => {
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const id = vertProps.length / 3;
    vertProps.push(x, y, z);
    vertMap.set(key, id);
    return id;
  };

  for (let t = 0; t < triCount; t++) {
    const a = getVertIdx(idx ? idx.getX(t * 3) : t * 3);
    const b = getVertIdx(idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    const c = getVertIdx(idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    if (a !== b && b !== c && c !== a) {
      triVerts.push(a, b, c);
    }
  }

  const mesh = new wasm.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vertProps),
    triVerts: new Uint32Array(triVerts),
  });
  mesh.merge();
  return new wasm.Manifold(mesh);
}

function checkZeroOverlap(
  solids: readonly Manifold[],
  spec: MixupSpec,
  state: MixupState,
  label: string,
): void {
  const bbs = solids.map((s) => s.boundingBox());
  let worstMm3 = 0;
  let pair = '';
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = bbs[i];
      const b = bbs[j];
      if (
        a.max[0] < b.min[0] ||
        b.max[0] < a.min[0] ||
        a.max[1] < b.min[1] ||
        b.max[1] < a.min[1] ||
        a.max[2] < b.min[2] ||
        b.max[2] < a.min[2]
      ) {
        continue;
      }
      const inter = solids[i].intersect(solids[j]);
      const vMm3 = inter.volume() / SCENE_MM ** 3;
      inter.delete();
      if (vMm3 > worstMm3) {
        worstMm3 = vMm3;
        pair = `${state.pieces[i].label}(${i}) vs ${state.pieces[j].label}(${j})`;
      }
    }
  }
  expect(worstMm3, `${spec.id} ${label}: worst overlap ${worstMm3.toFixed(6)} mm³ (${pair})`).toBeLessThan(0.01);
}

function checkMidTurnSweep(
  bases: readonly Manifold[],
  spec: MixupSpec,
  state: MixupState,
  sliceId: SliceId,
  stepAnglesDeg: readonly number[],
  t: (m: Manifold) => Manifold,
): void {
  const check = state.checkTurn(sliceId, 1);
  expect(check.ok, `${spec.id} ${sliceId} legal for sweep`).toBe(true);
  if (!check.ok) return;

  const movingSet = new Set(check.movingIndices);
  for (const deg of stepAnglesDeg) {
    const rad = (check.slice.cwSign * deg * Math.PI) / 180;
    const sweepRot = axisTurnAngleMat3(check.slice.axis, rad);
    scoped(() => {
      const transformed = bases.map((b, i) => {
        const baseM = state.getPieceMatrix(i);
        const m = movingSet.has(i) ? mat3Mul(sweepRot, baseM) : baseM;
        return t(b.transform(toMat4(m)));
      });
      checkZeroOverlap(transformed, spec, state, `sweep ${sliceId}@${deg}°`);
    });
  }
}

describe('Mixup 3D watertightness & manifold zero-overlap verification', () => {
  it('builds watertight valid beveled solids and passes solved + mid-turn + scrambled overlap < 0.01 mm³ for every model', () => {
    for (let idx = 0; idx < MIXUP_CATALOG.length; idx++) {
      const spec = MIXUP_CATALOG[idx];
      const state = MixupState.solved(spec);
      const coreNorm = coreRadiusForFamily(spec.family);
      const meshSpecs = buildAllPieceMeshSpecs(state.pieces, coreNorm, wasm, undefined, spec.hollow);

      scoped((t) => {
        const coreBall = t(wasm.Manifold.sphere(coreNorm * SCENE_HALF_EXTENT, 36));
        const bases = meshSpecs.map((ms, pi) => {
          const m = t(bufferGeoToManifold(ms.bodyGeo));
          expect(m.isEmpty(), `${spec.id} piece ${pi} non-empty`).toBe(false);
          expect(m.volume(), `${spec.id} piece ${pi} positive vol`).toBeGreaterThan(0);
          const coreInter = m.intersect(coreBall);
          const coreVolMm3 = coreInter.volume() / SCENE_MM ** 3;
          coreInter.delete();
          expect(coreVolMm3, `${spec.id} piece ${pi} (${state.pieces[pi].label}) core overlap`).toBeLessThan(0.01);

          // Verify every piece anchors near or onto the internal ball core (no floating shells)
          const bb = m.boundingBox();
          const pos = ms.bodyGeo.getAttribute('position');
          let minR = Infinity;
          for (let vi = 0; vi < pos.count; vi++) {
            const r = Math.hypot(pos.getX(vi), pos.getY(vi), pos.getZ(vi)) / SCENE_HALF_EXTENT;
            if (r < minR) minR = r;
          }
          expect(bb.max[0]).toBeGreaterThan(bb.min[0]);
          expect(
            minR,
            `${spec.id} piece ${pi} (${state.pieces[pi].label}) minR=${minR.toFixed(4)} anchored near core`,
          ).toBeLessThan(spec.family === 'sonmum-v1' || spec.family === 'sonmum4-v2' || spec.family === 'sonmum4-v3' || spec.family === 'sonmum-hybrid' ? 0.95 : spec.family === 'limcube4v4' || spec.family === 'limcube-master' ? 0.85 : 0.78);
          return m;
        });

        // 1. Solved state zero overlap
        checkZeroOverlap(bases, spec, state, 'solved');

        // 2. Mid-turn sweep (15°, 22.5°, 30° / 45°) on middle slice E
        const sweepAngles = spec.middleStepDeg === 30 ? [10, 20, 30, 45, 60] : [15, 22.5, 35, 45];
        checkMidTurnSweep(bases, spec, state, 'E', sweepAngles, t);

        // Apply E (45° or 30°), then test sweep of outer U and perpendicular M, and 4-layer Eu / Rw / Uw if available
        if (spec.id === 'limcube-4x4-mixup-iv') {
          checkMidTurnSweep(bases, spec, state, 'Uw', [30, 60], t);
          checkMidTurnSweep(bases, spec, state, 'Eu', [10, 20], t);
        } else if (spec.id === 'limcube-4x4-mixup-ii') {
          expect(state.tryTurn('E', 1)).toBe(true);
          expect(state.tryTurn('R', 1)).toBe(true);
          expect(state.tryTurn('L', 1)).toBe(true);
          checkMidTurnSweep(bases, spec, state, 'Uw', [30, 60], t);
          checkMidTurnSweep(bases, spec, state, 'Eu', [10, 20], t);
          expect(state.tryTurn('L', -1)).toBe(true);
          expect(state.tryTurn('R', -1)).toBe(true);
          expect(state.tryTurn('E', -1)).toBe(true);
        }
        if (spec.family === 'limcube-master' || spec.family === 'sonmum-hybrid') {
          // Clear a middle plane where blocks or bars keep it shut, then sweep every kind of slice that is free
          // there, and again in a full scramble: the half layers are what these puzzles are about.
          const unlock = { 'limcube-master-mixup-ii': 'M E', 'limcube-master-mixup-vii': 'M E3 S3 M3' }[spec.id as string] ?? '';
          const opened = state.clone();
          for (const m of unlock ? parseMoves(unlock, opened.sliceMap) : []) opened.turn(m.slice, m.steps);
          const scrambled = MixupState.solved(spec);
          scrambleMixup(scrambled, undefined, 7);
          for (const [name, s] of [['opened', opened], ['scrambled', scrambled]] as const) {
            const free = s.legalSlices();
            if (spec.layers[0] === 4 && name === 'opened') expect(free.length, `${spec.id} has a clear plane`).toBeGreaterThan(9);
            for (const kind of [/^[UDLRFB]$/, /^[MES]$/, /w$/, /^[MES][lrudfb]$/]) {
              const slice = free.find((x) => kind.test(x.id));
              if (slice) checkMidTurnSweep(bases, spec, s, slice.id, slice.stepOrder === 4 ? [20, 45] : [10, 20], t);
            }
          }
        }
        expect(state.tryTurn('E', 1)).toBe(true);
        checkMidTurnSweep(bases, spec, state, 'U', [22.5, 45, 67.5], t);
        if (spec.family === 'edge-split' && spec.layers[0] === 4) {
          checkMidTurnSweep(bases, spec, state, 'Rw', [30, 60], t);
        }

        // 3. Scrambled state after 16 random legal moves
        const scrambled = MixupState.solved(spec);
        scrambleMixup(scrambled, 16, 4000 + idx * 19);
        scoped((ts) => {
          const placed = bases.map((b, i) => ts(b.transform(toMat4(scrambled.getPieceMatrix(i)))));
          checkZeroOverlap(placed, spec, scrambled, 'scrambled-16');
        });
      });

      for (const ms of meshSpecs) {
        ms.bodyGeo.dispose();
        ms.pickGeo.dispose();
        for (const s of ms.stickers) s.geometry.dispose();
      }
    }
  }, 300_000);
});
