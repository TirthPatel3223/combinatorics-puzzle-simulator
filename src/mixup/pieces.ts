import { type Plane, halfSpace, insetPlane } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3 } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { type FaceId, SQRT2, SQRT3, T1_30, T2_30 } from './config';
import { FACES } from './geometry';
import { buildOctaPieces } from './octaPieces';
import { buildIcosaShellPieces } from './icosaShell';
import { buildSonMumPieces } from './sonmumPieces';
import { buildSonMumV1Pieces } from './sonmumV1';
import { buildSonMum4Pieces } from './sonmum4';
import { buildSonMum4V2Pieces } from './sonmum4v2';
import { buildSonMum4V3Pieces } from './sonmum4v3';
import { buildSonMumHybridPieces } from './sonmumHybrid';
import { buildLimCube4V4Pieces } from './limcube4v4';
import { buildLimCubeMasterPieces } from './limcubeMaster';

export type PieceKind =
  | 'corner'
  | 'center'
  | 'edge'
  | 'edge-half'
  | 'plus-outer-edge'
  | 'plus-inner-edge'
  | 'strip30-inner'
  | 'strip30-med'
  | 'strip30-outer'
  | 'son'
  | 'wedge'
  | 'sm-corner'
  | 'sm-edge'
  | 'sm-wing'
  | 'sm-center'
  | 'sm-son-edge'
  | 'sm-son-corner';

export interface StickerDef {
  readonly face: FaceId;
  /** Outward face normal in home position. */
  readonly normal: Vec3;
  /** Face plane index in piece's `poly.faces` matching `normal` (or computed dynamically from face polygon). */
  readonly planeOffset: number;
  /** Sticker colour of the octahedral and icosahedral Mixups, whose faces are not the six cube faces; the face's colour otherwise. */
  readonly color?: number;
}

export interface PieceDef {
  readonly id: number;
  readonly kind: PieceKind;
  readonly label: string;
  /** Exact H-rep convex polyhedron in [-1, 1]^3 cube units (used for legality/straddle checks). */
  readonly poly: ConvexPolyhedron;
  /** Physically inset polyhedron in [-1, 1]^3 cube units (seam gaps applied on internal walls only). */
  readonly solidPoly: ConvexPolyhedron;
  /** Stickers present on this piece in solved home position. */
  readonly stickers: readonly StickerDef[];
  /**
   * Convex parts that make up one rigid physical piece share a `group`: they are tested and moved as a unit
   * (a Son-Mum V2 wing is two convex halves with one triangle sticker each).
   */
  readonly group?: number;
  /** Optional mechanism-only body (smaller than `poly`), used only for the slab straddle test. Never drawn. */
  readonly mech?: ConvexPolyhedron;
  /** Plastic left round the sticker in mm, the same on every piece; without it narrow pieces get a thinner border. */
  readonly stickerInsetMm?: number;
}

interface AxisInterval {
  readonly lo: number;
  readonly hi: number;
  readonly tag: string;
}

function cardinalHalfSpace(axis: 0 | 1 | 2, dir: 1 | -1, coord: number): Plane {
  // For dir = +1: x_axis <= coord -> n_axis = +1, d = coord
  // For dir = -1: x_axis >= coord -> -x_axis <= -coord -> n_axis = -1, d = -coord
  const n: Vec3 = axis === 0 ? [dir, 0, 0] : axis === 1 ? [0, dir, 0] : [0, 0, dir];
  return { n, d: dir * coord };
}

/** Half-space `sign * x_axis <= val` (e.g. outer face `val = 1`). */
function signUpperHalfSpace(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  return cardinalHalfSpace(axis, sign, sign * val);
}

/** Half-space `sign * x_axis >= val` (i.e. `-sign * x_axis <= -val`). */
function signLowerHalfSpace(axis: 0 | 1 | 2, sign: 1 | -1, val: number): Plane {
  return cardinalHalfSpace(axis, (-sign) as 1 | -1, sign * val);
}

function linear3HalfSpace(c0: number, c1: number, c2: number, d: number): Plane {
  return halfSpace([c0, c1, c2], d);
}

function isOuterCubeFace(p: Plane): FaceId | null {
  const eps = 1e-5;
  if (Math.abs(p.d - 1) > eps) return null;
  if (p.n[1] > 1 - eps) return 'U';
  if (p.n[1] < -1 + eps) return 'D';
  if (p.n[2] > 1 - eps) return 'F';
  if (p.n[2] < -1 + eps) return 'B';
  if (p.n[0] > 1 - eps) return 'R';
  if (p.n[0] < -1 + eps) return 'L';
  return null;
}

/**
 * Inset non-outer planes by `gapUnit` in normalized [-1, 1]^3 coordinates
 * so adjacent shells keep crisp seams and zero solid overlap.
 */
export function buildSolidPoly(
  planes: readonly Plane[],
  gapUnit: number,
  extraPreserve?: (p: Plane) => boolean,
): ConvexPolyhedron {
  const shrunk = planes.map((p) => {
    if (isOuterCubeFace(p) !== null) return p;
    if (extraPreserve?.(p)) return p;
    return insetPlane(p, gapUnit);
  });
  const poly = polyhedronFromPlanes(shrunk, 1e-11);
  if (poly) return poly;
  // Fallback with half gap if a tiny thin prism pinched out
  const fallback = planes.map((p) => (isOuterCubeFace(p) !== null ? p : insetPlane(p, gapUnit * 0.45)));
  const poly2 = polyhedronFromPlanes(fallback, 1e-12);
  if (!poly2) throw new Error('Degenerate Mixup solidPoly');
  return poly2;
}

function makeMiddleIntervals(layers: 3 | 4, tCut: number): readonly AxisInterval[] {
  if (layers === 3) {
    return [{ lo: -tCut, hi: tCut, tag: 'm' }];
  }
  return [
    { lo: -tCut, hi: 0, tag: 'm-' },
    { lo: 0, hi: tCut, tag: 'm+' },
  ];
}

function buildPiece(
  id: number,
  kind: PieceKind,
  label: string,
  planes: readonly Plane[],
  gapUnit: number,
  stickerFaces: readonly FaceId[],
): PieceDef {
  const poly = polyhedronFromPlanes(planes, 1e-11);
  if (!poly) throw new Error(`Failed to construct polyhedron for piece ${label}`);
  const solidPoly = buildSolidPoly(planes, gapUnit);
  const stickers: StickerDef[] = stickerFaces.map((face) => ({
    face,
    normal: FACES[face].normal,
    planeOffset: 1,
  }));
  return { id, kind, label, poly, solidPoly, stickers };
}

/**
 * Build all physical pieces for a WitEden Mixup Cube spec.
 * Coordinates are in normalized [-1, 1]^3 cube units; caller multiplies by HALF_SIZE_MM.
 */
export function buildMixupPieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  if (spec.octa) return buildOctaPieces(spec, gapUnit);
  if (spec.family === 'icosahedral') return buildIcosaShellPieces(gapUnit);
  if (spec.family === 'sonmum') return buildSonMumPieces(spec, gapUnit);
  if (spec.family === 'sonmum4-v2') return buildSonMum4V2Pieces(spec, gapUnit);
  if (spec.family === 'limcube-master') return buildLimCubeMasterPieces(spec, gapUnit);
  if (spec.family === 'sonmum-hybrid') return buildSonMumHybridPieces(spec, gapUnit);
  if (spec.family === 'sonmum4-v3') return buildSonMum4V3Pieces(spec, gapUnit);
  if (spec.family === 'limcube4v4') return buildLimCube4V4Pieces(spec, gapUnit);
  if (spec.family === 'sonmum-v1') {
    return spec.layers[0] === 4 ? buildSonMum4Pieces(spec, gapUnit) : buildSonMumV1Pieces(spec, gapUnit);
  }
  const { layers, tCut, tOut, edgeSplit, family } = spec;
  const midByAxis: readonly (readonly AxisInterval[])[] = [
    makeMiddleIntervals(layers[0], tCut),
    makeMiddleIntervals(layers[1], tCut),
    makeMiddleIntervals(layers[2], tCut),
  ];

  const pieces: PieceDef[] = [];
  let nextId = 0;

  const faceFor = (axis: 0 | 1 | 2, sign: 1 | -1): FaceId => {
    if (axis === 0) return sign === 1 ? 'R' : 'L';
    if (axis === 1) return sign === 1 ? 'U' : 'D';
    return sign === 1 ? 'F' : 'B';
  };

  // --- 1. 8 Corners ---
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const signs: readonly (1 | -1)[] = [sx, sy, sz];
        const planes: Plane[] = [];
        const stickerFaces: FaceId[] = [];
        for (let a = 0 as 0 | 1 | 2; a < 3; a = (a + 1) as 0 | 1 | 2) {
          const s = signs[a];
          planes.push(signUpperHalfSpace(a, s, 1));
          planes.push(signLowerHalfSpace(a, s, tCut));
          stickerFaces.push(faceFor(a, s));
        }
        const label = `Corner-${faceFor(1, sy)}${faceFor(2, sz)}${faceFor(0, sx)}`;
        pieces.push(buildPiece(nextId++, 'corner', label, planes, gapUnit, stickerFaces));
      }
    }
  }

  // --- 2. Centers (1 outer axis `oa`, 2 middle axes `m1`, `m2`) ---
  const taperDist = family === '30deg' ? 2 * T1_30 : SQRT2 * tCut;
  const taperSlope = family === '30deg' ? SQRT3 : 1;

  for (let oa = 0 as 0 | 1 | 2; oa < 3; oa = (oa + 1) as 0 | 1 | 2) {
    const m1 = ((oa + 1) % 3) as 0 | 1 | 2;
    const m2 = ((oa + 2) % 3) as 0 | 1 | 2;
    for (const os of [-1, 1] as const) {
      const f = faceFor(oa, os);
      for (const iv1 of midByAxis[m1]) {
        for (const iv2 of midByAxis[m2]) {
          const planes: Plane[] = [
            signUpperHalfSpace(oa, os, 1),
            cardinalHalfSpace(m1, 1, iv1.hi),
            cardinalHalfSpace(m1, -1, iv1.lo),
            cardinalHalfSpace(m2, 1, iv2.hi),
            cardinalHalfSpace(m2, -1, iv2.lo),
          ];
          // Pyramidal taper: os * x_oa - taperSlope * |x_m| >= taperDist
          // <=> taperSlope * (±x_m) - os * x_oa <= -taperDist
          for (const mAx of [m1, m2] as const) {
            for (const mDir of [-1, 1] as const) {
              const c: [number, number, number] = [0, 0, 0];
              c[oa] = -os;
              c[mAx] = mDir * taperSlope;
              planes.push(linear3HalfSpace(c[0], c[1], c[2], -taperDist));
            }
          }
          const label =
            iv1.tag === 'm' && iv2.tag === 'm'
              ? `Center-${f}`
              : `Center-${f}-${iv1.tag},${iv2.tag}`;
          pieces.push(buildPiece(nextId++, 'center', label, planes, gapUnit, [f]));
        }
      }
    }
  }

  // --- 3. Edges ---
  for (let mc = 0 as 0 | 1 | 2; mc < 3; mc = (mc + 1) as 0 | 1 | 2) {
    const oa = ((mc + 1) % 3) as 0 | 1 | 2;
    const ob = ((mc + 2) % 3) as 0 | 1 | 2;
    for (const sa of [-1, 1] as const) {
      for (const sb of [-1, 1] as const) {
        const fa = faceFor(oa, sa);
        const fb = faceFor(ob, sb);
        for (const miv of midByAxis[mc]) {
          if (family === '30deg') {
            // 30° Mixup: 6 1-colored strips per edge slot (3 on oa, 3 on ob)
            const sides: readonly (readonly [0 | 1 | 2, 1 | -1, FaceId, 0 | 1 | 2, 1 | -1])[] = [
              [oa, sa, fa, ob, sb],
              [ob, sb, fb, oa, sa],
            ];
            for (const [fAx, fSign, faceId, bAx, bSign] of sides) {
              // Helper to map (aCoeff, bCoeff, wCoeff) to (x, y, z)
              const mkPlane = (ac: number, bc: number, wc: number, d: number): Plane => {
                const v: [number, number, number] = [0, 0, 0];
                v[fAx] = ac * fSign;
                v[bAx] = bc * bSign;
                v[mc] = wc;
                return linear3HalfSpace(v[0], v[1], v[2], d);
              };
              const mBounds: readonly Plane[] = [
                cardinalHalfSpace(mc, 1, miv.hi),
                cardinalHalfSpace(mc, -1, miv.lo),
              ];

              // 1) Inner-thin: b in [T1, T2], a >= SQRT3 * b + 2*T1, a >= SQRT3 * |w| + 2*T1
              const innerPlanes: Plane[] = [
                mkPlane(1, 0, 0, 1),
                mkPlane(0, 1, 0, T2_30),
                mkPlane(0, -1, 0, -T1_30),
                mkPlane(-1, SQRT3, 0, -2 * T1_30),
                mkPlane(-1, 0, SQRT3, -2 * T1_30),
                mkPlane(-1, 0, -SQRT3, -2 * T1_30),
                ...mBounds,
              ];
              pieces.push(
                buildPiece(
                  nextId++,
                  'strip30-inner',
                  `InnerThin-${faceId}-${fa}${fb}`,
                  innerPlanes,
                  gapUnit,
                  [faceId],
                ),
              );

              // 2) Med: b >= T2, |sqrt(3)*b - a| <= 2*T1, exact inner clearance planes
              const medPlanes: Plane[] = [
                mkPlane(1, 0, 0, 1),
                mkPlane(0, -1, 0, -T2_30),
                mkPlane(-1, SQRT3, 0, 2 * T1_30),
                mkPlane(1, -SQRT3, 0, 2 * T1_30),
                mkPlane(-SQRT3, 1, 0, -2 * T1_30),
                mkPlane(-SQRT3 * 0.5, -0.5, SQRT3, -2 * T1_30),
                mkPlane(-SQRT3 * 0.5, -0.5, -SQRT3, -2 * T1_30),
                ...mBounds,
              ];
              pieces.push(
                buildPiece(
                  nextId++,
                  'strip30-med',
                  `Med-${faceId}-${fa}${fb}`,
                  medPlanes,
                  gapUnit,
                  [faceId],
                ),
              );

              // 3) Outer-thin: b <= a, sqrt(3)*b - a >= 2*T1 (extends down to (0.5, 0.5) inside the cube)
              const outerPlanes: Plane[] = [
                mkPlane(1, 0, 0, 1),
                mkPlane(0, 1, 0, 1),
                mkPlane(-1, 1, 0, 0), // b <= a (45° diagonal edge split)
                mkPlane(1, -SQRT3, 0, -2 * T1_30), // a - sqrt(3)*b <= -2*T1
                ...mBounds,
              ];
              pieces.push(
                buildPiece(
                  nextId++,
                  'strip30-outer',
                  `OuterThin-${faceId}-${fa}${fb}`,
                  outerPlanes,
                  gapUnit,
                  [faceId],
                ),
              );
            }
          } else if (family === 'plus') {
            const dOut = tOut!;
            // 1) Outer edge wedge: extends from [dOut, 1]^2 inward to [tCut, 1]^2 bounded by |a - b| <= dOut - tCut
            const outerEdgePlanes: Plane[] = [
              signUpperHalfSpace(oa, sa, 1),
              signLowerHalfSpace(oa, sa, tCut),
              signUpperHalfSpace(ob, sb, 1),
              signLowerHalfSpace(ob, sb, tCut),
              cardinalHalfSpace(mc, 1, miv.hi),
              cardinalHalfSpace(mc, -1, miv.lo),
            ];
            const dPlusA: [number, number, number] = [0, 0, 0];
            dPlusA[oa] = sa;
            dPlusA[ob] = -sb;
            outerEdgePlanes.push(linear3HalfSpace(dPlusA[0], dPlusA[1], dPlusA[2], dOut - tCut));
            const dPlusB: [number, number, number] = [0, 0, 0];
            dPlusB[oa] = -sa;
            dPlusB[ob] = sb;
            outerEdgePlanes.push(linear3HalfSpace(dPlusB[0], dPlusB[1], dPlusB[2], dOut - tCut));
            for (const mcDir of [-1, 1] as const) {
              const cv: [number, number, number] = [0, 0, 0];
              cv[oa] = -sa / SQRT2;
              cv[ob] = -sb / SQRT2;
              cv[mc] = mcDir;
              outerEdgePlanes.push(linear3HalfSpace(cv[0], cv[1], cv[2], -(SQRT2 * tCut)));
            }
            pieces.push(
              buildPiece(
                nextId++,
                'plus-outer-edge',
                `OuterEdge-${fa}${fb}-${miv.tag}`,
                outerEdgePlanes,
                gapUnit,
                [fa, fb],
              ),
            );

            // 2) Two 1-color Inner-edge caps (on oa and ob outer faces)
            const capSides: readonly (readonly [0 | 1 | 2, 1 | -1, FaceId, 0 | 1 | 2, 1 | -1])[] = [
              [oa, sa, fa, ob, sb],
              [ob, sb, fb, oa, sa],
            ];
            for (const [fAx, fSign, faceId, bAx, bSign] of capSides) {
              const v: [number, number, number] = [0, 0, 0];
              v[fAx] = -fSign;
              v[bAx] = bSign;
              // a - b >= dOut - tCut => b - a <= -(dOut - tCut)
              const wedge = linear3HalfSpace(v[0], v[1], v[2], -(dOut - tCut));
              const capPlanes: Plane[] = [
                signUpperHalfSpace(fAx, fSign, 1),
                signUpperHalfSpace(bAx, bSign, dOut),
                signLowerHalfSpace(bAx, bSign, tCut),
                cardinalHalfSpace(mc, 1, miv.hi),
                cardinalHalfSpace(mc, -1, miv.lo),
                wedge,
              ];
              pieces.push(
                buildPiece(
                  nextId++,
                  'plus-inner-edge',
                  `InnerEdge-${faceId}-${fa}${fb}-${miv.tag}`,
                  capPlanes,
                  gapUnit,
                  [faceId],
                ),
              );
            }
          } else {
            // Oskar or Edge-Split: base edge [tCut, 1]^2 × miv + perpendicular middle chamfer
            const baseEdgePlanes: Plane[] = [
              signUpperHalfSpace(oa, sa, 1),
              signLowerHalfSpace(oa, sa, tCut),
              signUpperHalfSpace(ob, sb, 1),
              signLowerHalfSpace(ob, sb, tCut),
              cardinalHalfSpace(mc, 1, miv.hi),
              cardinalHalfSpace(mc, -1, miv.lo),
            ];
            // Middle-axis corner chamfer so edge @ center clears perpendicular 45° middle turns:
            // (sa*x_oa + sb*x_ob)/sqrt(2) - |x_mc| >= 1 - tCut (= sqrt(2)*tCut)
            for (const mcDir of [-1, 1] as const) {
              const cv: [number, number, number] = [0, 0, 0];
              cv[oa] = -sa / SQRT2;
              cv[ob] = -sb / SQRT2;
              cv[mc] = mcDir;
              baseEdgePlanes.push(linear3HalfSpace(cv[0], cv[1], cv[2], -(SQRT2 * tCut)));
            }

            if (edgeSplit) {
              // Diagonal split plane sa*x_oa = sb*x_ob separates into two 1-colored halves
              const vA: [number, number, number] = [0, 0, 0];
              vA[oa] = -sa;
              vA[ob] = sb; // sb*x_ob - sa*x_oa <= 0 (sa*x_oa >= sb*x_ob)
              pieces.push(
                buildPiece(
                  nextId++,
                  'edge-half',
                  `EdgeHalf-${fa}-${fa}${fb}-${miv.tag}`,
                  [...baseEdgePlanes, linear3HalfSpace(vA[0], vA[1], vA[2], 0)],
                  gapUnit,
                  [fa],
                ),
              );
              const vB: [number, number, number] = [0, 0, 0];
              vB[oa] = sa;
              vB[ob] = -sb; // sa*x_oa - sb*x_ob <= 0 (sb*x_ob >= sa*x_oa)
              pieces.push(
                buildPiece(
                  nextId++,
                  'edge-half',
                  `EdgeHalf-${fb}-${fa}${fb}-${miv.tag}`,
                  [...baseEdgePlanes, linear3HalfSpace(vB[0], vB[1], vB[2], 0)],
                  gapUnit,
                  [fb],
                ),
              );
            } else {
              pieces.push(
                buildPiece(
                  nextId++,
                  'edge',
                  `Edge-${fa}${fb}-${miv.tag}`,
                  baseEdgePlanes,
                  gapUnit,
                  [fa, fb],
                ),
              );
            }
          }
        }
      }
    }
  }

  return pieces;
}
