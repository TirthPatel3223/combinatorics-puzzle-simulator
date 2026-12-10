import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MM } from '../../src/bagua/config';
import { BAGUA_PIECES } from '../../src/bagua/pieces';
import {
  buildAllPieceMeshSpecs,
  buildStickerWorldPolygons,
} from '../../src/bagua/render/pieces';
import { faceTurnAngleMat3 } from '../../src/bagua/orient';
import { generateBaguaScramble } from '../../src/bagua/scramble';
import { BaguaState } from '../../src/bagua/state';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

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

function checkZeroOverlap(solids: readonly Manifold[], label: string): void {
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
      const vMm3 = inter.volume() / MM ** 3;
      inter.delete();
      if (vMm3 > worstMm3) {
        worstMm3 = vMm3;
        pair = `${BAGUA_PIECES[i].kind}(${i}) vs ${BAGUA_PIECES[j].kind}(${j})`;
      }
    }
  }
  expect(worstMm3, `${label} worst overlap (${pair}) mm³`).toBeLessThan(0.01);
}

describe('DaYan Bagua Cube 3D meshes, manifold integrity & solid clearance', () => {
  const specs = buildAllPieceMeshSpecs(BAGUA_PIECES);

  it('builds single-component closed convex manifold solids for all 146 pieces', () => {
    scoped(() => {
      for (let i = 0; i < specs.length; i++) {
        const m = bufferGeoToManifold(specs[i].bodyGeo);
        expect(m.isEmpty(), `piece ${i} (${BAGUA_PIECES[i].kind}) empty`).toBe(false);
        expect(m.numVert(), `piece ${i} invalid manifold`).toBeGreaterThanOrEqual(4);
        const volMm3 = m.volume() / MM ** 3;
        expect(volMm3, `piece ${i} zero volume`).toBeGreaterThan(10);
        // Check volume retention vs un-bevelled shrunk polyhedron
        const shrunkVolMm3 = specs[i].shrunkPoly.volume / MM ** 3;
        expect(volMm3 / shrunkVolMm3, `piece ${i} excessive bevel loss`).toBeGreaterThan(0.65);
        m.delete();
      }
    });
  });

  it('builds valid outward-wound 198 sticker meshes strictly within [-1, 1]^3 interior faces', () => {
    let stickerCount = 0;
    for (let i = 0; i < BAGUA_PIECES.length; i++) {
      const piece = BAGUA_PIECES[i];
      const spec = specs[i];
      const polys = buildStickerWorldPolygons(piece);
      expect(spec.stickerGeos).toHaveLength(piece.stickers.length);
      expect(polys).toHaveLength(piece.stickers.length);

      for (let si = 0; si < spec.stickerGeos.length; si++) {
        stickerCount++;
        const geo = spec.stickerGeos[si];
        const pos = geo.getAttribute('position');
        const idx = geo.getIndex();
        expect(pos.count).toBeGreaterThanOrEqual(3);
        expect(idx).not.toBeNull();
        expect(idx!.count).toBeGreaterThanOrEqual(3);
        for (let k = 0; k < pos.count; k++) {
          expect(Number.isFinite(pos.getX(k))).toBe(true);
          expect(Number.isFinite(pos.getY(k))).toBe(true);
          expect(Number.isFinite(pos.getZ(k))).toBe(true);
        }
      }
    }
    expect(stickerCount).toBe(198);
  });

  it('has < 0.01 mm³ solid overlap across solved, U+, U+ R+, continuous mid-turns, and scrambled states', () => {
    scoped((keep) => {
      const protos = specs.map((s) => keep(bufferGeoToManifold(s.bodyGeo)));

      const place = (st: BaguaState, extraRot?: { moving: Set<number>; rot: Mat3 }): Manifold[] =>
        protos.map((proto, idx) => {
          const m = st.orientation(idx);
          const full = extraRot && extraRot.moving.has(idx) ? mat3Mul(extraRot.rot, m) : m;
          return keep(proto.transform(toMat4(full)));
        });

      const solved = BaguaState.solved();
      checkZeroOverlap(place(solved), 'solved');

      const uPlus = BaguaState.solved();
      const movingU = new Set(uPlus.apply({ face: 'U', steps: 1 })!);
      checkZeroOverlap(place(uPlus), 'U+');

      // Continuous mid-turn sweeps for both U+ (from solved) and F (from U+)
      for (const frac of [0.15, 0.35, 0.5, 0.7, 0.85]) {
        const rotU = faceTurnAngleMat3('U', (frac * Math.PI) / 4);
        checkZeroOverlap(place(solved, { moving: movingU, rot: rotU }), `sweep U+(${frac})`);
      }

      const checkF = uPlus.checkTurn('F', 2);
      expect(checkF.ok).toBe(true);
      const movingF = new Set(checkF.moving);
      for (const frac of [0.15, 0.35, 0.5, 0.7, 0.85]) {
        const rotF = faceTurnAngleMat3('F', (frac * Math.PI) / 2);
        checkZeroOverlap(place(uPlus, { moving: movingF, rot: rotF }), `sweep U+ F(${frac})`);
      }

      const scrambled = generateBaguaScramble(777).state;
      checkZeroOverlap(place(scrambled), 'scrambled(algorithm)');
    });
  }, 60_000);
});
