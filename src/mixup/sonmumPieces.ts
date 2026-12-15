import { type Plane, halfSpace, insetPlane } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3 } from '../puzzle/vec';
import type { MixupSpec } from './catalog';
import { type FaceId } from './config';
import { FACES } from './geometry';
import type { PieceDef, PieceKind, StickerDef } from './pieces';

/**
 * MF8 Son-Mum 3x3 V2 (the 2019 mass-produced Shallow Mixup Cube), pieces in the [-1, 1]^3 cube.
 *
 * Every cut sits on a plane x = ±d or x = ±D. Fitted to the rectified solved face of the real puzzle (two photos, joint
 * fit of cut positions and face homographies, tools/sonmum/fit_joint.py): D = 0.556, d = 0.281, i.e. D = 2d. The model uses
 * the nearby exact values D = 5/9 and d = 5/18 (layer widths 8, 5, 10, 5, 8 in eighteenths of the half edge). That gives a
 * 5x5x5-style grid of cells. The 98 visible cells of the grid are the 98 visible pieces of the museum entry:
 *   8 corners [D, 1]^3,
 *   12 bar edges: the three cells along each cube edge joined, with the wing cells' outer halves as tails
 *     (footprint on each face: a trapezoid whose slanted ends run from (±d, D) to (±D, 1)),
 *   24 wings: the corner of each wing cell below the slanted cut, one convex piece with a triangle sticker on each of its
 *     two faces,
 *   6 face centres, 24 son edges, 24 son corners (the 3x3 "son" of each face, depth [D, 1]).
 * 150 stickers: 4 corners + 4 bars + 8 triangles + 9 son = 25 per face.
 */
export const SM_D = 5 / 18;
export const SM_OUT = 5 / 9;
/** Slope of the slanted bar ends: rise (1 - D) over run (D - d). */
export const SM_K = (1 - SM_OUT) / (SM_OUT - SM_D);

type Axis = 0 | 1 | 2;
type Sign = 1 | -1;

function faceFor(axis: Axis, sign: Sign): FaceId {
  if (axis === 0) return sign === 1 ? 'R' : 'L';
  if (axis === 1) return sign === 1 ? 'U' : 'D';
  return sign === 1 ? 'F' : 'B';
}

function isOuterCubeFace(p: Plane): boolean {
  const eps = 1e-5;
  return Math.abs(p.d - 1) < eps && p.n.some((c) => Math.abs(Math.abs(c) - 1) < eps);
}

function insetSolid(planes: readonly Plane[], gapUnit: number): ConvexPolyhedron {
  const shrunk = planes.map((p) => (isOuterCubeFace(p) ? p : insetPlane(p, gapUnit)));
  const poly = polyhedronFromPlanes(shrunk, 1e-12);
  if (poly) return poly;
  const fallback = planes.map((p) => (isOuterCubeFace(p) ? p : insetPlane(p, gapUnit * 0.45)));
  const poly2 = polyhedronFromPlanes(fallback, 1e-13);
  if (!poly2) throw new Error('Degenerate Son-Mum solidPoly');
  return poly2;
}

/** One half-space in a piece-local frame: ca*a + cb*b + cm*m <= rhs. */
type LocalPlane = readonly [number, number, number, number];

interface Frame {
  readonly oa: Axis;
  readonly ob: Axis;
  readonly mc: Axis;
  readonly sa: Sign;
  readonly sb: Sign;
  readonly sm: Sign;
}

function toWorld(frame: Frame, lp: LocalPlane): Plane {
  const v: [number, number, number] = [0, 0, 0];
  v[frame.oa] += frame.sa * lp[0];
  v[frame.ob] += frame.sb * lp[1];
  v[frame.mc] += frame.sm * lp[2];
  return halfSpace(v as Vec3, lp[3]);
}

function cardinal(axis: Axis, sign: Sign, coord: number): Plane {
  // sign * x_axis <= coord
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = sign;
  return { n, d: coord };
}

export function buildSonMumPieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const d = spec.tCut;
  const D = spec.tOut ?? SM_OUT;
  const k = (1 - D) / (D - d);

  const pieces: PieceDef[] = [];
  let nextId = 0;

  const add = (
    kind: PieceKind,
    label: string,
    planes: readonly Plane[],
    stickerFaces: readonly FaceId[],
  ): void => {
    const poly = polyhedronFromPlanes(planes, 1e-12);
    if (!poly) throw new Error(`Failed to construct Son-Mum piece ${label}`);
    const stickers: StickerDef[] = stickerFaces.map((face) => ({
      face,
      normal: FACES[face].normal,
      planeOffset: 1,
    }));
    pieces.push({
      id: nextId++,
      kind,
      label,
      poly,
      solidPoly: insetSolid(planes, gapUnit),
      stickers,
    });
  };

  const axes: readonly Axis[] = [0, 1, 2];
  const signs: readonly Sign[] = [1, -1];

  // --- 1. 8 corners [D, 1]^3 ---
  for (const sx of signs) {
    for (const sy of signs) {
      for (const sz of signs) {
        const ss: readonly Sign[] = [sx, sy, sz];
        const planes: Plane[] = [];
        const faces: FaceId[] = [];
        for (const a of axes) {
          planes.push(cardinal(a, ss[a], 1));
          planes.push(cardinal(a, (-ss[a]) as Sign, -D));
          faces.push(faceFor(a, ss[a]));
        }
        add('sm-corner', `Corner-${faceFor(1, sy)}${faceFor(2, sz)}${faceFor(0, sx)}`, planes, faces);
      }
    }
  }

  // --- 2. 12 bar edges and 3. 24 wings ---
  // One plane a + b - k m = 2 - kD per wing cuts the cell diagonally: it meets face a = 1 in the line b = 1 + k (m - D) and
  // face b = 1 in a = 1 + k (m - D), the two slanted bar ends from (d, D) to (D, 1). The wing is the convex corner below it
  // (a triangle sticker on each of its two faces); the bar keeps the rest (tails to |m| = D at the cube edge).
  const cut = 2 - k * D;
  for (const mc of axes) {
    const oa = ((mc + 1) % 3) as Axis;
    const ob = ((mc + 2) % 3) as Axis;
    for (const sa of signs) {
      for (const sb of signs) {
        const fa = faceFor(oa, sa);
        const fb = faceFor(ob, sb);
        const base = { oa, ob, mc, sa, sb } as const;

        // Bar edge: a, b in [D, 1] and a + b - k|m| >= cut (trapezoid footprint on both faces).
        {
          const frame: Frame = { ...base, sm: 1 };
          const local: LocalPlane[] = [
            [1, 0, 0, 1],
            [-1, 0, 0, -D],
            [0, 1, 0, 1],
            [0, -1, 0, -D],
            [-1, -1, k, -cut],
            [-1, -1, -k, -cut],
          ];
          add('sm-edge', `Edge-${fa}${fb}`, local.map((lp) => toWorld(frame, lp)), [fa, fb]);
        }

        // Wings (one per side of the bar along m): one convex piece with a triangle sticker on each face.
        for (const sm of signs) {
          const frame: Frame = { ...base, sm };
          const local: LocalPlane[] = [
            [1, 0, 0, 1],
            [-1, 0, 0, -D],
            [0, 1, 0, 1],
            [0, -1, 0, -D],
            [0, 0, -1, -d],
            [0, 0, 1, D],
            [1, 1, -k, cut],
          ];
          add('sm-wing', `Wing-${fa}${fb}${sm === 1 ? '+' : '-'}`, local.map((lp) => toWorld(frame, lp)), [fa, fb]);
        }
      }
    }
  }

  // --- 4. The 3x3 son of every face: centre, 4 son edges, 4 son corners, depth [D, 1] ---
  // Every son cell is a frustum: its side walls lean inward at 45 deg from the sticker edge (like the pyramid on a Mixup
  // centre), so a cell carried 45 deg round the axis has a wall on a slab plane and clears the next turn.
  for (const wAx of axes) {
    const uAx = ((wAx + 1) % 3) as Axis;
    const vAx = ((wAx + 2) % 3) as Axis;
    for (const sw of signs) {
      const f = faceFor(wAx, sw);
      const depth = (): Plane[] => [cardinal(wAx, sw, 1), cardinal(wAx, (-sw) as Sign, -D)];
      // x_a in [lo, hi] at the surface, shrinking by the depth below the surface: x_a - sw x_w <= hi - 1, -x_a - sw x_w <= -lo - 1
      const band = (ax: Axis, lo: number, hi: number): Plane[] => {
        const up: [number, number, number] = [0, 0, 0];
        up[ax] = 1;
        up[wAx] = -sw;
        const dn: [number, number, number] = [0, 0, 0];
        dn[ax] = -1;
        dn[wAx] = -sw;
        return [halfSpace(up as Vec3, hi - 1), halfSpace(dn as Vec3, -lo - 1)];
      };

      // centre
      add('sm-center', `Center-${f}`, [...depth(), ...band(uAx, -d, d), ...band(vAx, -d, d)], [f]);

      for (const su of signs) {
        const fu = faceFor(uAx, su);
        const fv = (sv: Sign) => faceFor(vAx, sv);
        // son edge along u (pointing to the u-side), centred in v
        const uIv = su === 1 ? band(uAx, d, D) : band(uAx, -D, -d);
        add('sm-son-edge', `SonEdge-${f}-${fu}`, [...depth(), ...uIv, ...band(vAx, -d, d)], [f]);
        // son edge along v, centred in u (one per sign, so loop reuses su as the v sign)
        const vIv = su === 1 ? band(vAx, d, D) : band(vAx, -D, -d);
        add('sm-son-edge', `SonEdge-${f}-${fv(su)}`, [...depth(), ...band(uAx, -d, d), ...vIv], [f]);
        for (const sv of signs) {
          const vBand = sv === 1 ? band(vAx, d, D) : band(vAx, -D, -d);
          add('sm-son-corner', `SonCorner-${f}-${fu}${fv(sv)}`, [...depth(), ...uIv, ...vBand], [f]);
        }
      }
    }
  }

  return pieces;
}
