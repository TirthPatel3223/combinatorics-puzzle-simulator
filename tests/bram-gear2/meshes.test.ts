import { describe, expect, it } from 'vitest';
import type { Manifold, Mat4 } from 'manifold-3d';
import { BRAM_SPECS, type BramVariant } from '../../src/bram-gear2/config';
import {
  FACE_NORMAL,
  cornerOnFace,
  gearOnSideFace,
  gearSlotAzimuth,
} from '../../src/bram-gear2/geometry';
import { type Move, isSideFace, parseAlgorithm } from '../../src/bram-gear2/notation';
import {
  buildBramGear2Geometry,
  buildCoreSolid,
  buildCornerSolid,
  buildGearSolid,
  buildSliderSolid,
  defaultFillet,
} from '../../src/bram-gear2/render/pieces';
import { BramGear2State } from '../../src/bram-gear2/state';
import { type Mat3, type Vec3, axisAngleMat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { Overlaps } from '../../tools/test/overlap';

function mat3ToMat4(m: Mat3): Mat4 {
  return [
    m[0], m[3], m[6], 0,
    m[1], m[4], m[7], 0,
    m[2], m[5], m[8], 0,
    0, 0, 0, 1,
  ];
}

function gearSlotMat3(azimuth: number, flipped: boolean): Mat3 {
  const s = Math.sin(azimuth);
  const c = Math.cos(azimuth);
  const f = flipped ? -1 : 1;
  return [c * f, 0, s, 0, f, 0, -s * f, 0, c];
}

function rotZMat3(rad: number): Mat3 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

describe('Bram & Oskar Gear 2x2 / Plus 3D geometry & zero-overlap verification', () => {
  for (const variant of ['original', 'plus'] as const satisfies readonly BramVariant[]) {
    it(`builds rounded watertight meshes, single-polygon stickers & verifies zero solid overlap (${variant})`, async () => {
      const wasm = await loadManifoldKernel();
      const spec = BRAM_SPECS[variant];
      const fillet = defaultFillet(spec);
      const geo = buildBramGear2Geometry(wasm, variant, fillet);

      // Single-component watertight rounded solids with healthy volume retention (> 95%)
      expect(geo.cornerComponents).toBe(1);
      expect(geo.gearComponents).toBe(1);
      expect(geo.cornerVolume / geo.cornerSharpVolume).toBeGreaterThan(0.95);
      expect(geo.gearVolume / geo.gearSharpVolume).toBeGreaterThan(0.95);

      // Every flush sticker must be a single unbroken polygon (no pinched-off gear teeth!)
      for (const s of geo.cornerStickers) {
        expect(s.indices.length).toBeGreaterThan(0);
        expect(s.polygons).toBe(1);
      }
      expect(geo.gearSticker.indices.length).toBeGreaterThan(0);
      expect(geo.gearSticker.polygons).toBe(1);

      if (variant === 'plus') {
        expect(geo.sliderBody).not.toBeNull();
        expect(geo.sliderComponents).toBe(1);
        expect(geo.sliderSticker?.indices.length).toBeGreaterThan(0);
        expect(geo.sliderSticker?.polygons).toBe(1);
      } else {
        expect(geo.sliderBody).toBeNull();
      }

      scoped((keep) => {
        const cornerProto = buildCornerSolid(wasm, keep, spec, fillet).body;
        const gearProto = buildGearSolid(wasm, keep, spec, fillet);
        const sliderProto = buildSliderSolid(wasm, keep, spec, fillet);
        const coreSolid = buildCoreSolid(wasm, keep, spec);

        const placeScene = (state: BramGear2State, move: Move | null, frac: number) => {
          const items: { name: string; shape: Manifold; at: Mat4 }[] = [{ name: 'core', shape: coreSolid, at: mat3ToMat4([1, 0, 0, 0, 1, 0, 0, 0, 1]) }];

          for (const c of state.corners) {
            let m = c.ori;
            if (move && cornerOnFace(c.slot, move.face)) {
              const n = FACE_NORMAL[move.face];
              const rot = axisAngleMat3(n as Vec3, -move.amount * (Math.PI / 2) * frac);
              m = mat3Mul(rot, m);
            }
            items.push({ name: `C${c.pieceId}`, shape: cornerProto, at: mat3ToMat4(m) });
          }

          for (const g of state.gears) {
            const az = gearSlotAzimuth(variant, g.slot, state.beltPhase);
            let carrier = gearSlotMat3(az, g.flipped);
            const effSpin = g.flipped
              ? ((g.spin - spec.spinFlipHalfTurn) % spec.spinMod + spec.spinMod) % spec.spinMod
              : g.spin;
            let wheelAngle = (effSpin * (2 * Math.PI)) / spec.spinMod;

            if (move) {
              if (isSideFace(move.face)) {
                if (gearOnSideFace(g.slot, move.face)) {
                  const n = FACE_NORMAL[move.face];
                  carrier = mat3Mul(axisAngleMat3(n as Vec3, -move.amount * (Math.PI / 2) * frac), carrier);
                }
              } else {
                const isU = move.face === 'U';
                const orbitAngle = (isU ? -1 : 1) * move.amount * (Math.PI / 4) * frac;
                carrier = mat3Mul(axisAngleMat3([0, 1, 0], orbitAngle), carrier);
                wheelAngle += move.amount * spec.spinStepPerQuarter * ((2 * Math.PI) / spec.spinMod) * frac;
              }
            }

            const gearMat = mat3Mul(carrier, rotZMat3(wheelAngle));
            items.push({ name: `G${g.pieceId}`, shape: gearProto, at: mat3ToMat4(gearMat) });
            if (sliderProto) {
              items.push({ name: `S${g.pieceId}`, shape: sliderProto, at: mat3ToMat4(carrier) });
            }
          }
          return items;
        };

        const overlaps = new Overlaps();
        const assertNoOverlap = (label: string, state: BramGear2State, move: Move | null, frac: number) => {
          const items = placeScene(state, move, frac);
          for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {
              const ov = overlaps.volume(items[i]!, items[j]!);
              if (ov > 1e-5) {
                throw new Error(
                  `[${variant}] ${label}: overlap ${ov.toFixed(6)} between ${items[i]!.name} and ${items[j]!.name}`,
                );
              }
            }
          }
        };

        const solved = BramGear2State.solved(variant);
        // 1. Solved
        assertNoOverlap('solved', solved, null, 0);

        // 2. Continuous mid-turn U (verifies 20:7 and 20:6 conjugate meshing at every angle!)
        for (const f of [0.15, 0.35, 0.5, 0.72, 0.88]) {
          assertNoOverlap(`mid-U@${f}`, solved, { face: 'U', amount: 1 }, f);
        }

        // 3. After U (Odd belt phase on Plus!) and continuous mid-turn R2
        const afterU = solved.apply({ face: 'U', amount: 1 });
        assertNoOverlap('after-U', afterU, null, 0);
        assertNoOverlap('mid-R2@0.5', afterU, { face: 'R', amount: 2 }, 0.5);

        // 4. After U R2, continuous mid-turn U, and full scramble
        const afterUR2 = afterU.apply({ face: 'R', amount: 2 });
        assertNoOverlap('after-U-R2', afterUR2, null, 0);
        assertNoOverlap('mid-U-after-R2@0.4', afterUR2, { face: 'U', amount: 1 }, 0.4);

        const parsed = parseAlgorithm("U R2 D' F2 U2 L2 D B2 U'");
        if (!parsed.ok) throw new Error(parsed.error);
        assertNoOverlap('scrambled', solved.applySequence(parsed.moves), null, 0);
      });
    }, 120_000);
  }
});
