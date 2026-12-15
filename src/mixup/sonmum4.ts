import { type Plane, halfSpace } from '../puzzle/planes';
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3 } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { type FaceId, SON_A, SON_B, SON_K } from './config';
import { FACES } from './geometry';
import { buildSolidPoly, type PieceDef, type PieceKind } from './pieces';

/**
 * MF8 Son-Mum 4x4 V1 pieces (normalised [-1, 1]^3 cube units).
 *
 *   8 corners      [b, 1]^3
 *   24 wings       [b, 1]^2 x [0, b] or [-b, 0]  (one sticker on each of two faces; 2 per cube edge)
 *   6 x 16 son cells: the face-centre region [-b, b]^2 split by seams at -a, 0, +a into a 4x4 grid
 *
 * with b = SON_B = 0.5224 and a = SON_A = b / 2 = 0.2612 (the same constants as the 3x3 V1, see config.ts):
 * the layer planes sit at 0 and +-b, the four son columns on a face are all a wide.
 *
 * A son cell is the intersection of half-spaces in the face frame (u, v along the face, z outward):
 *   - on each in-plane axis s a column index c in 0..3 picks the walls
 *       seam -a: slanted  s + z = k   (k = sqrt(2) b = SON_K)
 *       seam  0: vertical s = 0       (the plane between the two middle layers)
 *       seam +a: slanted  z - s = k
 *     and the outer columns are closed by s = -+b (the outer layer planes);
 *   - z >= b keeps the cell inside the outer layer of its own face (so it turns with that layer).
 * On the face (z = 1) the slanted walls fall on s = -+a because 1 - k = a.  After a 45 degree turn of a
 * middle layer a slanted wall lies exactly on a layer plane (1 - a = sqrt(2) b), which lets the cells of a
 * face centre separate and trade places with the neighbouring faces.
 */

function plane(n: readonly [number, number, number], d: number): Plane {
  return halfSpace([n[0], n[1], n[2]] as Vec3, d);
}

export function faceFor(axis: 0 | 1 | 2, sign: 1 | -1): FaceId {
  if (axis === 0) return sign === 1 ? 'R' : 'L';
  if (axis === 1) return sign === 1 ? 'U' : 'D';
  return sign === 1 ? 'F' : 'B';
}

export function makePiece(
  id: number,
  kind: PieceKind,
  label: string,
  planes: readonly Plane[],
  gapUnit: number,
  faces: readonly FaceId[],
): PieceDef {
  const poly = polyhedronFromPlanes(planes, 1e-11);
  if (!poly) throw new Error(`Failed to construct polyhedron for Son-Mum 4x4 piece ${label}`);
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
export function upper(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = sign;
  return plane(n, val);
}

/** Half-space `sign * x_axis >= val`. */
export function lower(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = -sign;
  return plane(n, -val);
}

/** Column index of a son cell along one in-plane axis: 0 = [-b,-a], 1 = [-a,0], 2 = [0,a], 3 = [a,b]. */
export type Son4Column = 0 | 1 | 2 | 3;

/** The planes (z <= 1, z >= b and the walls of both in-plane columns) that bound a son cell. */
export function son4CellPlanes(
  oa: 0 | 1 | 2,
  os: 1 | -1,
  iu: Son4Column,
  iv: Son4Column,
  b = SON_B,
  k = SON_K,
): Plane[] {
  const m1 = ((oa + 1) % 3) as 0 | 1 | 2;
  const m2 = ((oa + 2) % 3) as 0 | 1 | 2;
  const planes: Plane[] = [upper(oa, os, 1), lower(oa, os, b)];
  // alpha * s + gamma * z <= d, with z = os * x_oa
  const lin = (sAxis: 0 | 1 | 2, alpha: number, gamma: number, d: number): Plane => {
    const n: [number, number, number] = [0, 0, 0];
    n[sAxis] = alpha;
    n[oa] = gamma * os;
    return plane(n, d);
  };
  for (const [sAxis, col] of [
    [m1, iu],
    [m2, iv],
  ] as const) {
    // seam -a: s + z <= k for column 0, s + z >= k for the rest
    planes.push(col === 0 ? lin(sAxis, 1, 1, k) : lin(sAxis, -1, -1, -k));
    // seam +a: z - s <= k for column 3, z - s >= k for the rest
    planes.push(col === 3 ? lin(sAxis, -1, 1, k) : lin(sAxis, 1, -1, -k));
    // outer closure s = -+b and the vertical seam s = 0
    if (col === 0) planes.push(lin(sAxis, -1, 0, b));
    if (col === 3) planes.push(lin(sAxis, 1, 0, b));
    if (col === 1) planes.push(lin(sAxis, 1, 0, 0));
    if (col === 2) planes.push(lin(sAxis, -1, 0, 0));
  }
  return planes;
}

export function buildSonMum4Pieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const b = spec.tCut;
  if (Math.abs(b - SON_B) > 1e-9) throw new Error('Son-Mum 4x4 spec must use tCut = SON_B');
  if (spec.layers.some((n) => n !== 4)) throw new Error('Son-Mum 4x4 spec must have 4 layers on every axis');
  if (Math.abs(b - 2 * SON_A) > 1e-12) throw new Error('Son-Mum 4x4: layer plane must be twice the son seam');
  const k = SON_K;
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

  // 6 x 16 son cells
  for (const oa of [0, 1, 2] as const) {
    for (const os of [-1, 1] as const) {
      const face = faceFor(oa, os);
      for (const iu of [0, 1, 2, 3] as const) {
        for (const iv of [0, 1, 2, 3] as const) {
          const planes = son4CellPlanes(oa, os, iu, iv, b, k);
          pieces.push(makePiece(id++, 'son', `Son-${face}-${iu}${iv}`, planes, gapUnit, [face]));
        }
      }
    }
  }
  return pieces;
}
