import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { AXIS_NORMALS as AX_NORM, CUBE_FACE_NORMALS as FACE_NORM, SOLVED_STOP_RADIANS as STOPS_RAD } from '../../src/insanity/geometry';
import { MM, PUZZLE_INFO } from '../../src/insanity/config';
import { INSANITY_CORE, INSANITY_PIECES } from '../../src/insanity/pieces';
import { rotation } from '../../src/insanity/orient';
import { buildAllPieceMeshSpecs, buildCoreGeometry } from '../../src/insanity/render/pieces';
import { generateScramble, LINERPZ_CORNER_TWIST, QUUADOR_EDGE_SWAP, runAlgorithm } from '../../src/insanity/scramble';
import { InsanityState } from '../../src/insanity/state';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
});

function bufferGeoToManifold(geo: THREE.BufferGeometry): Manifold {
  const posAttr = geo.getAttribute('position');
  const idxAttr = geo.getIndex();
  const triCount = idxAttr ? idxAttr.count / 3 : posAttr.count / 3;
  const vertProperties = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    vertProperties[i * 3 + 0] = posAttr.getX(i);
    vertProperties[i * 3 + 1] = posAttr.getY(i);
    vertProperties[i * 3 + 2] = posAttr.getZ(i);
  }
  const triVerts = new Uint32Array(triCount * 3);
  if (idxAttr) {
    for (let i = 0; i < idxAttr.count; i++) triVerts[i] = idxAttr.getX(i);
  } else {
    for (let i = 0; i < triCount * 3; i++) triVerts[i] = i;
  }
  const mesh = new wasm.Mesh({ numProp: 3, vertProperties, triVerts });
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
      expect(vMm3, `${label}: overlap between solids ${i} and ${j}`).toBeLessThan(0.01);
    }
  }
}

describe('Pitcher Insanity Cube 3D meshes, manifold integrity & solid clearance', () => {
  const specs = buildAllPieceMeshSpecs(INSANITY_PIECES);
  const coreGeo = buildCoreGeometry();

  it('builds closed manifold solids for all 17 moving pieces and the trigonal-bipyramid core', () => {
    scoped((keep) => {
      for (let i = 0; i < specs.length; i++) {
        const m = keep(bufferGeoToManifold(specs[i].bodyGeo));
        expect(m.isEmpty(), `piece ${i} (${INSANITY_PIECES[i].kind}) non-manifold`).toBe(false);
        expect(m.numVert(), `piece ${i} invalid manifold`).toBeGreaterThanOrEqual(4);
        const volMm3 = m.volume() / MM ** 3;
        expect(volMm3, `piece ${i} positive volume`).toBeGreaterThan(100);
        const shrunkVolMm3 = specs[i].shrunkPoly.volume / MM ** 3;
        expect(volMm3 / shrunkVolMm3, `piece ${i} excess bevel loss`).toBeGreaterThan(0.8);
        expect(volMm3 / shrunkVolMm3, `piece ${i} exceeded shrunk bounds`).toBeLessThan(1.001);
      }

      const coreM = keep(bufferGeoToManifold(coreGeo));
      expect(coreM.isEmpty()).toBe(false);
      expect(INSANITY_CORE.poly.vertices.length).toBe(5);
      expect(coreM.volume() / MM ** 3).toBeGreaterThan(100);
    });
  });

  it('keeps all 42 stickers strictly planar within [-1, 1]^3 exterior cube faces', () => {
    let totalStickers = 0;
    for (let i = 0; i < specs.length; i++) {
      totalStickers += specs[i].stickerGeos.length;
      for (let si = 0; si < specs[i].stickerGeos.length; si++) {
        const geo = specs[i].stickerGeos[si];
        const pos = geo.getAttribute('position');
        expect(pos.count).toBeGreaterThanOrEqual(3);
        const n = FACE_NORM[INSANITY_PIECES[i].stickers[si].face];
        let maxNdotP = -Infinity;
        for (let k = 0; k < pos.count; k++) {
          const p: [number, number, number] = [pos.getX(k), pos.getY(k), pos.getZ(k)];
          const d = p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
          if (d > maxNdotP) maxNdotP = d;
          expect(Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]))).toBeLessThan(1.01);
        }
        expect(maxNdotP).toBeGreaterThan(1);
      }
    }
    expect(totalStickers).toBe(PUZZLE_INFO.totalStickers);
  });

  it('achieves zero (< 0.01 mm^3) solid overlap in solved, mid-turn sweep, algorithms, and scrambles', () => {
    scoped((keep) => {
      const protos = specs.map((s) => keep(bufferGeoToManifold(s.bodyGeo)));
      const coreSolid = keep(bufferGeoToManifold(coreGeo));

      const place = (st: InsanityState, extraRot?: { moving: Set<number>; rot: Mat3 }): Manifold[] => {
        const out = INSANITY_PIECES.map((p) => {
          const base = st.matrix(p.id);
          const m = extraRot && extraRot.moving.has(p.id) ? mat3Mul(extraRot.rot, base) : base;
          return keep(protos[p.id].transform(mat3ToColMajorMat4(m)));
        });
        out.push(coreSolid);
        return out;
      };

      const solved = InsanityState.solved();
      checkZeroOverlap(place(solved), 'solved');

      // Continuous mid-turn sweeps along Stop 1 (-82.82°) and Stop 2 (-138.59°) on U
      const movingU = new Set(solved.partition('U').moving);
      for (const frac of [0.25, 0.5, 0.75, 1.0]) {
        const rot1 = rotation(AX_NORM.U, -STOPS_RAD[0] * frac);
        checkZeroOverlap(place(solved, { moving: movingU, rot: rot1 }), `U_stop1_${frac}`);
        const rot2 = rotation(AX_NORM.U, -STOPS_RAD[1] * frac);
        checkZeroOverlap(place(solved, { moving: movingU, rot: rot2 }), `U_stop2_${frac}`);
      }

      // Quuador parity algorithm & LinerPZ 2-corner twist states
      checkZeroOverlap(place(runAlgorithm(QUUADOR_EDGE_SWAP).state), 'quuador_parity');
      checkZeroOverlap(place(runAlgorithm(LINERPZ_CORNER_TWIST).state), 'linerpz_corner_twist');

      // Deep seeded scramble
      checkZeroOverlap(place(generateScramble(18, 99).state), 'scramble_18');
    });
  }, 30000);
});
