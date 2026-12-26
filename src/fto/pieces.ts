/**
 * The pieces: every convex cell left by the eight cut planes n_f·x = CUT_DEPTH across the
 * octahedron. 42 external pieces (72 stickers, 9 per face) and 9 hidden internal pieces:
 *
 *  - corner   6   4 stickers: at the six vertices (inside 4 face layers)
 *  - edge    12   2 stickers: along the twelve edges (inside 2 face layers)
 *  - centre  24   1 sticker:  three per face, split into two 12-piece orbits (inside 3 face layers)
 *  - cap      8   0 stickers: hidden under each face centre (inside 1 face layer)
 *  - core     1   0 stickers: central octahedron inside all eight cuts
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, scale } from '../puzzle/vec';
import { CUT_DEPTH } from './config';
import { FACES, FACE_COUNT, SOLID_HALFSPACES } from './geometry';

export type PieceKind = 'corner' | 'edge' | 'centre' | 'cap' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'edge', 'centre', 'cap', 'core'];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  corner: 6,
  edge: 12,
  centre: 24,
  cap: 8,
  core: 1,
};

export interface Sticker {
  /** Face index 0..7. */
  readonly face: number;
  /** Polygon on the face plane, counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Piece {
  readonly kind: PieceKind;
  /** True for each face axis whose outer layer (n_f·x > CUT_DEPTH) holds this piece. */
  readonly layers: readonly number[];
  /** For centre pieces, which tetrahedral orbit (0 or 1) their sticker belongs to. */
  readonly orbit: 0 | 1 | null;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  readonly rep: Vec3;
}

/** Cell with outer-layer membership `inside[f]` for each of the 8 faces, or null if empty. */
export function cellOf(inside: readonly boolean[]): ConvexPolyhedron | null {
  const planes: Plane[] = [...SOLID_HALFSPACES];
  for (let f = 0; f < FACE_COUNT; f++) {
    const n = FACES[f].n;
    // inside: n·x >= CUT_DEPTH  -> (-n)·x <= -CUT_DEPTH
    // outside: n·x <= CUT_DEPTH -> n·x <= CUT_DEPTH
    planes.push(inside[f] ? halfSpace(scale(n, -1), -CUT_DEPTH) : halfSpace(n, CUT_DEPTH));
  }
  return polyhedronFromPlanes(planes, 1e-9);
}

/** Every non-empty cell among the 2^8 sign combinations of the 8 cuts. */
export function allCells(): { inside: boolean[]; poly: ConvexPolyhedron }[] {
  const out: { inside: boolean[]; poly: ConvexPolyhedron }[] = [];
  for (let code = 0; code < 256; code++) {
    const inside = Array.from({ length: FACE_COUNT }, (_, f) => ((code >> f) & 1) === 1);
    const poly = cellOf(inside);
    if (poly && poly.volume > 1e-6) out.push({ inside, poly });
  }
  return out;
}

function kindOf(count: number): PieceKind {
  switch (count) {
    case 4:
      return 'corner';
    case 2:
      return 'edge';
    case 3:
      return 'centre';
    case 1:
      return 'cap';
    case 0:
      return 'core';
    default:
      throw new Error(`unexpected FTO cell with ${count} layers`);
  }
}

function build(): Piece[] {
  const pieces = allCells().map(({ inside, poly }): Piece => {
    const layers = Array.from({ length: FACE_COUNT }, (_, f) => f).filter((f) => inside[f]);
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = FACES.findIndex((g) => Math.abs(dot(g.n, f.plane.n) - 1) < 1e-9 && Math.abs(f.plane.d - 1) < 1e-9);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    const kind = kindOf(layers.length);
    const orbit = kind === 'centre' ? FACES[stickers[0].face].orbit : null;
    return { kind, layers, orbit, poly, stickers, rep: poly.centroid };
  });
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.layers.join().localeCompare(b.layers.join()),
  );
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const SURFACE_PIECE_COUNT = PIECES.filter((p) => p.stickers.length > 0).length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
