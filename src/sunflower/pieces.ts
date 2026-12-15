/**
 * Pieces and stickers of the LanLan Sunflower Cube.
 *
 * Five canonical piece shapes under the 24-element proper octahedral rotation group (O subset SO(3))
 * generate all 69 pieces (1 fixed center-core with 6 center stickers + 68 moving pieces,
 * totaling 102 stickers = 17 per face):
 *   -  1 center-core   (6 stickers =  6, fixed to the core)
 *   - 24 wings         (2 stickers = 48, axis caps / Flügel)
 *   - 12 edges         (2 stickers = 24, Kantensteine)
 *   - 24 leaves        (1 sticker  = 24, Blättchen)
 *   -  8 corner-hidden (0 stickers =  0, internal triangular corner blocks)
 */

import { type Mat3, type Vec3, dot, length, mat3Vec, sub } from '../puzzle/vec';
import { AXES, AXIS_COUNT, CUBE_ROTATIONS, FACE_NAMES, FACE_NORMAL } from './geometry';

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

const ALL_AXES: readonly number[] = Array.from({ length: AXIS_COUNT }, (_, i) => i);

export const SHAPES: readonly PieceShape[] = [
  // 0: fixed center-core (6 stickers: F, B, U, D, R, L) -> 1 piece, 6 stickers
  { name: 'center-core',   inside: [],        outside: ALL_AXES,   faces: [0, 1, 2, 3, 4, 5] },
  // 1: wing (Flügel) on UFR (2 stickers: F, U) -> 24 pieces, 48 stickers
  { name: 'wing',          inside: [0],       outside: [1, 2, 8],  faces: [0, 2] },
  // 2: edge (Kantenstein) on UF (2 stickers: F, U) -> 12 pieces, 24 stickers
  { name: 'edge',          inside: [0, 1],    outside: [2, 6, 8, 10], faces: [0, 2] },
  // 3: leaf (Blättchen) on U near UFR (1 sticker: U) -> 24 pieces, 24 stickers
  { name: 'leaf',          inside: [0, 2],    outside: [1, 3, 8],  faces: [2] },
  // 4: hidden internal corner wedge behind UFR (0 stickers) -> 8 pieces
  { name: 'corner-hidden', inside: [0, 2, 8], outside: [],         faces: [] },
];

/** Canonical deepest interior point in [-1, 1]^3 for each shape. */
const SEED_POINTS: readonly Vec3[] = [
  [0.0000, 0.0000, 0.0000],
  [0.2800, 0.7300, 0.7300],
  [0.0000, 0.8100, 0.8100],
  [0.5600, 0.8800, 0.5600],
  [0.7400, 0.7400, 0.7400],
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
export const PIECE_COUNT = PIECES.length; // 69

/** Distinct sphere-cut normal vectors carried by each moving shape (for stop discovery). */
export const SHAPE_CUTS: readonly (readonly Vec3[])[] = SHAPES.map((s) =>
  s.inside.length === 0 ? [] : [...s.inside, ...s.outside].map((k) => AXES[k]),
);
