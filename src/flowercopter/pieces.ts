/**
 * Pieces and stickers of the LanLan Flower Copter.
 *
 * Five canonical piece shapes under the 24-element proper octahedral rotation group (O subset SO(3))
 * generate all 92 moving/stickered pieces and 120 stickers (20 per face):
 *   -  8 corners  (3 stickers each = 24)
 *   - 12 edges    (2 stickers each = 24)
 *   - 24 tornados (1 sticker  each = 24)
 *   - 24 petal-R  (1 sticker  each = 24, right-chiral)
 *   - 24 petal-L  (1 sticker  each = 24, left-chiral)
 */

import { type Mat3, type Vec3, dot, length, mat3Vec, sub } from '../puzzle/vec';
import { AXES, CUBE_ROTATIONS, FACE_NAMES, FACE_NORMAL, type AxisKind, axisKind } from './geometry';

export interface PieceShape {
  readonly name: string;
  readonly inside: readonly number[];
  readonly outside: readonly number[];
  readonly faces: readonly number[];
}

export interface PiecePlacement {
  readonly shape: number;
  readonly orientation: Mat3;
  readonly center: Vec3;
  readonly colors: readonly number[];
}

export const SHAPES: readonly PieceShape[] = [
  // 0: corner at UFR (3 stickers: F, U, R) -> 8 pieces, 24 stickers
  { name: 'corner',  inside: [0, 1, 4, 12],     outside: [13, 14, 16],                   faces: [0, 2, 4] },
  // 1: edge at UF (2 stickers: F, U) -> 12 pieces, 24 stickers
  { name: 'edge',    inside: [0, 12, 13],       outside: [1, 2, 3, 4, 5, 8, 14, 15, 16, 17], faces: [0, 2] },
  // 2: tornado on F near UFR (1 sticker: F) -> 24 pieces, 24 stickers
  { name: 'tornado', inside: [0, 4, 12],        outside: [1, 13, 16],                    faces: [0] },
  // 3: petal-R on F top-right (1 sticker: F) -> 24 pieces, 24 stickers
  { name: 'petal-R', inside: [0, 4, 12, 13],    outside: [1, 5, 8, 16, 17],              faces: [0] },
  // 4: petal-L on F top-left (1 sticker: F) -> 24 pieces, 24 stickers
  { name: 'petal-L', inside: [0, 5, 12, 13],    outside: [3, 4, 8, 16, 17],              faces: [0] },
];

/** Canonical deepest interior point in [-1, 1]^3 for each shape. */
const SEED_POINTS: readonly Vec3[] = [
  [0.7400, 0.7400, 0.7400],
  [0.0000, 0.6700, 0.6700],
  [0.4200, 0.4200, 0.8200],
  [0.2280, 0.5100, 0.9100],
  [-0.2280, 0.5100, 0.9100],
];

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

function buildPlacements(): PiecePlacement[] {
  const out: PiecePlacement[] = [];
  for (let shape = 0; shape < SHAPES.length; shape++) {
    const s = SHAPES[shape];
    const seed = SEED_POINTS[shape];
    const seen: Vec3[] = [];
    for (const g of CUBE_ROTATIONS) {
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
export const PIECE_COUNT = PIECES.length; // 92

/** Distinct sphere-cut normal vectors carried by each shape (for exact alignment stop discovery). */
export const SHAPE_CUTS: readonly (readonly { readonly axis: Vec3; readonly kind: AxisKind }[])[] =
  SHAPES.map((s) =>
    [...s.inside, ...s.outside].map((k) => ({
      axis: AXES[k],
      kind: axisKind(k),
    })),
  );
