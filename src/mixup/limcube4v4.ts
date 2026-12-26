import { type Plane, halfSpace } from '../puzzle/planes';
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3 } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { C1_LIM4, type FaceId, SQRT3, T_LIM4 } from './config';
import { FACES } from './geometry';
import { buildSolidPoly, type PieceDef, type PieceKind } from './pieces';

/**
 * LimCube 4x4 Mixup I, II & IV (30° 4-layer Mixups), normalized [-1, 1]^3 cube units.
 *
 * Radial cut bands (per face-arm):
 *   - B1 (InnerWing): [T, C1]
 *   - B2 (InnerEdge-inner): [C1, C2] (C2 = 1/sqrt(3) maps to 0 under -30°)
 *   - B3 (InnerEdge-outer): [C2, C3] (C3 = (1+2T)/sqrt(3) maps to +T under -30°)
 *   - B4 / OuterEdge: [C3, 1] (width 1 - C3 = T)
 *
 * LimCube 4x4 Mixup I (240 stickers, 200 pieces total, unbandaged):
 *   - 8 corners: [T, 1]^3
 *   - 24 centers: all 6 faces split 2x2 across both 0-planes
 *   - 24 two-colored edges: each half-edge fuses its two B4 flanks across the 45° diagonal
 *   - 144 cross-arm strips: all 24 arms split at 0 (B1, B2, B3 per side)
 *
 * LimCube 4x4 Mixup II (222 stickers, 206 pieces total):
 *   - 8 corners: [T, 1]^3
 *   - 6 centers: single unsplit 2x2 center block ([-T, T]^2) on every face (fully bandaged)
 *   - 192 cross-arm strips: all 24 arms split at 0 (2x4 = 8 1x1s per arm)
 *
 * LimCube 4x4 Mixup IV (178 stickers, 162 pieces total):
 *   - 8 corners: [T, 1]^3
 *   - 10 centers: U/D single 2x2 blocks; F/B/R/L split across y = 0 (2x1+2x1)
 *   - 144 cross-arm strips: U/D L/R arms and F/B/R/L equator arms split at 0; others unsplit 1x4
 */

function faceFor(axis: 0 | 1 | 2, sign: 1 | -1): FaceId {
  if (axis === 0) return sign === 1 ? 'R' : 'L';
  if (axis === 1) return sign === 1 ? 'U' : 'D';
  return sign === 1 ? 'F' : 'B';
}

function cardinalHalfSpace(axis: 0 | 1 | 2, dir: 1 | -1, coord: number): Plane {
  const n: Vec3 = axis === 0 ? [dir, 0, 0] : axis === 1 ? [0, dir, 0] : [0, 0, dir];
  return { n, d: dir * coord };
}

function signUpperHalfSpace(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  return cardinalHalfSpace(axis, sign, sign * val);
}

function signLowerHalfSpace(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  return cardinalHalfSpace(axis, (-sign) as 1 | -1, sign * val);
}

function linear3(c0: number, c1: number, c2: number, d: number): Plane {
  return halfSpace([c0, c1, c2], d);
}

function makePiece(
  id: number,
  kind: PieceKind,
  label: string,
  planes: readonly Plane[],
  gapUnit: number,
  faces: readonly FaceId[],
): PieceDef {
  const poly = polyhedronFromPlanes(planes, 1e-11);
  if (!poly) throw new Error(`Failed to construct polyhedron for LimCube 4x4 Mixup IV piece ${label}`);
  const solidPoly = buildSolidPoly(planes, gapUnit);
  return {
    id,
    kind,
    label,
    poly,
    solidPoly,
    stickers: faces.map((face) => ({ face, normal: FACES[face].normal, planeOffset: 1 })),
  };
}

interface BandInterval {
  readonly lo: number;
  readonly hi: number;
  readonly tag: string;
}

export function buildLimCube4V4Pieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const T = spec.tCut;
  if (Math.abs(T - T_LIM4) > 1e-9) {
    throw new Error(`${spec.name} spec must use tCut = T_LIM4`);
  }
  const isV1 = spec.id === 'limcube-4x4-mixup-i';
  const isV2 = spec.id === 'limcube-4x4-mixup-ii';
  const C1 = C1_LIM4;
  const pieces: PieceDef[] = [];
  let nextId = 0;

  const mkEdgePlane = (
    oa: 0 | 1 | 2,
    os: 1 | -1,
    ob: 0 | 1 | 2,
    sb: 1 | -1,
    mc: 0 | 1 | 2,
    ac: number,
    bc: number,
    wc: number,
    d: number,
  ): Plane => {
    const v: [number, number, number] = [0, 0, 0];
    v[oa] = ac * os;
    v[ob] = bc * sb;
    v[mc] = wc;
    return linear3(v[0], v[1], v[2], d);
  };

  // 1. 8 Corners: [T, 1]^3
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const signs = [sx, sy, sz] as const;
        const planes: Plane[] = [];
        const faces: FaceId[] = [];
        for (const a of [0, 1, 2] as const) {
          planes.push(signUpperHalfSpace(a, signs[a], 1), signLowerHalfSpace(a, signs[a], T));
          faces.push(faceFor(a, signs[a]));
        }
        pieces.push(
          makePiece(nextId++, 'corner', `Corner-${faceFor(1, sy)}${faceFor(2, sz)}${faceFor(0, sx)}`, planes, gapUnit, faces),
        );
      }
    }
  }

  // 2. Centers: 24 (all 2x2) on V1; 6 (unsplit) on V2; 10 (y=0 only) on V4
  const split0: readonly BandInterval[] = [
    { lo: -T, hi: 0, tag: 'm-' },
    { lo: 0, hi: T, tag: 'm+' },
  ];
  const unsplit: readonly BandInterval[] = [{ lo: -T, hi: T, tag: 'm' }];

  for (const oa of [0, 1, 2] as const) {
    const m1 = ((oa + 1) % 3) as 0 | 1 | 2;
    const m2 = ((oa + 2) % 3) as 0 | 1 | 2;
    const ivs1 = isV1 || (!isV2 && m1 === 1) ? split0 : unsplit;
    const ivs2 = isV1 || (!isV2 && m2 === 1) ? split0 : unsplit;
    for (const os of [-1, 1] as const) {
      const f = faceFor(oa, os);
      for (const iv1 of ivs1) {
        for (const iv2 of ivs2) {
          const planes: Plane[] = [
            signUpperHalfSpace(oa, os, 1),
            cardinalHalfSpace(m1, 1, iv1.hi),
            cardinalHalfSpace(m1, -1, iv1.lo),
            cardinalHalfSpace(m2, 1, iv2.hi),
            cardinalHalfSpace(m2, -1, iv2.lo),
          ];
          for (const mAx of [m1, m2] as const) {
            for (const mDir of [-1, 1] as const) {
              const c: [number, number, number] = [0, 0, 0];
              c[oa] = -os;
              c[mAx] = mDir * SQRT3;
              planes.push(linear3(c[0], c[1], c[2], -2 * T));
            }
          }
          const suffix =
            isV1
              ? `-${iv1.tag === 'm+' ? 'p' : 'n'}${iv2.tag === 'm+' ? 'p' : 'n'}`
              : iv1.tag === 'm' && iv2.tag === 'm'
                ? ''
                : `-${iv1.tag === 'm' ? iv2.tag : iv1.tag}`;
          pieces.push(makePiece(nextId++, 'center', `Center-${f}${suffix}`, planes, gapUnit, [f]));
        }
      }
    }
  }

  // 3. Outer edges (24 two-color on V1) & Cross-Arm Strips (B1, B2, B3, and split B4 on V2/V4)
  for (const mc of [0, 1, 2] as const) {
    const oa = ((mc + 1) % 3) as 0 | 1 | 2;
    const ob = ((mc + 2) % 3) as 0 | 1 | 2;
    for (const sa of [-1, 1] as const) {
      for (const sb of [-1, 1] as const) {
        const fa = faceFor(oa, sa);
        const fb = faceFor(ob, sb);
        if (isV1) {
          for (const miv of split0) {
            const edgePlanes: Plane[] = [
              mkEdgePlane(oa, sa, ob, sb, mc, 1, 0, 0, 1),
              mkEdgePlane(oa, sa, ob, sb, mc, 0, 1, 0, 1),
              mkEdgePlane(oa, sa, ob, sb, mc, 1, -SQRT3, 0, -2 * T),
              mkEdgePlane(oa, sa, ob, sb, mc, -SQRT3, 1, 0, -2 * T),
              cardinalHalfSpace(mc, 1, miv.hi),
              cardinalHalfSpace(mc, -1, miv.lo),
            ];
            pieces.push(
              makePiece(nextId++, 'edge', `Edge-${fa}${fb}-${miv.tag}`, edgePlanes, gapUnit, [fa, fb]),
            );
          }
        }
        const sides: readonly (readonly [0 | 1 | 2, 1 | -1, FaceId, 0 | 1 | 2, 1 | -1])[] = [
          [oa, sa, fa, ob, sb],
          [ob, sb, fb, oa, sa],
        ];
        for (const [fAx, fSign, faceId, bAx, bSign] of sides) {
          // V1 & V2 split every cross-arm at 0; V4 splits y=0 (mc=1) on side faces and U/D's L/R arms (fAx=1, bAx=0)
          const isSplit = isV1 || isV2 || mc === 1 || (fAx === 1 && bAx === 0);
          const mIvs = isSplit ? split0 : unsplit;
          const mkPlane = (ac: number, bc: number, wc: number, d: number): Plane =>
            mkEdgePlane(fAx, fSign, bAx, bSign, mc, ac, bc, wc, d);

          for (const miv of mIvs) {
            const mBounds: readonly Plane[] = [
              cardinalHalfSpace(mc, 1, miv.hi),
              cardinalHalfSpace(mc, -1, miv.lo),
            ];
            const tag = isSplit ? `-${miv.tag}` : '';

            // B1: Inner wing [T, C1]
            const b1Planes: Plane[] = [
              mkPlane(1, 0, 0, 1),
              mkPlane(0, -1, 0, -T),
              mkPlane(-1, SQRT3, 0, -2 * T),
              mkPlane(-1, 0, SQRT3, -2 * T),
              mkPlane(-1, 0, -SQRT3, -2 * T),
              ...mBounds,
            ];
            pieces.push(
              makePiece(nextId++, 'strip30-inner', `InnerWing-${faceId}-${fa}${fb}${tag}`, b1Planes, gapUnit, [faceId]),
            );

            // B2: Inner-edge (inner half) [C1, C2] — maps to [-T, 0] under -30°
            const b2Planes: Plane[] = [
              mkPlane(1, 0, 0, 1),
              mkPlane(0, -1, 0, -C1),
              mkPlane(1, -SQRT3, 0, 2 * T),
              mkPlane(-1, SQRT3, 0, 0),
              mkPlane(-SQRT3, 1, 0, -2 * T),
              mkPlane(-SQRT3 * 0.5, -0.5, SQRT3, -2 * T),
              mkPlane(-SQRT3 * 0.5, -0.5, -SQRT3, -2 * T),
              ...mBounds,
            ];
            pieces.push(
              makePiece(nextId++, 'strip30-med', `InnerEdgeA-${faceId}-${fa}${fb}${tag}`, b2Planes, gapUnit, [faceId]),
            );

            // B3: Inner-edge (outer half) [C2, C3] — maps to [0, +T] under -30°
            const b3Planes: Plane[] = [
              mkPlane(1, 0, 0, 1),
              mkPlane(0, -1, 0, -C1),
              mkPlane(1, -SQRT3, 0, 0),
              mkPlane(-1, SQRT3, 0, 2 * T),
              mkPlane(-SQRT3, 1, 0, -2 * T),
              mkPlane(-SQRT3 * 0.5, -0.5, SQRT3, -2 * T),
              mkPlane(-SQRT3 * 0.5, -0.5, -SQRT3, -2 * T),
              ...mBounds,
            ];
            pieces.push(
              makePiece(nextId++, 'strip30-med', `InnerEdgeB-${faceId}-${fa}${fb}${tag}`, b3Planes, gapUnit, [faceId]),
            );

            if (!isV1) {
              // B4: Outer edge [C3, 1] — width T = 1 - C3 (unfused 1-color pieces on V2/V4)
              const b4Planes: Plane[] = [
                mkPlane(1, 0, 0, 1),
                mkPlane(0, 1, 0, 1),
                mkPlane(-1, 1, 0, 0),
                mkPlane(1, -SQRT3, 0, -2 * T),
                ...mBounds,
              ];
              pieces.push(
                makePiece(nextId++, 'strip30-outer', `OuterEdge-${faceId}-${fa}${fb}${tag}`, b4Planes, gapUnit, [faceId]),
              );
            }
          }
        }
      }
    }
  }

  return pieces;
}
