import { type Plane, halfSpace } from '../puzzle/planes';
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type MixupSpec } from './catalog';
import { type FaceId, SON_B, SON_K } from './config';
import { FACES } from './geometry';
import { buildSolidPoly, type PieceDef, type PieceKind } from './pieces';
import { type Vec3 } from '../puzzle/vec';

/**
 * MF8 Son-Mum 3x3 V1 pieces (normalised [-1, 1]^3 cube units).
 *
 *   8 corners      [b, 1]^3
 *   12 edges       [b, 1]^2 x [-b, b]            (the long "bar" stickers, 2 stickers each)
 *   6 x 9 son cells: the face-centre region [-b, b]^2 split by seams at +-a into a 3x3
 *
 * with b = SON_B = 0.5224, a = SON_A = 0.2612 (see config.ts).
 *
 * A son cell is the intersection of half-spaces in the face frame (u, v along the face, z outward):
 *   - on each in-plane axis s a class c in {-1, 0, +1} (low column, middle column, high column)
 *     picks the slanted walls  s + z = k  and  z - s = k  with k = sqrt(2) * b;
 *   - z >= b keeps the cell inside the outer layer of its own face (so it turns with that layer);
 *   - |s| <= b keeps it inside the middle slab of both in-plane axes.
 * At the face (z = 1) the walls fall on s = -+a because 1 - k = a.  After a 45 degree slab turn a wall
 * lies exactly on a layer plane (x = b or z = b), which is what lets the nine pieces of a face centre
 * separate and trade places between faces.
 */

const SQRT2 = Math.SQRT2;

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
  if (!poly) throw new Error(`Failed to construct polyhedron for Son-Mum piece ${label}`);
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
  return plane(n, sign * sign * val);
}

/** Half-space `sign * x_axis >= val`. */
function lower(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = -sign;
  return plane(n, -val);
}

export type SonClass = -1 | 0 | 1;

/** The seven planes (z <= 1, z >= b and the two walls on each in-plane axis) that bound a son cell. */
export function sonCellPlanes(
  oa: 0 | 1 | 2,
  os: 1 | -1,
  iu: SonClass,
  iv: SonClass,
  b = SON_B,
  k = SON_K,
): Plane[] {
  const m1 = ((oa + 1) % 3) as 0 | 1 | 2;
  const m2 = ((oa + 2) % 3) as 0 | 1 | 2;
  const planes: Plane[] = [upper(oa, os, 1), lower(oa, os, b)];
  // alpha*s + gamma*z <= d, with z = os * x_oa
  const lin = (sAxis: 0 | 1 | 2, alpha: number, gamma: number, d: number): Plane => {
    const n: [number, number, number] = [0, 0, 0];
    n[sAxis] = alpha;
    n[oa] = gamma * os;
    return plane(n, d);
  };
  for (const [sAxis, cls] of [
    [m1, iu],
    [m2, iv],
  ] as const) {
    if (cls === 0) {
      planes.push(lin(sAxis, -1, -1, -k)); // s + z >= k
      planes.push(lin(sAxis, 1, -1, -k)); // z - s >= k
    } else if (cls === -1) {
      planes.push(lin(sAxis, 1, 1, k)); // s + z <= k
      planes.push(lin(sAxis, 1, -1, -k)); // z - s >= k
      planes.push(lin(sAxis, -1, 0, b)); // s >= -b
    } else {
      planes.push(lin(sAxis, -1, 1, k)); // z - s <= k
      planes.push(lin(sAxis, -1, -1, -k)); // s + z >= k
      planes.push(lin(sAxis, 1, 0, b)); // s <= b
    }
  }
  return planes;
}

export function buildSonMumV1Pieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const b = spec.tCut;
  if (Math.abs(b - SON_B) > 1e-9) throw new Error('Son-Mum spec must use tCut = SON_B');
  const k = SQRT2 * b;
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

  // 12 edge bars: [b, 1]^2 across the two outer axes, full slab [-b, b] along the third
  for (const mc of [0, 1, 2] as const) {
    const oa = ((mc + 1) % 3) as 0 | 1 | 2;
    const ob = ((mc + 2) % 3) as 0 | 1 | 2;
    for (const sa of [-1, 1] as const) {
      for (const sb of [-1, 1] as const) {
        const planes: Plane[] = [
          upper(oa, sa, 1),
          lower(oa, sa, b),
          upper(ob, sb, 1),
          lower(ob, sb, b),
          upper(mc, 1, b),
          lower(mc, 1, -b),
        ];
        const fa = faceFor(oa, sa);
        const fb = faceFor(ob, sb);
        pieces.push(makePiece(id++, 'edge', `Edge-${fa}${fb}`, planes, gapUnit, [fa, fb]));
      }
    }
  }

  // 6 x 9 son cells
  for (const oa of [0, 1, 2] as const) {
    for (const os of [-1, 1] as const) {
      const face = faceFor(oa, os);
      for (const iu of [-1, 0, 1] as const) {
        for (const iv of [-1, 0, 1] as const) {
          const planes = sonCellPlanes(oa, os, iu, iv, b, k);
          pieces.push(makePiece(id++, 'son', `Son-${face}-${iu + 1}${iv + 1}`, planes, gapUnit, [face]));
        }
      }
    }
  }
  return pieces;
}

