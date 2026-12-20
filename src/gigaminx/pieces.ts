/**
 * The pieces: every cell the 24 cut planes (two parallel to each face, ±CUT_OUTER and ±CUT_INNER along
 * each of the six axes) leave of the dodecahedron that reaches its surface. All are convex.
 *
 * 242 pieces, 372 stickers (31 on every face):
 *
 *  - centre    12   the pentagon in the middle of a face
 *  - tcentre   60   1 sticker, on a side of the centre pentagon (inside one neighbour's second row)
 *  - xcentre   60   1 sticker, at a corner of the centre pentagon (inside two neighbours' second rows)
 *  - edge      30   2 stickers, the middle of an edge
 *  - wing      60   2 stickers, beside a middle edge
 *  - corner    20   3 stickers
 *
 * What is left inside is exactly the smaller dodecahedron |n_f·x| < CUT_OUTER (a cell is inside it when
 * it lies in neither outer layer of any axis); it is drawn as one dark core. tests/gigaminx/engine.test.ts
 * proves that no other cell exists at the configured depths.
 */

import { type Plane, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot } from '../puzzle/vec';
import { CUT_INNER, CUT_OUTER } from './config';
import { FACES, SOLID_HALFSPACES, adjacent, slabOf } from './geometry';

export type PieceKind = 'centre' | 'tcentre' | 'xcentre' | 'edge' | 'wing' | 'corner';
export const PIECE_KINDS: readonly PieceKind[] = ['centre', 'tcentre', 'xcentre', 'edge', 'wing', 'corner'];

export const COUNT: Readonly<Record<PieceKind, number>> = { centre: 12, tcentre: 60, xcentre: 60, edge: 30, wing: 60, corner: 20 };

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

/**
 * Every cell of the arrangement, by splitting the solid by one plane after another. With `surfaceOnly`
 * (the default), cells that no longer reach the surface are dropped as soon as they appear: their
 * descendants cannot reach it either.
 */
export function cells(outer: number = CUT_OUTER, inner: number = CUT_INNER, surfaceOnly = true): ConvexPolyhedron[] {
  let list: ConvexPolyhedron[] = [polyhedronFromPlanes(SOLID_HALFSPACES)!];
  const touches = (c: ConvexPolyhedron) => c.faces.some((f) => outerFace(f.plane) >= 0);
  for (const a of AXES) {
    const n = FACES[a].n;
    for (const d of [outer, inner, -inner, -outer]) {
      const cut = halfSpace(n, d);
      const flip = halfSpace([-n[0], -n[1], -n[2]], -d);
      const next: ConvexPolyhedron[] = [];
      for (const c of list) {
        const s = c.vertices.map((v) => signedDistance(cut, v));
        if (Math.min(...s) > -1e-9 || Math.max(...s) < 1e-9) {
          next.push(c);
          continue;
        }
        const own = c.faces.map((f) => f.plane);
        for (const h of [cut, flip]) {
          const part = polyhedronFromPlanes([...own, h], 1e-9);
          if (part && (!surfaceOnly || touches(part))) next.push(part);
        }
      }
      list = next;
    }
  }
  return list;
}

/** Rows counted in from face f's side g: 0 the rim row, 1 the second row, 2 further in. */
function classify(rep: Vec3, faces: readonly number[], outer: number, inner: number): PieceKind {
  const row = (p: Vec3, g: number): number => Math.min(slabOf(p, g, outer, inner), 2);
  if (faces.length === 3) return 'corner';
  if (faces.length === 2) {
    const [f, g] = faces;
    // the two faces next to both: at least one in its second row means a wing
    const sides = FACES.map((_, h) => h).filter((h) => h !== f && h !== g && adjacent(h, f) && adjacent(h, g));
    return sides.some((h) => row(rep, h) < 2) ? 'wing' : 'edge';
  }
  const f = faces[0];
  const near = FACES.map((_, g) => g).filter((g) => adjacent(f, g) && row(rep, g) < 2).length;
  return near === 0 ? 'centre' : near === 1 ? 'tcentre' : 'xcentre';
}

/** The pieces for any pair of depths (the photo fit tries many); PIECES uses the configured ones. */
export function buildPieces(outer: number = CUT_OUTER, inner: number = CUT_INNER): Piece[] {
  const pieces: Piece[] = [];
  for (const poly of cells(outer, inner)) {
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = outerFace(f.plane);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    stickers.sort((a, b) => a.face - b.face);
    const kind = classify(poly.centroid, stickers.map((s) => s.face), outer, inner);
    pieces.push({ kind, poly, stickers, rep: poly.centroid });
  }
  // Grouped by kind, in the order of PIECE_KINDS, then by first sticker face.
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.stickers[0].face - b.stickers[0].face,
  );
}

export const PIECES: readonly Piece[] = buildPieces();
export const PIECE_COUNT = PIECES.length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);

