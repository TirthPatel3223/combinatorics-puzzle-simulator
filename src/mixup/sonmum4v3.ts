import { type Plane, halfSpace } from '../puzzle/planes';
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3 } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { type FaceId, SON_A, SON_B, SON_K } from './config';
import { FACES } from './geometry';
import { buildSolidPoly, type PieceDef, type PieceKind } from './pieces';
import { sonCellPlanes } from './sonmumV1';

/**
 * MF8 Son-Mum 4x4 V3 pieces ("Hybrid Son 3 - Mum 4": a 3x3 son inside a 4x4 mum), normalised [-1, 1]^3 units.
 *
 *   8 corners      [b, 1]^3                                          (as on every Son-Mum)
 *   24 wings       [b, 1]^2 x [0, b] or [-b, 0]  (2 per cube edge)   (the 4x4 V1 mum)
 *   6 x 9 son cells: the face-centre region [-b, b]^2 split by seams at -+a into a 3x3   (the 3x3 V1 son)
 *
 * So each face shows 4 corners + 8 wings + 9 son stickers = 21, 126 stickers and 86 pieces in all.  The son is the
 * 3x3 V1 one: a 2a x 2a centre cell, four 2a x a edge cells and four a x a corner cells, so unlike the 4x4 V1 there
 * is no seam at 0 and the centre cell spans the 0 plane.  b = 2a = SON_B as on the other Son-Mum models (config.ts).
 * Corners and wings are those of the 4x4 V1 (`sonmum4.ts`), the son cells those of the 3x3 V1 (`sonmumV1.ts`).
 */

function plane(n: readonly [number, number, number], d: number): Plane {
  return halfSpace([n[0], n[1], n[2]] as Vec3, d);
}

function faceFor(axis: 0 | 1 | 2, sign: 1 | -1): FaceId {
  if (axis === 0) return sign === 1 ? 'R' : 'L';
  if (axis === 1) return sign === 1 ? 'U' : 'D';
  return sign === 1 ? 'F' : 'B';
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
  if (!poly) throw new Error(`Failed to construct polyhedron for Son-Mum 4x4 V3 piece ${label}`);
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

/** Half-space `sign * x_axis <= val`. */
function upper(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = sign;
  return plane(n, val);
}

/** Half-space `sign * x_axis >= val`. */
function lower(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = -sign;
  return plane(n, -val);
}

export function buildSonMum4V3Pieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const b = spec.tCut;
  if (Math.abs(b - SON_B) > 1e-9) throw new Error('Son-Mum 4x4 V3 spec must use tCut = SON_B');
  if (Math.abs(b - 2 * SON_A) > 1e-12) throw new Error('Son-Mum 4x4 V3: layer plane must be twice the son seam');
  const pieces: PieceDef[] = [];
  let id = 0;

  // 8 corners
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const signs = [sx, sy, sz] as const;
        const planes: Plane[] = [];
        const faces: FaceId[] = [];
        for (const a of [0, 1, 2] as const) {
          planes.push(upper(a, signs[a], 1), lower(a, signs[a], b));
          faces.push(faceFor(a, signs[a]));
        }
        const label = `Corner-${faceFor(1, sy)}${faceFor(2, sz)}${faceFor(0, sx)}`;
        pieces.push(makePiece(id++, 'corner', label, planes, gapUnit, faces));
      }
    }
  }

  // 24 wings: [b, 1]^2 across the two outer axes, half of the middle slab ([-b, 0] or [0, b]) along the third
  for (const mc of [0, 1, 2] as const) {
    const oa = ((mc + 1) % 3) as 0 | 1 | 2;
    const ob = ((mc + 2) % 3) as 0 | 1 | 2;
    for (const sa of [-1, 1] as const) {
      for (const sb of [-1, 1] as const) {
        for (const half of [-1, 1] as const) {
          const planes: Plane[] = [
            upper(oa, sa, 1),
            lower(oa, sa, b),
            upper(ob, sb, 1),
            lower(ob, sb, b),
            half === 1 ? upper(mc, 1, b) : upper(mc, 1, 0),
            half === 1 ? lower(mc, 1, 0) : lower(mc, 1, -b),
          ];
          const fa = faceFor(oa, sa);
          const fb = faceFor(ob, sb);
          pieces.push(makePiece(id++, 'edge', `Wing-${fa}${fb}-${half === 1 ? 'p' : 'm'}`, planes, gapUnit, [fa, fb]));
        }
      }
    }
  }

  // 6 x 9 son cells (the 3x3 V1 cells)
  for (const oa of [0, 1, 2] as const) {
    for (const os of [-1, 1] as const) {
      const face = faceFor(oa, os);
      for (const iu of [-1, 0, 1] as const) {
        for (const iv of [-1, 0, 1] as const) {
          const planes = sonCellPlanes(oa, os, iu, iv, b, SON_K);
          pieces.push(makePiece(id++, 'son', `Son-${face}-${iu + 1}${iv + 1}`, planes, gapUnit, [face]));
        }
      }
    }
  }
  return pieces;
}
