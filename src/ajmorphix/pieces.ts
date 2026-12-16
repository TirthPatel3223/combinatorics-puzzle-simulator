/**
 * Pieces and stickers of the AJ Clover Mastermorphix Plus.
 *
 * Every piece is one connected cell of the 24 cut spheres inside the body (and outside the core).
 * `cells.generated.ts` lists one cell per orbit under the 12 tetrahedron rotations (made by
 * tools/aj-clover-mastermorphix-plus/cells.gen.ts); the placements below copy each orbit with
 * those rotations. A piece's stickers are on the faces its cell reaches.
 */

import { type Mat3, type Vec3, length, mat3Vec, sub } from '../puzzle/vec';
import { GENERATED_CELLS } from './cells.generated';
import { AXES, FACE_NORMAL, type Layer, TETRA_ROTATIONS, cutAxis, cutLayer } from './geometry';

export interface PieceShape {
  readonly name: string;
  /** Cut indices whose sphere contains the piece. */
  readonly inside: readonly number[];
  /** Cut indices whose sphere the piece lies outside. */
  readonly outside: readonly number[];
  /** Faces carrying stickers (indices into FACE_NAMES). */
  readonly faces: readonly number[];
}

export interface PiecePlacement {
  readonly shape: number;
  readonly orientation: Mat3;
  readonly center: Vec3;
  readonly colors: readonly number[];
}

export const SHAPES: readonly PieceShape[] = GENERATED_CELLS.map((c) => ({
  name: c.name,
  inside: c.inside,
  outside: c.outside,
  faces: c.faces,
}));

/** A point inside each canonical shape. */
export const SEED_POINTS: readonly Vec3[] = GENERATED_CELLS.map((c) => c.seed as unknown as Vec3);

/** Index of the face whose normal is closest to n. */
export function faceOfNormal(n: Vec3): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let f = 0; f < FACE_NORMAL.length; f++) {
    const d = n[0] * FACE_NORMAL[f][0] + n[1] * FACE_NORMAL[f][1] + n[2] * FACE_NORMAL[f][2];
    if (d > bestDot) {
      bestDot = d;
      best = f;
    }
  }
  return best;
}

function buildPlacements(): PiecePlacement[] {
  const out: PiecePlacement[] = [];
  for (let shape = 0; shape < SHAPES.length; shape++) {
    const s = SHAPES[shape];
    const seed = SEED_POINTS[shape];
    const seen: Vec3[] = [];
    for (const g of TETRA_ROTATIONS) {
      const p = mat3Vec(g, seed);
      if (seen.some((q) => length(sub(p, q)) < 1e-3)) continue;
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
export const PIECE_COUNT = PIECES.length;

/** The cut spheres bounding each shape, as (axis direction, layer), for finding where cuts realign. */
export const SHAPE_CUTS: readonly (readonly { readonly axis: Vec3; readonly layer: Layer }[])[] =
  SHAPES.map((s) =>
    [...s.inside, ...s.outside].map((k) => ({ axis: AXES[cutAxis(k)], layer: cutLayer(k) })),
  );
