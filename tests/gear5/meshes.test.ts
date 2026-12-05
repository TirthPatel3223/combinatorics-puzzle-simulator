import { describe, expect, it } from 'vitest';
import type { Manifold, Mat4 } from 'manifold-3d';
import { SPEC } from '../../src/gear5/config';
import {
  FACE_NORMAL,
  PIECE_SLOTS,
  layerAlongFace,
  wingAxle,
  wingCarrierOri,
} from '../../src/gear5/geometry';
import { type Move, parseAlgorithm } from '../../src/gear5/notation';
import { wingPivotPos } from '../../src/gear5/render/animator';
import {
  buildCoreSolid,
  buildGear5Geometry,
  buildProtoSolids,
} from '../../src/gear5/render/pieces';
import { Gear5State } from '../../src/gear5/state';
import { type Mat3, type Vec3, axisAngleMat3, mat3Mul, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

function mat3PosToMat4(m: Mat3, t: Vec3 = [0, 0, 0]): Mat4 {
  return [
    m[0], m[3], m[6], 0,
    m[1], m[4], m[7], 0,
    m[2], m[5], m[8], 0,
    t[0], t[1], t[2], 1,
  ];
}

function boxesOverlap(
  a: { min: readonly number[]; max: readonly number[] },
  b: { min: readonly number[]; max: readonly number[] },
): boolean {
  const eps = 1e-4;
  return (
    a.min[0]! < b.max[0]! - eps && a.max[0]! > b.min[0]! + eps &&
    a.min[1]! < b.max[1]! - eps && a.max[1]! > b.min[1]! + eps &&
    a.min[2]! < b.max[2]! - eps && a.max[2]! > b.min[2]! + eps
  );
}

describe('Geared 5x5x5 3D geometry & exact zero-overlap verification', () => {
  it('builds all prototypes (including wingCarrier and spinning 51 pinion) as watertight single components', async () => {
    const wasm = await loadManifoldKernel();
    const geo = buildGear5Geometry(wasm);
    for (const kind of ['corner', 'midge', 'wing', 'center', 'tcenter', 'xcenter'] as const) {
      expect(geo.protos[kind].body.indices.length).toBeGreaterThan(0);
      for (const [, st] of geo.protos[kind].stickers) {
        expect(st.indices.length).toBeGreaterThan(0);
        expect(st.polygons).toBe(1);
      }
    }
    expect(geo.wingCarrier.body.indices.length).toBeGreaterThan(0);
    for (const [, st] of geo.wingCarrier.stickers) expect(st.polygons).toBe(1);
    expect(geo.tcenterPinion.body.indices.length).toBeGreaterThan(0);
    expect(geo.tcenterPinion.stickers.get('0,0,1')?.polygons).toBe(1);
    expect(geo.core.indices.length).toBeGreaterThan(0);

    scoped((keep) => {
      const sharp = buildProtoSolids(wasm, keep, null);
      const rounded = buildProtoSolids(wasm, keep);
      for (const key of ['corner', 'midge', 'wing', 'wingCarrier', 'center', 'tcenter', 'tcenterPinion', 'xcenter'] as const) {
        const parts = rounded[key].decompose().map(keep);
        if (parts.length !== 1) {
          const info = parts.map((p) => {
            const b = p.boundingBox();
            return `vol=${p.volume().toFixed(5)} bb=[${b.min.map((x) => x.toFixed(3)).join(',')}]..[${b.max.map((x) => x.toFixed(3)).join(',')}]`;
          });
          throw new Error(`${key} has ${parts.length} parts: ${info.join(' | ')}`);
        }
        const retention = rounded[key].volume() / sharp[key].volume();
        expect(retention, `${key} fillet volume retention`).toBeGreaterThan(0.92);
        expect(retention, `${key} fillet volume retention`).toBeLessThanOrEqual(1.0);
      }
    });
  }, 45_000);

  it('has zero pairwise solid overlap across all 98 pieces + carriers + pinions + core (solved, continuous U2/R2, scrambled)', async () => {
    const wasm = await loadManifoldKernel();
    scoped((keep) => {
      const protos = buildProtoSolids(wasm, keep);
      const coreSolid = buildCoreSolid(wasm, keep);

      const placeAll = (state: Gear5State, move: Move | null, frac: number) => {
        const out: { name: string; solid: Manifold; bbox: { min: number[]; max: number[] } }[] = [
          { name: 'core', solid: coreSolid, bbox: coreSolid.boundingBox() },
        ];
        const rOuter = move ? axisAngleMat3(FACE_NORMAL[move.face], -move.steps * Math.PI * frac) : null;
        const rInner = move ? axisAngleMat3(FACE_NORMAL[move.face], -move.steps * (Math.PI / 2) * frac) : null;

        for (const p of state.pieces) {
          const slotInfo = PIECE_SLOTS[p.slot]!;
          const isWing = slotInfo.kind === 'wing';
          const isTC = slotInfo.kind === 'tcenter';
          let ori = p.ori;
          let pos: Vec3 = isWing ? wingPivotPos(slotInfo.grid) : [0, 0, 0];

          const home = PIECE_SLOTS[p.pieceId]!;
          let cOri = isWing ? wingCarrierOri(slotInfo.grid, home.grid, home.homeOri, p.ori) : p.ori;
          let pinSpin: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
          let baseTurn: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

          if (move && rOuter && rInner) {
            const layer = layerAlongFace(slotInfo.grid, move.face);
            if (layer === 2) {
              ori = mat3Mul(rOuter, ori);
              baseTurn = rOuter;
              if (isWing) {
                pos = mat3Vec(rOuter, pos);
                cOri = mat3Mul(rOuter, cOri);
              }
            } else if (layer === 1) {
              baseTurn = rInner;
              if (isWing) {
                const spin = axisAngleMat3(wingAxle(slotInfo.grid, move.face), move.steps * 5 * Math.PI * frac);
                ori = mat3Mul(rInner, mat3Mul(spin, ori));
                cOri = mat3Mul(rInner, cOri);
              } else {
                ori = mat3Mul(rInner, ori);
                if (isTC) {
                  pinSpin = axisAngleMat3([0, 0, 1], move.steps * 5 * Math.PI * frac);
                }
              }
            }
          }

          const solid = keep(protos[slotInfo.kind].transform(mat3PosToMat4(ori, pos)));
          out.push({
            name: `${slotInfo.kind}#${p.pieceId}`,
            solid,
            bbox: solid.boundingBox(),
          });

          if (isWing) {
            const cSolid = keep(protos.wingCarrier.transform(mat3PosToMat4(cOri, [0, 0, 0])));
            out.push({
              name: `wingCarrier#${p.pieceId}`,
              solid: cSolid,
              bbox: cSolid.boundingBox(),
            });
          }

          if (isTC) {
            // Pinion lives at (0, axisCenter, pinionCenterZ) inside carrier prototype frame, rotated by baseTurn * p.ori
            const carrierRot = mat3Mul(baseTurn, p.ori);
            const pinPos = mat3Vec(carrierRot, [0, SPEC.axisCenter, SPEC.pinionCenterZ]);
            const pinOri = mat3Mul(carrierRot, pinSpin);
            const pSolid = keep(protos.tcenterPinion.transform(mat3PosToMat4(pinOri, pinPos)));
            out.push({
              name: `pinion51#${p.pieceId}`,
              solid: pSolid,
              bbox: pSolid.boundingBox(),
            });
          }
        }
        return out;
      };

      const assertNoOverlap = (label: string, state: Gear5State, move: Move | null, frac: number) => {
        const items = placeAll(state, move, frac);
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            if (!boxesOverlap(items[i]!.bbox, items[j]!.bbox)) continue;
            const ix = keep(items[i]!.solid.intersect(items[j]!.solid));
            const ov = ix.volume();
            if (ov > 1e-5) {
              const bb = ix.boundingBox();
              throw new Error(
                `${label}: overlap ${ov.toFixed(6)} between ${items[i]!.name} and ${items[j]!.name} at bbox [${bb.min.map((v)=>v.toFixed(3)).join(',')}]..[${bb.max.map((v)=>v.toFixed(3)).join(',')}]`,
              );
            }
          }
        }
      };

      const solved = Gear5State.solved();
      assertNoOverlap('solved', solved, null, 0);

      for (const frac of [0.1, 0.25, 0.4, 0.62]) {
        assertNoOverlap(`mid-U2@${frac}`, solved, { face: 'U', steps: 1 }, frac);
      }

      const parsed = parseAlgorithm("U2 R2' F2 L2' D2 B2");
      if (!parsed.ok) throw new Error(parsed.error);
      const scrambled = solved.applySequence(parsed.moves);
      assertNoOverlap('scrambled', scrambled, null, 0);
      assertNoOverlap('mid-R2@0.35', scrambled, { face: 'R', steps: 1 }, 0.35);
    });
  }, 60_000);
});
