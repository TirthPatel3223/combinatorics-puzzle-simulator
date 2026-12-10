import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Mat3 } from '../../src/puzzle/vec';
import { MM, type SunVariantId } from '../../src/sun/config';
import { FACES } from '../../src/sun/geometry';
import { faceTurnAngleMat3 } from '../../src/sun/orient';
import { SUN_PIECES_BY_VARIANT } from '../../src/sun/pieces';
import { buildAllPieceMeshSpecs } from '../../src/sun/render/pieces';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { BANDAGED_SUN_UD, SUN_PATTERN, generateSunScramble } from '../../src/sun/scramble';
import { SunState } from '../../src/sun/state';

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
      expect(vMm3, `${label}: overlap between pieces ${i} and ${j}`).toBeLessThan(0.01);
    }
  }
}

describe.each(['standard', 'bandaged'] as const)(
  'MF8 Sun Cube (%s) 3D meshes, manifold integrity & solid clearance',
  (variant: SunVariantId) => {
    const pieces = SUN_PIECES_BY_VARIANT[variant];
    const specs = buildAllPieceMeshSpecs(pieces);

    it(`builds closed manifold solids for all ${pieces.length} pieces`, () => {
      scoped((keep) => {
        for (let i = 0; i < specs.length; i++) {
          const m = keep(bufferGeoToManifold(specs[i].bodyGeo));
          expect(m.isEmpty(), `piece ${i} (${pieces[i].kind}) non-manifold`).toBe(false);
          expect(m.numVert(), `piece ${i} invalid manifold`).toBeGreaterThanOrEqual(4);
          const volMm3 = m.volume() / MM ** 3;
          expect(volMm3, `piece ${i} zero volume`).toBeGreaterThan(10);
          const shrunkVolMm3 = specs[i].shrunkPoly.volume / MM ** 3;
          expect(volMm3 / shrunkVolMm3, `piece ${i} excess bevel volume loss`).toBeGreaterThan(0.8);
          expect(volMm3 / shrunkVolMm3, `piece ${i} exceeded shrunk bounds`).toBeLessThan(1.001);
        }
      });
    });

    it('keeps stickers strictly planar within [-1, 1]^3 exterior faces', () => {
      const expectedStickers = variant === 'standard' ? 150 : 126;
      let totalStickers = 0;
      for (let i = 0; i < specs.length; i++) {
        totalStickers += specs[i].stickerGeos.length;
        for (let si = 0; si < specs[i].stickerGeos.length; si++) {
          const geo = specs[i].stickerGeos[si];
          const pos = geo.getAttribute('position');
          expect(pos.count).toBeGreaterThanOrEqual(3);
          const n = FACES[pieces[i].stickers[si].face].normal;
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
      expect(totalStickers).toBe(expectedStickers);
    });

    it('achieves zero (< 0.01 mm^3) solid overlap across solved, jumbled, continuous sweeps, and scrambles', () => {
      scoped((keep) => {
        const protos = specs.map((s) => keep(bufferGeoToManifold(s.bodyGeo)));
        const place = (st: SunState, extraRot?: { moving: Set<number>; rot: Mat3 }): Manifold[] =>
          pieces.map((p) => {
            const base = st.orientation(p.id);
            const m =
              extraRot && extraRot.moving.has(p.id)
                ? ([
                    extraRot.rot[0] * base[0] + extraRot.rot[1] * base[3] + extraRot.rot[2] * base[6],
                    extraRot.rot[0] * base[1] + extraRot.rot[1] * base[4] + extraRot.rot[2] * base[7],
                    extraRot.rot[0] * base[2] + extraRot.rot[1] * base[5] + extraRot.rot[2] * base[8],
                    extraRot.rot[3] * base[0] + extraRot.rot[4] * base[3] + extraRot.rot[5] * base[6],
                    extraRot.rot[3] * base[1] + extraRot.rot[4] * base[4] + extraRot.rot[5] * base[7],
                    extraRot.rot[3] * base[2] + extraRot.rot[4] * base[5] + extraRot.rot[5] * base[8],
                    extraRot.rot[6] * base[0] + extraRot.rot[7] * base[3] + extraRot.rot[8] * base[6],
                    extraRot.rot[6] * base[1] + extraRot.rot[7] * base[4] + extraRot.rot[8] * base[7],
                    extraRot.rot[6] * base[2] + extraRot.rot[7] * base[5] + extraRot.rot[8] * base[8],
                  ] as Mat3)
                : base;
            return keep(protos[p.id].transform(mat3ToColMajorMat4(m)));
          });

        const solved = SunState.solved(variant);
        checkZeroOverlap(place(solved), `${variant}:solved`);

        // Continuous sweep during F+ 45° and R 90° (or U 90° after F+)
        const movingF = new Set(solved.checkTurn('F', 1).moving);
        for (const deg of [15, 30, 45]) {
          checkZeroOverlap(
            place(solved, { moving: movingF, rot: faceTurnAngleMat3('F', (deg * Math.PI) / 180) }),
            `${variant}:F+${deg}deg`,
          );
        }

        const fPlus = solved.clone();
        fPlus.apply({ face: 'F', steps: 1 });
        checkZeroOverlap(place(fPlus), `${variant}:F+`);

        const movingU = new Set(fPlus.checkTurn('U', 2).moving);
        for (const deg of [15, 45, 75, 90]) {
          checkZeroOverlap(
            place(fPlus, { moving: movingU, rot: faceTurnAngleMat3('U', (deg * Math.PI) / 180) }),
            `${variant}:F+_then_U_${deg}deg`,
          );
        }

        const algState = SunState.solved(variant);
        for (const mv of variant === 'standard' ? SUN_PATTERN : BANDAGED_SUN_UD) algState.apply(mv);
        checkZeroOverlap(place(algState), `${variant}:community_alg`);

        const scrambled = generateSunScramble(variant, 7, {
          macroTurns: 4,
          sunRounds: 1,
          centerTriRounds: 1,
          kitePairs: 1,
          shapeShifts: 2,
          freeJumbles: 6,
        }).state;
        checkZeroOverlap(place(scrambled), `${variant}:jumble_scramble`);
      });
    }, 30000);
  },
);
