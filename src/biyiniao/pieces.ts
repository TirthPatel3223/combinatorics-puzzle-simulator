/**
 * The 34 moving pieces (+ 1 stationary 4-corner frame) and 66 stickers of the DaYan BiYiNiao Cube.
 *
 * Removing the 4 hexagonal corner cuts from DaYan ShuangFeiYan fuses each corner's surrounding
 * H-split segments into larger moving shapes (12 pent-centers, 6 pp-diamonds, 12 pp-tris,
 * 4 ppp-corners) and locks the 4 alternating corners {(1,1,1), (-1,1,-1), (-1,-1,1), (1,-1,-1)}
 * onto a single stationary core frame (`fixed-frame`, 12 stickers = 2 per face).
 */

import { IDENTITY3, type Vec3, length, mat3Vec, sub } from '../puzzle/vec';
import { type PiecePlacement, type PieceShape, faceNameOfNormal, faceOfNormal } from '../shuangfeiyan/pieces';
import { AXES, AXIS_COUNT, TD_ROTATIONS, FACE_NORMAL } from './geometry';

export { faceNameOfNormal, faceOfNormal, type PiecePlacement, type PieceShape };

const ALL_P_AXES = Array.from({ length: AXIS_COUNT }, (_, i) => i);

export const SHAPES: readonly PieceShape[] = [
  { name: 'pp-diamond',  inside: [0, 1],     outside: [],          faces: [2] },               // 6 (6 stickers)
  { name: 'ppp-corner',  inside: [0, 4, 10], outside: [],          faces: [0, 2, 5] },         // 4 (12 stickers)
  { name: 'pp-tri',      inside: [0, 4],     outside: [10],        faces: [0, 2] },            // 12 (24 stickers)
  { name: 'pent-center', inside: [0],        outside: [1, 4, 10],  faces: [2] },               // 12 (12 stickers)
  { name: 'fixed-frame', inside: [],         outside: ALL_P_AXES,  faces: [0, 1, 2, 3, 4, 5] }, // 1 (12 stickers)
];

/** Canonical interior point in [-1, 1]^3 for each shape. */
const SEED_POINTS: readonly Vec3[] = [
  [0.000, 0.941, 0.000],
  [-0.694, 0.694, 0.694],
  [-0.391, 0.750, 0.750],
  [-0.279, 0.792, 0.279],
  [0.000, 0.000, 0.000],
];

function buildPlacements(): PiecePlacement[] {
  const out: PiecePlacement[] = [];
  for (let shape = 0; shape < SHAPES.length; shape++) {
    const s = SHAPES[shape];
    if (shape === 4) {
      out.push({
        shape,
        orientation: IDENTITY3,
        center: [0, 0, 0],
        colors: [0, 1, 2, 3, 4, 5],
      });
      continue;
    }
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
export const PIECE_COUNT = PIECES.length; // 35 (34 moving + 1 stationary fixed-frame)
export const MOVING_PIECE_COUNT = 34;
export const FIXED_FRAME_PIECE = 34;

/** Distinct sphere-cut normal vectors carried by each shape (for fast exact alignment stops). */
export const SHAPE_CUTS: readonly (readonly { readonly axis: Vec3; readonly kind: 'P' }[])[] =
  SHAPES.map((s) =>
    s.name === 'fixed-frame'
      ? []
      : [...s.inside, ...s.outside].map((k) => ({
          axis: AXES[k],
          kind: 'P' as const,
        })),
  );
