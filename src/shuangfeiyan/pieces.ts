/**
 * The 86 pieces and 126 stickers of the DaYan ShuangFeiYan Cube.
 *
 * Nine canonical piece shapes under the 12-element tetrahedral rotation group (Td_proper = T subset SO(3))
 * generate all 86 moving pieces with positive-determinant orientation matrices (no mirror flips needed).
 */

import { type Mat3, type Vec3, dot, length, mat3Mul, mat3Vec, sub } from '../puzzle/vec';
import { AXES, FACE_NAMES, FACE_NORMAL, TD_ROTATIONS } from './geometry';

export interface PieceShape {
  readonly name: string;
  /** Cut spheres this shape sits inside of (negative signed distance). */
  readonly inside: readonly number[];
  /** Adjacent cut spheres outside this shape that clip it (positive signed distance). */
  readonly outside: readonly number[];
  /** Cube faces (0..5) where this shape owns a sticker. */
  readonly faces: readonly number[];
}

export interface PiecePlacement {
  readonly shape: number;
  /** Orientation on a solved puzzle (maps canonical shape space -> puzzle space). */
  readonly orientation: Mat3;
  /** Representative point inside the piece in puzzle space (for deduplicating orbits & ray-hit checks). */
  readonly center: Vec3;
  /** Colors of this piece's faces: index corresponds to `SHAPES[shape].faces[k]`. */
  readonly colors: readonly number[];
}

export const SHAPES: readonly PieceShape[] = [
  { name: 'hpp-tri',    inside: [0, 4, 5],  outside: [],                faces: [2] },       // 12 (12 stickers)
  { name: 'hpp-wing',   inside: [0, 4, 8],  outside: [],                faces: [0, 2] },    // 12 (24 stickers)
  { name: 'hp-edge-a',  inside: [0, 4],     outside: [5, 8],            faces: [2] },       // 12 (12 stickers)
  { name: 'hp-edge-b',  inside: [0, 5],     outside: [4, 13],           faces: [2] },       // 12 (12 stickers)
  { name: 'hex-center', inside: [0],        outside: [4, 5, 8, 9, 12, 13], faces: [0, 2, 4] }, // 4 (12 stickers)
  { name: 'pp-diamond', inside: [4, 5],     outside: [0, 1],            faces: [2] },       // 6 (6 stickers)
  { name: 'ppp-corner', inside: [4, 8, 14], outside: [],                faces: [0, 2, 5] }, // 4 (12 stickers)
  { name: 'pp-tri',     inside: [4, 8],     outside: [0, 14],           faces: [0, 2] },    // 12 (24 stickers)
  { name: 'pent-center', inside: [4],       outside: [0, 1, 5, 8, 14],  faces: [2] },       // 12 (12 stickers)
];

/** Canonical interior point in [-1, 1]^3 for each shape (strictly inside each sphere/face constraint). */
const SEED_POINTS: readonly Vec3[] = [
  [0.241, 0.952, 0.241],
  [-0.007, 0.823, 0.823],
  [0.151, 0.882, 0.553],
  [0.553, 0.882, 0.151],
  [0.542, 0.542, 0.542],
  [0.000, 0.941, 0.000],
  [-0.694, 0.694, 0.694],
  [-0.391, 0.750, 0.750],
  [-0.279, 0.792, 0.279],
];

/** Which cube face (0..5) a rotated canonical outward normal lands on. */
export function faceOfNormal(n: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let f = 0; f < 6; f++) {
    const d = dot(n, FACE_NORMAL[f]);
    if (d > bestDot) {
      bestDot = d;
      best = f;
    }
  }
  return best;
}

export function faceNameOfNormal(n: Vec3): (typeof FACE_NAMES)[number] {
  return FACE_NAMES[faceOfNormal(n)];
}

/** Rotate canonical shape s by tetrahedral rotation g -> all distinct placements = 86 pieces. */
function buildPlacements(): PiecePlacement[] {
  const out: PiecePlacement[] = [];
  for (let shape = 0; shape < SHAPES.length; shape++) {
    const s = SHAPES[shape];
    const seed = SEED_POINTS[shape];
    const seen: Vec3[] = [];
    for (const g of TD_ROTATIONS) {
      const p = mat3Vec(g, seed);
      if (seen.some((q) => length(sub(p, q)) < 1e-4)) continue;
      seen.push(p);
      out.push({
        shape,
        orientation: g,
        center: p,
        colors: s.faces.map((f) => faceOfNormal(mat3Vec(g, FACE_NORMAL[f]))),
      });
    }
  }
  return out;
}

export const PIECES: readonly PiecePlacement[] = buildPlacements();
export const PIECE_COUNT = PIECES.length; // 86

/** Distinct sphere-cut normal vectors carried by each shape (for fast exact alignment stops). */
export const SHAPE_CUTS: readonly (readonly { readonly axis: Vec3; readonly kind: 'H' | 'P' }[])[] =
  SHAPES.map((s) =>
    [...s.inside, ...s.outside].map((k) => ({
      axis: AXES[k],
      kind: k < 4 ? ('H' as const) : ('P' as const),
    })),
  );

export function pieceTransformedCenter(orientation: Mat3, baseOrientation: Mat3, seed: Vec3): Vec3 {
  return mat3Vec(mat3Mul(orientation, baseOrientation), seed);
}
