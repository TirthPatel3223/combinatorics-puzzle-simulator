/**
 * The pieces: every cell the twelve cut planes (±CUT along each of the six axes) leave of the
 * dodecahedron that reaches its surface. All are convex; the hollow is taken out of them only in the
 * meshes (render/meshes.ts), where a sphere stays a sphere under every turn.
 *
 * 122 pieces, 192 stickers with the caps in (16 on every face), 180 without:
 *
 *  - centre    12   the pentagon in the middle of a face; a frame round the hole, stickered only on a cap
 *  - xcentre   60   1 sticker, between the centre and a corner
 *  - edge      30   2 stickers, the triangles either side of the middle of an edge
 *  - corner    20   3 stickers, the small tips at a vertex
 *
 * The cells that never reach the surface (63 of them) lie inside the hollow, where the real puzzle has
 * no plastic.
 */

import { type Plane, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot } from '../puzzle/vec';
import { CUT } from './config';
import { FACES, SOLID_HALFSPACES } from './geometry';

export type PieceKind = 'centre' | 'xcentre' | 'edge' | 'corner';
export const PIECE_KINDS: readonly PieceKind[] = ['centre', 'xcentre', 'edge', 'corner'];
export const COUNT: Readonly<Record<PieceKind, number>> = { centre: 12, xcentre: 60, edge: 30, corner: 20 };

export interface Sticker {
  /** The face it lies on. */
  readonly face: number;
  /** Polygon on the face plane, counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Piece {
  readonly kind: PieceKind;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  /** The centroid: a point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
}

/** Is the plane one of the solid's twelve faces? Returns its index or -1. */
export const outerFace = (p: Plane): number =>
  Math.abs(p.d - 1) < 1e-9 ? FACES.findIndex((f) => Math.abs(dot(f.n, p.n) - 1) < 1e-9) : -1;

/** The six axes: U F R BR BL L (their opposites are D B DBL DL DR DBR). */
const AXES = [0, 1, 2, 3, 4, 5];

/** Every cell of the arrangement, by splitting the solid by one plane after another. */
export function cells(cut: number = CUT): ConvexPolyhedron[] {
  let list: ConvexPolyhedron[] = [polyhedronFromPlanes(SOLID_HALFSPACES)!];
  for (const a of AXES) {
    const n = FACES[a].n;
    for (const d of [cut, -cut]) {
      const plane = halfSpace(n, d);
      const flip = halfSpace([-n[0], -n[1], -n[2]], -d);
      const next: ConvexPolyhedron[] = [];
      for (const c of list) {
        const s = c.vertices.map((v) => signedDistance(plane, v));
        if (Math.min(...s) > -1e-9 || Math.max(...s) < 1e-9) {
          next.push(c);
          continue;
        }
        const own = c.faces.map((f) => f.plane);
        for (const h of [plane, flip]) {
          const part = polyhedronFromPlanes([...own, h], 1e-9);
          if (part) next.push(part);
        }
      }
      list = next;
    }
  }
  return list;
}

/** Does a cell reach the surface of the solid? */
export const reachesSurface = (c: ConvexPolyhedron): boolean => c.faces.some((f) => outerFace(f.plane) >= 0);

export function buildPieces(cut: number = CUT): Piece[] {
  const pieces: Piece[] = [];
  for (const poly of cells(cut).filter(reachesSurface)) {
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = outerFace(f.plane);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    stickers.sort((a, b) => a.face - b.face);
    // A piece with one sticker is a centre when it sits straight over its face's middle.
    const n = FACES[stickers[0].face].n;
    const c = poly.centroid;
    const straight = dot(n, c) / Math.hypot(...c) > 1 - 1e-6;
    const kind: PieceKind = stickers.length === 3 ? 'corner' : stickers.length === 2 ? 'edge' : straight ? 'centre' : 'xcentre';
    pieces.push({ kind, poly, stickers, rep: c });
  }
  // Grouped by kind, in the order of PIECE_KINDS, then by first sticker face.
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.stickers[0].face - b.stickers[0].face,
  );
}

export const PIECES: readonly Piece[] = buildPieces();
export const PIECE_COUNT = PIECES.length;
/** Stickers with the twelve caps in. */
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
/** Stickers of the void puzzle as sold: the open centres have none. */
export const OPEN_STICKER_COUNT = STICKER_COUNT - COUNT.centre;
