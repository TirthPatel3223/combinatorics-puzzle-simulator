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
 * Layer cuts sit on x = ±D, son cuts on x = ±d. Fitted to the rectified solved face of the real puzzle (two photos, joint
 * fit of cut positions and face homographies, tools/sonmum/fit_joint.py): D = 0.556, d = 0.281, i.e. D = 2d. The model uses
 * the nearby exact values D = 5/9 and d = 5/18. The 98 visible pieces of the museum entry:
 *   8 corners [D, 1]^3,
 *   12 bars and 24 wings, which split each edge cell [D, 1]^2 x [-D, D] (local a, b across the edge, m along it):
 *     wing = the wedge (a + b)/2 - |m|/sqrt2 <= D at one end, a single convex piece with a triangle sticker on both faces,
 *     bar  = the rest of the cell (convex),
 *   6 face centres, 24 son edges, 24 son corners (the 3x3 "son" of each face, depth [D, 1]).
 * 150 stickers: 4 corners + 4 bars + 8 triangles + 9 son = 25 per face.
 *
 * The wing plane is not fitted. It is where the layer cut x = D runs through an edge cell that has been taken through a
 * face centre, turned 90° there and carried back by a 45° middle turn, lying across an edge position (QBAndo, "Unboxing
 * mf8 Son Mum 2", youtube 6pc7FaiRnUM, 6:03-7:01: E R U' R' E', F, E, then R splits a wing off). The stickers it gives
 * fit the photos better than the earlier fitted trapezoids (layover Dice 0.913 / 0.881 against 0.880 / 0.854).
 */
export const SM_D = 5 / 18;
export const SM_OUT = 5 / 9;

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
  /** The edge cell [D, 1]^2 in the piece-local (a, b) coordinates. */
  const cell: readonly LocalPlane[] = [
    [1, 0, 0, 1],
    [-1, 0, 0, -D],
    [0, 1, 0, 1],
    [0, -1, 0, -D],
  ];
  const pieces: PieceDef[] = [];
  let nextId = 0;

  const add = (
    kind: PieceKind,
    label: string,
    planes: readonly Plane[],
    stickerFaces: readonly FaceId[],
    group?: number,
    mechPlanes?: readonly Plane[],
  ): void => {
    const poly = polyhedronFromPlanes(planes, 1e-12);
    if (!poly) throw new Error(`Failed to construct Son-Mum piece ${label}`);
    const mech = mechPlanes ? polyhedronFromPlanes(mechPlanes, 1e-12) : null;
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
      ...(mech ? { mech } : {}),
      ...(group !== undefined ? { group } : {}),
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

  // --- 2. 12 bars and 3. 24 wings ---
  for (const mc of axes) {
    const oa = ((mc + 1) % 3) as Axis;
    const ob = ((mc + 2) % 3) as Axis;
    for (const sa of signs) {
      for (const sb of signs) {
        const fa = faceFor(oa, sa);
        const fb = faceFor(ob, sb);
        const base = { oa, ob, mc, sa, sb } as const;

        // Bar: the edge cell minus a wedge at each end, a + b - sqrt2 |m| >= 2D (two half-spaces, so convex).
        const bar: LocalPlane[] = [
          ...cell,
          [0, 0, 1, D],
          [0, 0, -1, D],
          [-1, -1, Math.SQRT2, -2 * D],
          [-1, -1, -Math.SQRT2, -2 * D],
        ];
        add('sm-edge', `Edge-${fa}${fb}`, bar.map((lp) => toWorld({ ...base, sm: 1 }, lp)), [fa, fb]);
        // Wing: the wedge a + b - sqrt2 m <= 2D at the m > 0 end. Apex at the midpoint of the cell's inner edge, base on the
        // face it shares with the corner, a triangle sticker on each of its two outer faces.
        for (const sm of signs) {
          const wing: LocalPlane[] = [...cell, [0, 0, 1, D], [0, 0, -1, 0], [1, 1, -Math.SQRT2, 2 * D]];
          add('sm-wing', `Wing-${fa}${fb}${sm === 1 ? '+' : '-'}`, wing.map((lp) => toWorld({ ...base, sm }, lp)), [fa, fb]);
        }
      }
    }
  }

  // --- 4. The 3x3 son of every face: centre, 4 son edges, 4 son corners, depth [D, 1] ---
  for (const wAx of axes) {
    const uAx = ((wAx + 1) % 3) as Axis;
    const vAx = ((wAx + 2) % 3) as Axis;
    for (const sw of signs) {
      const f = faceFor(wAx, sw);
      const depth = (): Plane[] => [cardinal(wAx, sw, 1), cardinal(wAx, (-sw) as Sign, -D)];
      const band = (ax: Axis, lo: number, hi: number): Plane[] => [cardinal(ax, 1, hi), cardinal(ax, -1, -lo)];
      // HYPOTHESIS (mechanism only, never drawn): the walls of a son cell lean inward at 45 deg below its sticker edge, so
      // a cell carried 45 deg round the axis by a middle turn clears the next slab plane. Used only for the straddle test.
      // The centre column must also be narrower than its sticker (by `lean`) so that, turned 45 deg, its outer edge stays
      // inside the slab plane |x| = D: half-width w with (1 - w) / sqrt2 >= D.
      const lean = Math.max(0, d - (1 - Math.SQRT2 * D)) + 1e-6;
      const bandT = (ax: Axis, lo: number, hi: number): Plane[] => {
        const up: [number, number, number] = [0, 0, 0];
        up[ax] = 1;
        up[wAx] = -sw;
        const dn: [number, number, number] = [0, 0, 0];
        dn[ax] = -1;
        dn[wAx] = -sw;
        return [halfSpace(up as Vec3, hi - 1 - lean), halfSpace(dn as Vec3, -lo - 1 - lean)];
      };
      const son = (kind: PieceKind, label: string, u: [number, number], v: [number, number]): void =>
        add(
          kind,
          label,
          [...depth(), ...band(uAx, u[0], u[1]), ...band(vAx, v[0], v[1])],
          [f],
          undefined,
          [...depth(), ...bandT(uAx, u[0], u[1]), ...bandT(vAx, v[0], v[1])],
        );
      const rng = (sg: Sign): [number, number] => (sg === 1 ? [d, D] : [-D, -d]);

      son('sm-center', `Center-${f}`, [-d, d], [-d, d]);
      for (const su of signs) {
        const fu = faceFor(uAx, su);
        const fv = (sv: Sign) => faceFor(vAx, sv);
        son('sm-son-edge', `SonEdge-${f}-${fu}`, rng(su), [-d, d]);
        son('sm-son-edge', `SonEdge-${f}-${fv(su)}`, [-d, d], rng(su));
        for (const sv of signs) son('sm-son-corner', `SonCorner-${f}-${fu}${fv(sv)}`, rng(su), rng(sv));
      }
    }
  }

  return pieces;
}
