import { type Plane, halfSpace } from '../puzzle/planes';
import { type Vec3 } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { type FaceId, SON_A, SON_B, SON_K, SQRT2 } from './config';
import { type PieceDef } from './pieces';
import { faceFor, lower, makePiece, son4CellPlanes, upper } from './sonmum4';

/**
 * MF8 Son-Mum 4x4 V2 pieces (normalised [-1, 1]^3 cube units).
 *
 * The cuts are those of the 4x4 V1 (`sonmum4.ts`): layer planes at 0 and +-b, son seams at 0 and +-a with b = 2a. The V2 adds one
 * cut to every wing cell [b, 1]^2 x [0, b] (local depths a, c across the two faces, m along the edge from the 0 plane to the
 * corner end):
 *
 *   wedge = cell and  a + c - sqrt2 m <= 2b   (apex on the inner edge of the cell at m = 0; a right triangle sticker on each of
 *                                              its two faces, right angle at the son-block corner (b, b))
 *   wing  = cell and  a + c - sqrt2 m >= 2b   (a pentagon sticker on each face)
 *
 * This is the same wedge plane the 3x3 V2 has (`sonmumPieces.ts`), and the same apex position. Fitted to four photos
 * (tools/sonmum4v2/fit_joint.py): with b, a fixed to the V1 values the triangle legs come out as 0.198 and 0.279 (free
 * fit) against 0.185 and 0.261 for the plane above (apex at m = 0); Dice 0.939 against 0.941, so the exact plane is used.
 * The long leg equals the son seam a exactly: (1 + sqrt2) b - 1 = a.
 *
 *   8 corners [b, 1]^3, 24 wings, 24 wedges, 6 x 16 son cells (as the V1)  = 152 pieces, 36 stickers per face, 216 in all.
 */
export const SON4V2_WEDGE_K = 2 * SON_B;

function plane(n: readonly [number, number, number], d: number): Plane {
  return halfSpace([n[0], n[1], n[2]] as Vec3, d);
}

export function buildSonMum4V2Pieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const b = spec.tCut;
  if (Math.abs(b - SON_B) > 1e-9) throw new Error('Son-Mum 4x4 V2 spec must use tCut = SON_B');
  if (spec.layers.some((n) => n !== 4)) throw new Error('Son-Mum 4x4 V2 spec must have 4 layers on every axis');
  const pieces: PieceDef[] = [];
  let id = 0;

  // 8 corners [b, 1]^3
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

  // 24 wings and 24 wedges: the cell [b, 1]^2 across the two outer axes, a half of the middle slab along the third, cut by the wedge plane
  for (const mc of [0, 1, 2] as const) {
    const oa = ((mc + 1) % 3) as 0 | 1 | 2;
    const ob = ((mc + 2) % 3) as 0 | 1 | 2;
    for (const sa of [-1, 1] as const) {
      for (const sb of [-1, 1] as const) {
        for (const half of [-1, 1] as const) {
          const cell: Plane[] = [
            upper(oa, sa, 1),
            lower(oa, sa, b),
            upper(ob, sb, 1),
            lower(ob, sb, b),
            half === 1 ? upper(mc, 1, b) : upper(mc, 1, 0),
            half === 1 ? lower(mc, 1, 0) : lower(mc, 1, -b),
          ];
          // a + c - sqrt2 m <= 2b, with m = half * x_mc counted from the 0 plane towards the corner end
          const n: [number, number, number] = [0, 0, 0];
          n[oa] = sa;
          n[ob] = sb;
          n[mc] = -SQRT2 * half;
          const wedgePlane = plane(n, SON4V2_WEDGE_K);
          const wingPlane = plane([-n[0], -n[1], -n[2]], -SON4V2_WEDGE_K);
          const fa = faceFor(oa, sa);
          const fb = faceFor(ob, sb);
          const tag = `${fa}${fb}-${half === 1 ? 'p' : 'm'}`;
          // the wedge reaches the 0 plane only along its apex line, so that plane is not one of its faces
          const wedgePlanes = [...cell.slice(0, 4), half === 1 ? cell[4] : cell[5], wedgePlane];
          pieces.push(makePiece(id++, 'edge', `Wing-${tag}`, [...cell, wingPlane], gapUnit, [fa, fb]));
          pieces.push(makePiece(id++, 'wedge', `Wedge-${tag}`, wedgePlanes, gapUnit, [fa, fb]));
        }
      }
    }
  }

  // 6 x 16 son cells (identical to the 4x4 V1)
  for (const oa of [0, 1, 2] as const) {
    for (const os of [-1, 1] as const) {
      const face = faceFor(oa, os);
      for (const iu of [0, 1, 2, 3] as const) {
        for (const iv of [0, 1, 2, 3] as const) {
          const planes = son4CellPlanes(oa, os, iu, iv, b, SON_K);
          pieces.push(makePiece(id++, 'son', `Son-${face}-${iu}${iv}`, planes, gapUnit, [face]));
        }
      }
    }
  }
  if (Math.abs(b - 2 * SON_A) > 1e-12) throw new Error('Son-Mum 4x4 V2: layer plane must be twice the son seam');
  return pieces;
}
