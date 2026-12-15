import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Mat3 } from '../../src/puzzle/vec';
import { MM } from '../../src/quantum4/config';
import { parseAlgorithm } from '../../src/quantum4/notation';
import { axisTurnAngleMat3 } from '../../src/quantum4/orient';
import { ALL_STICKER_COUNT, QUANTUM_PIECES } from '../../src/quantum4/pieces';
import { buildAllPieceMeshSpecs } from '../../src/quantum4/render/pieces';
import { generateQuantumScramble } from '../../src/quantum4/scramble';
import { QuantumState } from '../../src/quantum4/state';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

function bufferGeoToManifold(geo: THREE.BufferGeometry): Manifold {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const posAttr = nonIdx.getAttribute('position');
  const vertProperties: number[] = [];
  const vertMap = new Map<string, number>();
  const triVerts = new Uint32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    let vi = vertMap.get(key);
    if (vi === undefined) {
      vi = vertProperties.length / 3;
      vertProperties.push(x, y, z);
      vertMap.set(key, vi);
    }
    triVerts[i] = vi;
  }
  if (nonIdx !== geo) nonIdx.dispose();
  const mesh = new wasm.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vertProperties),
    triVerts,
  });
  mesh.merge();
  return new wasm.Manifold(mesh);
}

function mat3ToColMajorMat4(m: Mat3): Mat4 {
  return [
    m[0], m[3], m[6], 0,
    m[1], m[4], m[7], 0,
    m[2], m[5], m[8], 0,
    0, 0, 0, 1,
  ];
}

function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function checkZeroOverlap(solids: readonly Manifold[], label: string): void {
  const bbs = solids.map((m) => m.boundingBox());
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      if (
        bbs[i].max[0] <= bbs[j].min[0] ||
        bbs[j].max[0] <= bbs[i].min[0] ||
        bbs[i].max[1] <= bbs[j].min[1] ||
        bbs[j].max[1] <= bbs[i].min[1] ||
        bbs[i].max[2] <= bbs[j].min[2] ||
        bbs[j].max[2] <= bbs[i].min[2]
      ) {
        continue;
      }
      const inter = solids[i].intersect(solids[j]);
      const vMm3 = inter.volume() / MM ** 3;
      inter.delete();
      expect(vMm3, `${label}: overlap between pieces ${i} and ${j}`).toBeLessThan(0.01);
    }
  }
}

describe('MF8 Quantum Cube V4 3D meshes, manifold integrity & solid clearance', () => {
  const specs = buildAllPieceMeshSpecs(QUANTUM_PIECES);

  it(`builds watertight manifold solids for all ${QUANTUM_PIECES.length} pieces (including concave CSG unions)`, () => {
    const unionedSpecs = buildAllPieceMeshSpecs(QUANTUM_PIECES, wasm);
    scoped((keep) => {
      for (let i = 0; i < unionedSpecs.length; i++) {
        const m = keep(bufferGeoToManifold(unionedSpecs[i].bodyGeo));
        expect(m.isEmpty(), `piece ${i} (${QUANTUM_PIECES[i].kind}) non-manifold`).toBe(false);
        expect(m.decompose().length, `piece ${i} has disconnected components`).toBe(1);
        expect(m.numVert(), `piece ${i} invalid manifold`).toBeGreaterThanOrEqual(4);
        const volMm3 = m.volume() / MM ** 3;
        expect(volMm3, `piece ${i} tiny volume`).toBeGreaterThan(0.5);
        const shrunkVolMm3 =
          unionedSpecs[i].shrunkAtoms.reduce((s, a) => s + a.volume, 0) / MM ** 3;
        expect(volMm3 / shrunkVolMm3, `piece ${i} excess bevel volume loss`).toBeGreaterThan(0.55);
        expect(volMm3 / shrunkVolMm3, `piece ${i} exceeded shrunk bounds`).toBeLessThan(1.001);
      }
    });
    for (const sp of unionedSpecs) {
      sp.bodyGeo.dispose();
      sp.pickGeo.dispose();
      for (const s of sp.stickerGeos) s.dispose();
    }
  });

  it('keeps all 168 stickers planar within [-1, 1]^3 exterior bounds', () => {
    let total = 0;
    for (let i = 0; i < specs.length; i++) {
      total += specs[i].stickerGeos.length;
      for (let si = 0; si < specs[i].stickerGeos.length; si++) {
        const geo = specs[i].stickerGeos[si];
        const pos = geo.getAttribute('position');
        expect(pos.count).toBeGreaterThanOrEqual(6);
        for (let k = 0; k < pos.count; k++) {
          expect(Math.abs(pos.getX(k))).toBeLessThanOrEqual(1.01);
          expect(Math.abs(pos.getY(k))).toBeLessThanOrEqual(1.01);
          expect(Math.abs(pos.getZ(k))).toBeLessThanOrEqual(1.01);
        }
      }
    }
    expect(total).toBe(ALL_STICKER_COUNT);
  });

  it('has < 0.01 mm^3 solid overlap across solved, continuous mid-turns, jumbled, and scrambled poses', () => {
    const unionedSpecs = buildAllPieceMeshSpecs(QUANTUM_PIECES, wasm);
    scoped((keep) => {
      const base = unionedSpecs.map((s) => keep(bufferGeoToManifold(s.bodyGeo)));

      const verifyState = (st: QuantumState, label: string) => {
        const posed = base.map((m, idx) =>
          keep(m.transform(mat3ToColMajorMat4(st.orientation(idx)))),
        );
        checkZeroOverlap(posed, label);
      };

      const solved = new QuantumState(QUANTUM_PIECES);
      verifyState(solved, 'solved');

      // Continuous mid-turn sweep on F+ (15°, 30°, 45°)
      const fMove = solved.checkTurn('F');
      expect(fMove.ok).toBe(true);
      const fSet = new Set(fMove.moving);
      for (const deg of [15, 30, 45]) {
        const rot = axisTurnAngleMat3('F', (deg * Math.PI) / 180);
        const posed = base.map((m, idx) =>
          keep(
            m.transform(
              mat3ToColMajorMat4(
                fSet.has(idx) ? mulMat3(rot, solved.orientation(idx)) : solved.orientation(idx),
              ),
            ),
          ),
        );
        checkZeroOverlap(posed, `F+${deg}deg`);
      }

      // Chiral R L F+ B- setup + continuous sweep on unlocked edge UR (25°, 50°, 70.53°, 90°)
      const setup = solved.clone();
      expect(setup.applyMut({ kind: 'face', axis: 'R', steps: 2 }).ok).toBe(true);
      expect(setup.applyMut({ kind: 'face', axis: 'L', steps: 2 }).ok).toBe(true);
      expect(setup.applyMut({ kind: 'face', axis: 'F', steps: 1 }).ok).toBe(true);
      expect(setup.applyMut({ kind: 'face', axis: 'B', steps: -1 }).ok).toBe(true);
      const urChk = setup.checkTurn('UR');
      expect(urChk.ok).toBe(true);
      const urSet = new Set(urChk.moving);
      for (const deg of [25, 50, 70.528779, 90]) {
        const rot = axisTurnAngleMat3('UR', (deg * Math.PI) / 180);
        const posed = base.map((m, idx) =>
          keep(
            m.transform(
              mat3ToColMajorMat4(
                urSet.has(idx) ? mulMat3(rot, setup.orientation(idx)) : setup.orientation(idx),
              ),
            ),
          ),
        );
        checkZeroOverlap(posed, `F+B-_UR${deg.toFixed(1)}deg`);
      }

      // Plain quarter turns of two opposite faces, then the stops of one freed edge per family,
      // then a face swept through the quarter-turned edge block
      for (const [alg, axis, across] of [['R L', 'UR', 'F'], ['U D', 'UF', 'R'], ['F B', 'FR', 'U']] as const) {
        const st = new QuantumState(QUANTUM_PIECES);
        for (const m of parseAlgorithm(alg)) expect(st.applyMut(m).ok).toBe(true);
        verifyState(st, alg);
        const chk = st.checkTurn(axis);
        expect(chk.ok).toBe(true);
        const set = new Set(chk.moving);
        for (const deg of [25, 70.528779, 90, 109.471221, 180]) {
          const rot = axisTurnAngleMat3(axis, (deg * Math.PI) / 180);
          const posed = base.map((m, idx) =>
            keep(
              m.transform(
                mat3ToColMajorMat4(set.has(idx) ? mulMat3(rot, st.orientation(idx)) : st.orientation(idx)),
              ),
            ),
          );
          checkZeroOverlap(posed, `${alg} ${axis}${deg.toFixed(1)}deg`);
        }

        expect(st.applyMut({ kind: 'edge', axis, stop: 'q+' }).ok).toBe(true);
        const faceChk = st.checkTurn(across);
        expect(faceChk.ok).toBe(true);
        const faceSet = new Set(faceChk.moving);
        for (const deg of [20, 45, 90]) {
          const rot = axisTurnAngleMat3(across, (deg * Math.PI) / 180);
          const posed = base.map((m, idx) =>
            keep(
              m.transform(
                mat3ToColMajorMat4(faceSet.has(idx) ? mulMat3(rot, st.orientation(idx)) : st.orientation(idx)),
              ),
            ),
          );
          checkZeroOverlap(posed, `${alg} ${axis}q ${across}${deg}deg`);
        }
      }

      // Shape-shifted jumbled state
      expect(setup.applyMut({ kind: 'edge', axis: 'UR', stop: 'q+' }).ok).toBe(true);
      verifyState(setup, 'F+B- URq');

      // Continuous center-splitting sweep (`U D UFq' R L2` then sweeping `B` through the tilted Central-X cuts)
      const centSplit = new QuantumState(QUANTUM_PIECES);
      for (const m of parseAlgorithm("U D UFq' R L2")) {
        expect(centSplit.applyMut(m).ok).toBe(true);
      }
      const bChk = centSplit.checkTurn('B');
      expect(bChk.ok).toBe(true);
      const bSet = new Set(bChk.moving);
      for (const deg of [30, 90, 180]) {
        const rot = axisTurnAngleMat3('B', (deg * Math.PI) / 180);
        const posed = base.map((m, idx) =>
          keep(
            m.transform(
              mat3ToColMajorMat4(bSet.has(idx) ? mulMat3(rot, centSplit.orientation(idx)) : centSplit.orientation(idx)),
            ),
          ),
        );
        checkZeroOverlap(posed, `centerSplit_B${deg}deg`);
      }
      for (const m of parseAlgorithm("B2 L2 R' UFq")) {
        expect(centSplit.applyMut(m).ok).toBe(true);
      }
      verifyState(centSplit, 'centerSplit_cubeReturn');

      // Full multi-phase algorithmic scramble
      const scrambled = new QuantumState(QUANTUM_PIECES);
      for (const m of generateQuantumScramble(7)) {
        expect(scrambled.applyMut(m).ok).toBe(true);
      }
      verifyState(scrambled, 'scramble(seed=7)');
    });

    for (const sp of unionedSpecs) {
      sp.bodyGeo.dispose();
      sp.pickGeo.dispose();
      for (const s of sp.stickerGeos) s.dispose();
    }
  }, 300_000);
});
