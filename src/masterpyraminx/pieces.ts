/**
 * The pieces: every cell the twelve cut planes (three across each vertex axis) leave of the
 * tetrahedron. All are convex. 30 pieces on the surface and 4 hidden inside, 64 stickers (16 on every
 * face):
 *
 *  - tip     4   3 stickers: beyond a vertex's first cut
 *  - axial   4   3 stickers: in one vertex's second layer
 *  - midge   6   2 stickers: the middle of an edge, in the third layer of both its ends
 *  - wing   12   2 stickers: either side of a midge, in the second layer of one end, third of the other
 *  - centre  4   1 sticker:  the middle of a face, in the third layer of three vertices
 *  - core    4   no sticker: in the third layer of one vertex only, inside the puzzle
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, scale } from '../puzzle/vec';
import { CUTS, FACES, SOLID_HALFSPACES, VERTICES } from './geometry';

export type PieceKind = 'tip' | 'axial' | 'midge' | 'wing' | 'centre' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['tip', 'axial', 'midge', 'wing', 'centre', 'core'];

export const COUNT: Readonly<Record<PieceKind, number>> = { tip: 4, axial: 4, midge: 6, wing: 12, centre: 4, core: 4 };

export interface Sticker {
  /** The face it lies on. */
  readonly face: number;
  /** Polygon on the face plane, counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Piece {
  readonly kind: PieceKind;
  /** The band the piece is in on each vertex axis. */
  readonly bands: readonly Band[];
  /** The vertices whose turning layers hold the piece, ascending. */
  readonly layers: readonly number[];
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  /** The centroid: a point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
}

/** Where a piece is along one vertex axis: 0 under all three cuts, 1 and 2 between them, 3 the tip. */
export type Band = 0 | 1 | 2 | 3;

/** The cell with those bands on the four axes, or null when it has no volume. */
export function cellOf(bands: readonly Band[]): ConvexPolyhedron | null {
  const planes: Plane[] = [...SOLID_HALFSPACES];
  bands.forEach((band, v) => {
    const n = VERTICES[v].dir;
    // band b lies between CUTS[3 - b] (below) and CUTS[2 - b] (above)
    if (band > 0) planes.push(halfSpace(scale(n, -1), -CUTS[3 - band]));
    if (band < 3) planes.push(halfSpace(n, CUTS[2 - band]));
  });
  return polyhedronFromPlanes(planes, 1e-9);
}

/** Every combination of bands that leaves a cell. */
export function allCells(): { bands: Band[]; poly: ConvexPolyhedron }[] {
  const out: { bands: Band[]; poly: ConvexPolyhedron }[] = [];
  for (let code = 0; code < 256; code++) {
    const bands = [0, 1, 2, 3].map((v) => (Math.floor(code / 4 ** v) % 4) as Band);
    const poly = cellOf(bands);
    if (poly && poly.volume > 1e-6) out.push({ bands, poly });
  }
  return out;
}

function kindOf(bands: readonly Band[]): PieceKind {
  const sorted = [...bands].sort((a, b) => b - a).join('');
  const kinds: Record<string, PieceKind> = {
    '3000': 'tip',
    '2000': 'axial',
    '1100': 'midge',
    '2100': 'wing',
    '1110': 'centre',
    '1000': 'core',
  };
  const kind = kinds[sorted];
  if (!kind) throw new Error(`no piece has the layers ${sorted}`);
  return kind;
}

function build(): Piece[] {
  const pieces = allCells().map(({ bands, poly }): Piece => {
    const layers = [0, 1, 2, 3].filter((v) => bands[v] > 0);
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = FACES.findIndex((g) => Math.abs(dot(g.n, f.plane.n) - 1) < 1e-9 && Math.abs(f.plane.d - 1) < 1e-9);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    return { kind: kindOf(bands), bands, layers, poly, stickers, rep: poly.centroid };
  });
  // Grouped by kind, in the order of PIECE_KINDS, and by vertex.
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.layers.join().localeCompare(b.layers.join()),
  );
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
