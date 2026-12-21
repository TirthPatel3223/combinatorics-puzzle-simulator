/**
 * The pieces: every cell the eight cut planes (two across each vertex axis) leave of the tetrahedron.
 * All are convex. 14 pieces on the surface and a core inside, 36 stickers (9 on every face):
 *
 *  - tip     4   3 stickers: beyond a vertex's tip cut
 *  - axial   4   3 stickers: in one vertex's layer, below its tip cut
 *  - edge    6   2 stickers: in the layers of the two ends of an edge
 *  - core    1   no sticker: in no layer
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, scale } from '../puzzle/vec';
import { FACES, LAYER_CUT, SOLID_HALFSPACES, TIP_CUT, VERTICES } from './geometry';

export type PieceKind = 'tip' | 'axial' | 'edge' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['tip', 'axial', 'edge', 'core'];

export const COUNT: Readonly<Record<PieceKind, number>> = { tip: 4, axial: 4, edge: 6, core: 1 };

export interface Sticker {
  /** The face it lies on. */
  readonly face: number;
  /** Polygon on the face plane, counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Piece {
  readonly kind: PieceKind;
  /** The vertices whose layers hold the piece, ascending. */
  readonly layers: readonly number[];
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  /** The centroid: a point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
}

/** Where a piece is along one vertex axis: under the layer cut, between the cuts, or beyond the tip cut. */
export type Band = 0 | 1 | 2;

/** The cell with those bands on the four axes, or null when it has no volume. */
export function cellOf(bands: readonly Band[]): ConvexPolyhedron | null {
  const planes: Plane[] = [...SOLID_HALFSPACES];
  bands.forEach((band, v) => {
    const n = VERTICES[v].dir;
    const beyond = (d: number) => halfSpace(scale(n, -1), -d);
    if (band === 0) planes.push(halfSpace(n, LAYER_CUT));
    else if (band === 1) planes.push(beyond(LAYER_CUT), halfSpace(n, TIP_CUT));
    else planes.push(beyond(TIP_CUT));
  });
  return polyhedronFromPlanes(planes, 1e-9);
}

/** Every combination of bands that leaves a cell. */
export function allCells(): { bands: Band[]; poly: ConvexPolyhedron }[] {
  const out: { bands: Band[]; poly: ConvexPolyhedron }[] = [];
  for (let code = 0; code < 81; code++) {
    const bands = [0, 1, 2, 3].map((v) => (Math.floor(code / 3 ** v) % 3) as Band);
    const poly = cellOf(bands);
    if (poly) out.push({ bands, poly });
  }
  return out;
}

function build(): Piece[] {
  const pieces = allCells().map(({ bands, poly }): Piece => {
    const layers = [0, 1, 2, 3].filter((v) => bands[v] > 0);
    const kind: PieceKind =
      layers.length === 0 ? 'core' : layers.length === 2 ? 'edge' : bands[layers[0]] === 2 ? 'tip' : 'axial';
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = FACES.findIndex((g) => Math.abs(dot(g.n, f.plane.n) - 1) < 1e-9 && Math.abs(f.plane.d - 1) < 1e-9);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    return { kind, layers, poly, stickers, rep: poly.centroid };
  });
  // Grouped by kind, in the order of PIECE_KINDS, and by vertex.
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.layers.join().localeCompare(b.layers.join()),
  );
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
