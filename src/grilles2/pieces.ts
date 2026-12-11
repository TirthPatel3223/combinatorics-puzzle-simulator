/**
 * The pieces, from the cell arrangement (cells.ts). A shape is one piece up to rotation: its cuts in its
 * own frame, and the cube faces it has stickers on. A piece is a shape placed at one of the cells, with
 * the rotation that carries the shape there.
 */

import type { Mat3, Vec3 } from '../puzzle/vec';
import { CORNERS } from './geometry';
import { DEEP_RADIUS, FACE_PLANE, type FaceId, TIP_RADIUS } from './config';
import { type Arrangement, PLANE_NORMAL, buildArrangement, cellFaces, gridPoint, signature, solvedFace, DEEP_BIT, TIP_BIT, GRID } from './cells';

/** A cut of a shape: a sphere, or a face slab plane. `inside` is the side the piece is on. */
export type Cut =
  | { readonly kind: 'sphere'; readonly centre: Vec3; readonly radius: number; readonly inside: boolean }
  | { readonly kind: 'plane'; readonly normal: Vec3; readonly offset: number; readonly inside: boolean };

export interface Shape {
  /** Every cut that bounds the shape (the others never touch it). */
  readonly cuts: readonly Cut[];
  /** Cube faces (own frame) that carry a sticker. */
  readonly faces: readonly FaceId[];
  /** Grid points of the shape in its own frame, for the sizes shown in tests. */
  readonly points: number;
}

export interface Piece {
  /** Index into SHAPES. */
  readonly shape: number;
  /** Solved placement: shape frame -> puzzle frame. */
  readonly rot: Mat3;
  /** A point inside the piece (puzzle frame, solved). It stands for the piece in turns. */
  readonly rep: Vec3;
  /** Colour (solved face) of each of the shape's stickers, in the order of `Shape.faces`. */
  readonly colors: readonly FaceId[];
  /** The cell of the arrangement this piece fills when solved (cells.ts). */
  readonly cell: number;
}

export const ARRANGEMENT: Arrangement = buildArrangement();

/** Which cut bits bound a cell: the bits that change when a neighbouring grid point is crossed. */
function boundingBits(points: Int32Array, sig: number): number {
  let mask = 0;
  for (const idx of points) {
    const i = Math.floor(idx / (GRID * GRID));
    const j = Math.floor(idx / GRID) % GRID;
    const k = idx % GRID;
    const nb: number[] = [];
    if (i > 0) nb.push(idx - GRID * GRID);
    if (i < GRID - 1) nb.push(idx + GRID * GRID);
    if (j > 0) nb.push(idx - GRID);
    if (j < GRID - 1) nb.push(idx + GRID);
    if (k > 0) nb.push(idx - 1);
    if (k < GRID - 1) nb.push(idx + 1);
    for (const q of nb) mask |= signature(gridPoint(q)) ^ sig;
  }
  return mask;
}

function cutsOf(sig: number, mask: number): Cut[] {
  const out: Cut[] = [];
  for (let j = 0; j < 6; j++) {
    if (mask & (1 << j)) out.push({ kind: 'plane', normal: PLANE_NORMAL[j], offset: FACE_PLANE, inside: !!(sig & (1 << j)) });
  }
  CORNERS.forEach((c, k) => {
    if (mask & (1 << TIP_BIT(k))) {
      out.push({ kind: 'sphere', centre: c.centre, radius: TIP_RADIUS, inside: !!(sig & (1 << TIP_BIT(k))) });
    }
    if (mask & (1 << DEEP_BIT(k))) {
      out.push({ kind: 'sphere', centre: c.centre, radius: DEEP_RADIUS, inside: !!(sig & (1 << DEEP_BIT(k))) });
    }
  });
  return out;
}

const repCell = (orbit: Arrangement['orbits'][number]) => ARRANGEMENT.cells[orbit.rep];

export const SHAPES: readonly Shape[] = ARRANGEMENT.orbits.map((orbit) => {
  const c = repCell(orbit);
  return {
    cuts: cutsOf(c.sig, boundingBits(c.points, c.sig)),
    faces: cellFaces(c) as FaceId[],
    points: c.points.length,
  };
});

export const PIECES: readonly Piece[] = ARRANGEMENT.orbits.flatMap((orbit, s) =>
  orbit.images.map(({ cell, rot }) => {
    const c = ARRANGEMENT.cells[cell];
    const faces = SHAPES[s].faces;
    return {
      shape: s,
      rot,
      rep: gridPoint(c.rep),
      colors: faces.map((f) => solvedFace(rot, f)),
      cell,
    };
  }),
);

export const PIECE_COUNT = PIECES.length;
/** Pieces you can see: 8 corners, 60 edge pieces and 30 face pieces. The rest are inside. */
export const VISIBLE_PIECE_COUNT = PIECES.filter((p) => SHAPES[p.shape].faces.length > 0).length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);

/** Pieces with no sticker: they sit inside the cube and are shown as bare black plastic. */
export const isHidden = (p: Piece): boolean => SHAPES[p.shape].faces.length === 0;
