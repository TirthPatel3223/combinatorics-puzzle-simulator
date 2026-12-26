/**
 * The pieces: the cells the 20 cut planes leave of the truncated icosahedron, all convex. A cell is named by
 * the hexagons whose turning part it lies in. 182 pieces round a fixed core, 162 of them coloured, 252 stickers:
 *
 *  - pentagon  12   1 sticker, the small pentagon inside the star: in the five parts around it
 *  - star      60   1 sticker, a point of the star: in four of those five parts
 *  - side      60   2 stickers, a triangle beside the star and the hexagon triangle next to it: in three parts
 *  - edge      30   2 stickers, the triangles on both sides of an edge between two hexagons: in two parts
 *  - hub       20   no sticker, only its tip shows, in the middle of a hexagon: in that hexagon's part alone
 *  - core       1   in no part
 *
 * Every kind is one shape; the copies are its images under the 60 rotations of the solid.
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Mat3, type Vec3, dot, mat3Vec, scale } from '../puzzle/vec';
import { CUT } from './config';
import { FACE_DISTANCE, FACE_NORMALS, GROUP, HEXAGONS, HEX_MAP, PENTAGONS, SOLID, TURN_COUNT, faceOf } from './geometry';

export type PieceKind = 'pentagon' | 'star' | 'side' | 'edge' | 'hub';
export const PIECE_KINDS: readonly PieceKind[] = ['pentagon', 'star', 'side', 'edge', 'hub'];

export interface Shape {
  readonly kind: PieceKind;
  readonly poly: ConvexPolyhedron;
  /** Outer faces of the shape: outward normal and polygon, counter-clockwise from outside. */
  readonly stickers: readonly { readonly normal: Vec3; readonly polygon: readonly Vec3[] }[];
  /** Hexagon axes of the cut planes that bound it. */
  readonly cuts: readonly Vec3[];
}

export interface Piece {
  readonly kind: PieceKind;
  readonly shape: number;
  /** Rotation from the shape to the piece's solved place. */
  readonly home: Mat3;
  /** Hexagons (0-19) whose parts hold the piece when solved. */
  readonly caps: readonly number[];
  /** Solved face (0-31) of each of the shape's stickers. */
  readonly faces: readonly number[];
}

/** The cell lying in the parts of `caps` and no other. */
export function cellOf(caps: readonly number[], cut: number = CUT): ConvexPolyhedron | null {
  // Only cuts and faces near the cell can bound it; dropping the rest keeps the vertex search short.
  const mean = caps.reduce<Vec3>((a, h) => [a[0] + HEXAGONS[h][0], a[1] + HEXAGONS[h][1], a[2] + HEXAGONS[h][2]], [0, 0, 0]);
  const near = (n: Vec3) => !caps.length || dot(n, mean) > 0;
  const planes: Plane[] = SOLID.filter((p) => near(p.n));
  for (let h = 0; h < TURN_COUNT; h++) {
    if (caps.includes(h)) planes.push(halfSpace(scale(HEXAGONS[h], -1), -cut));
    else if (near(HEXAGONS[h])) planes.push(halfSpace(HEXAGONS[h], cut));
  }
  return polyhedronFromPlanes(planes, 1e-9);
}

/** The five hexagons around the top pentagon, in order. */
const RING = [0, 1, 2, 3, 4];

const REPRESENTATIVES: Readonly<Record<PieceKind, readonly number[]>> = {
  pentagon: RING,
  star: RING.slice(0, 4),
  side: RING.slice(0, 3),
  edge: RING.slice(0, 2),
  hub: RING.slice(0, 1),
};

export const SHAPES: readonly Shape[] = PIECE_KINDS.map((kind) => {
  const poly = cellOf(REPRESENTATIVES[kind])!;
  const stickers: { normal: Vec3; polygon: Vec3[] }[] = [];
  const cuts: Vec3[] = [];
  for (const f of poly.faces) {
    const face = FACE_NORMALS.findIndex((n, i) => dot(n, f.plane.n) > 1 - 1e-9 && Math.abs(f.plane.d - FACE_DISTANCE(i)) < 1e-9);
    if (face >= 0) stickers.push({ normal: FACE_NORMALS[face], polygon: f.verts.map((i) => poly.vertices[i]) });
    else cuts.push(f.plane.d > 0 ? f.plane.n : scale(f.plane.n, -1));
  }
  return { kind, poly, stickers, cuts };
});

export const PIECES: readonly Piece[] = PIECE_KINDS.flatMap((kind, shape) => {
  const seen = new Set<string>();
  const out: Piece[] = [];
  GROUP.forEach((home, g) => {
    const caps = REPRESENTATIVES[kind].map((h) => HEX_MAP[g][h]).sort((a, b) => a - b);
    if (seen.has(caps.join())) return;
    seen.add(caps.join());
    out.push({ kind, shape, home, caps, faces: SHAPES[shape].stickers.map((s) => faceOf(mat3Vec(home, s.normal))) });
  });
  return out;
});

export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.faces.length, 0);
/** Indices of the pieces that carry stickers. */
export const COLOURED: readonly number[] = PIECES.flatMap((p, i) => (p.faces.length ? [i] : []));

/** The solid middle, which never moves. */
export const coreCell = (): ConvexPolyhedron =>
  polyhedronFromPlanes([...HEXAGONS.map((n) => halfSpace(n, CUT)), ...PENTAGONS.map((n, i) => halfSpace(n, FACE_DISTANCE(i)))], 1e-9)!;

/** Where a solved piece sits, for messages: the parts it lies in. */
export const pieceCentroid = (i: number): Vec3 => mat3Vec(PIECES[i].home, SHAPES[PIECES[i].shape].poly.centroid);
