/**
 * The pieces: every cell the 36 cut planes (three parallel to each face, ±CUTS along each of the six
 * axes) leave of the dodecahedron that reaches its surface. All are convex.
 *
 * 542 pieces, 732 stickers (61 on every face):
 *
 *  - centre     12   the pentagon in the middle of a face
 *  - edge       30   2 stickers, the middle of an edge
 *  - midwing    60   2 stickers, beside a middle edge
 *  - wing       60   2 stickers, beside a corner
 *  - corner     20   3 stickers
 *  - and six kinds of 1-sticker centre piece, 60 of each, told apart by the rows they sit in: counted
 *    from a neighbouring face's side, row 1 is the second from the rim and row 2 the third.
 *      xouter  rows (1, 1)     xinner  rows (2, 2)
 *      louter  rows (1, -)     inner   rows (2, -)   (the middle of a side, one near neighbour)
 *      obliqueA rows (1, 2)    obliqueB rows (2, 1)  (mirror images: no turn carries one to the other)
 *
 * What is left inside is exactly the smaller dodecahedron |n_f·x| < CUTS[0] (a cell is inside it when it
 * lies in neither outer layer of any axis); it is drawn as one dark core. tests/teraminx/engine.test.ts
 * proves that no other cell exists at the configured depths.
 */

import { type Plane, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, cross, dot } from '../puzzle/vec';
import { CUTS, type Cuts } from './config';
import { FACES, SOLID_HALFSPACES, adjacent, slabOf } from './geometry';

export type PieceKind =
  | 'centre'
  | 'xinner'
  | 'tinner'
  | 'obliqueA'
  | 'obliqueB'
  | 'xouter'
  | 'touter'
  | 'edge'
  | 'midwing'
  | 'wing'
  | 'corner';
export const PIECE_KINDS: readonly PieceKind[] = [
  'centre', 'xinner', 'tinner', 'obliqueA', 'obliqueB', 'xouter', 'touter', 'edge', 'midwing', 'wing', 'corner',
];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  centre: 12,
  xinner: 60,
  tinner: 60,
  obliqueA: 60,
  obliqueB: 60,
  xouter: 60,
  touter: 60,
  edge: 30,
  midwing: 60,
  wing: 60,
  corner: 20,
};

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
export function cells(depths: Cuts = CUTS, surfaceOnly = true): ConvexPolyhedron[] {
  let list: ConvexPolyhedron[] = [polyhedronFromPlanes(SOLID_HALFSPACES)!];
  const touches = (c: ConvexPolyhedron) => c.faces.some((f) => outerFace(f.plane) >= 0);
  for (const a of AXES) {
    const n = FACES[a].n;
    for (const d of [depths[0], depths[1], depths[2], -depths[2], -depths[1], -depths[0]]) {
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

/** Rows counted in from face g's side: 0 the rim row, 1 the second, 2 the third, 3 further in. */
function classify(rep: Vec3, faces: readonly number[], depths: Cuts): PieceKind {
  const row = (g: number): number => Math.min(slabOf(rep, g, depths), 3);
  if (faces.length === 3) return 'corner';
  if (faces.length === 2) {
    const [f, g] = faces;
    // the two faces next to both, at the two ends of the edge: the row from the nearer one
    const sides = FACES.map((_, h) => h).filter((h) => h !== f && h !== g && adjacent(h, f) && adjacent(h, g));
    const near = Math.min(...sides.map(row));
    return near === 1 ? 'wing' : near === 2 ? 'midwing' : 'edge';
  }
  const f = faces[0];
  const near = FACES.map((_, g) => g).filter((g) => adjacent(f, g) && row(g) < 3);
  if (near.length === 0) return 'centre';
  if (near.length === 1) return row(near[0]) === 1 ? 'touter' : 'tinner';
  const [a, b] = near;
  if (row(a) === row(b)) return row(a) === 1 ? 'xouter' : 'xinner';
  // which of the two, going round the face, is the one in row 1
  const first = row(a) === 1 ? a : b;
  const second = first === a ? b : a;
  return dot(cross(FACES[first].n, FACES[second].n), FACES[f].n) > 0 ? 'obliqueA' : 'obliqueB';
}

/** The pieces for any depths (the photo fit tries many); PIECES uses the configured ones. */
export function buildPieces(depths: Cuts = CUTS): Piece[] {
  const pieces: Piece[] = [];
  for (const poly of cells(depths)) {
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = outerFace(f.plane);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    stickers.sort((a, b) => a.face - b.face);
    const kind = classify(poly.centroid, stickers.map((s) => s.face), depths);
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

