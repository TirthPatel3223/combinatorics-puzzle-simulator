/**
 * The pieces: every cell the 48 cut planes (four parallel to each face, ±CUTS along each of the six
 * axes) leave of the dodecahedron that reaches its surface. All are convex.
 *
 * 962 pieces, 1212 stickers (101 on every face):
 *
 *  - centre    12   the pentagon in the middle of a face
 *  - edge      30   2 stickers, the middle of an edge
 *  - wing1-3  180   2 stickers, 60 of each: beside a corner, between, beside a middle edge
 *  - corner    20   3 stickers
 *  - and twelve kinds of 1-sticker centre piece, 60 of each, told apart by the rows they sit in. Rows are
 *    counted from a neighbouring face's side: 0 is the rim, 1 to 3 the three narrow rows, 4 further in.
 *      t1 t2 t3         one near neighbour, in its row 1, 2 or 3 (the middle of a side)
 *      x1 x2 x3         two near neighbours, the same row from both
 *      o12 o13 o23      two near neighbours, different rows; each in two mirror-image kinds, a and b
 *
 * The pieces of one kind are one orbit of the 60 rotations: each is a copy of the kind's first piece
 * turned into place (`home`), which is what lets the renderer draw a kind in one call.
 *
 * What is left inside is exactly the smaller dodecahedron |n_f·x| < CUTS[0] (a cell is inside it when it
 * lies in neither outer layer of any axis); it is drawn as one dark core. tests/petaminx/engine.test.ts
 * proves that no other cell exists at the configured depths.
 */

import { type Plane, halfSpace, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, cross, dot, mat3Vec } from '../puzzle/vec';
import { CUTS, type Cuts } from './config';
import { FACES, GROUP, SOLID_HALFSPACES, adjacent, slabOf } from './geometry';

export const PIECE_KINDS = [
  'centre',
  't3', 't2', 't1',
  'x3', 'x2', 'x1',
  'o12a', 'o12b', 'o13a', 'o13b', 'o23a', 'o23b',
  'edge',
  'wing3', 'wing2', 'wing1',
  'corner',
] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];

export const COUNT: Readonly<Record<PieceKind, number>> = Object.fromEntries(
  PIECE_KINDS.map((k) => [k, k === 'centre' ? 12 : k === 'edge' ? 30 : k === 'corner' ? 20 : 60]),
) as Record<PieceKind, number>;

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
    for (const d of [...depths, ...[...depths].reverse().map((v) => -v)]) {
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

/** Which kind a cell is, from where it lies: rows are counted in from a neighbouring face's side. */
function classify(rep: Vec3, faces: readonly number[], depths: Cuts): PieceKind {
  const row = (g: number): number => Math.min(slabOf(rep, g, depths), 4);
  if (faces.length === 3) return 'corner';
  if (faces.length === 2) {
    const [f, g] = faces;
    // the two faces next to both, at the two ends of the edge: the row from the nearer one
    const sides = FACES.map((_, h) => h).filter((h) => h !== f && h !== g && adjacent(h, f) && adjacent(h, g));
    const near = Math.min(...sides.map(row));
    return near < 4 ? (`wing${near}` as PieceKind) : 'edge';
  }
  const f = faces[0];
  const near = FACES.map((_, g) => g).filter((g) => adjacent(f, g) && row(g) < 4);
  if (near.length === 0) return 'centre';
  if (near.length === 1) return `t${row(near[0])}` as PieceKind;
  const [a, b] = near;
  if (row(a) === row(b)) return `x${row(a)}` as PieceKind;
  // which of the two, going round the face, is the one in the lower row
  const first = row(a) < row(b) ? a : b;
  const second = first === a ? b : a;
  const side = dot(cross(FACES[first].n, FACES[second].n), FACES[f].n) > 0 ? 'a' : 'b';
  return `o${row(first)}${row(second)}${side}` as PieceKind;
}

/** The pieces for any depths (the photo fit tries others); PIECES uses the configured ones. */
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

export interface Kind {
  readonly kind: PieceKind;
  /** Indices into PIECES, the first of which the others are copies of. */
  readonly pieces: readonly number[];
  /** For each of them, the rotation (index into GROUP) that carries the first onto it. */
  readonly home: readonly number[];
}

export const KINDS: readonly Kind[] = PIECE_KINDS.map((kind): Kind => {
  const pieces = PIECES.map((_, i) => i).filter((i) => PIECES[i].kind === kind);
  const from = PIECES[pieces[0]].rep;
  const turned = GROUP.map((m) => mat3Vec(m, from));
  const home = pieces.map((i) => {
    const to = PIECES[i].rep;
    const g = turned.findIndex((p) => Math.hypot(p[0] - to[0], p[1] - to[1], p[2] - to[2]) < 1e-6);
    if (g < 0) throw new Error(`piece ${i} is not a turned copy of the first ${kind}`);
    return g;
  });
  return { kind, pieces, home };
});
