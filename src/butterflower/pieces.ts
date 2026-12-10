/**
 * Pieces and stickers of the LanLan Butterflower Cube.
 *
 * Six canonical piece shapes under the 24-element proper octahedral rotation group (O subset SO(3))
 * generate all 100 moving pieces (84 stickered pieces with 120 stickers = 20 per face, plus
 * 8 unstickered corner hubs and 8 internal corner wedges):
 *   - 12 inner-edges    (2 stickers each = 24)
 *   - 24 half-edges     (2 stickers each = 48)
 *   - 24 petals         (1 sticker  each = 24)
 *   - 24 inner-diamonds (1 sticker  each = 24)
 *   -  8 internal-4     (0 stickers)
 *   -  8 corner-hubs    (0 stickers)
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
  // 0: inner-edge at UF (2 stickers: U, F) -> 12 pieces, 24 stickers
  { name: 'inner-edge',    inside: [0],          outside: [1, 3, 4, 5, 12, 13], faces: [2, 0] },
  // 1: half-edge at UF-R (2 stickers: U, F) -> 24 pieces, 48 stickers
  { name: 'half-edge',     inside: [0, 12],      outside: [1, 4],             faces: [2, 0] },
  // 2: petal on F near UFR (1 sticker: F) -> 24 pieces, 24 stickers
  { name: 'petal',         inside: [0, 4, 12],   outside: [1],                faces: [0] },
  // 3: inner-diamond on F near UFR (1 sticker: F) -> 24 pieces, 24 stickers
  { name: 'inner-diamond', inside: [0, 4],       outside: [12],               faces: [0] },
  // 4: internal-4 wedge behind UFR (0 stickers) -> 8 pieces
  { name: 'internal-4',    inside: [0, 1, 4, 12], outside: [],                faces: [] },
  // 5: corner-hub tip at UFR (0 stickers) -> 8 pieces
  { name: 'corner-hub',    inside: [12],         outside: [0, 1, 4],          faces: [] },
];

/** Canonical deepest interior point in [-1, 1]^3 for each shape. */
const SEED_POINTS: readonly Vec3[] = [
  [0.0000, 0.6500, 0.6500],
  [0.2600, 0.8000, 0.8000],
  [0.4900, 0.4900, 0.8200],
  [0.2400, 0.2400, 0.8700],
  [0.7000, 0.7000, 0.7000],
  [0.9800, 0.9800, 0.9800],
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
export const PIECE_COUNT = PIECES.length; // 100

/** Distinct sphere-cut normal vectors carried by each shape (for exact alignment stop discovery). */
export const SHAPE_CUTS: readonly (readonly { readonly axis: Vec3; readonly kind: AxisKind }[])[] =
  SHAPES.map((s) =>
    [...s.inside, ...s.outside].map((k) => ({
      axis: AXES[k],
      kind: axisKind(k),
    })),
  );
