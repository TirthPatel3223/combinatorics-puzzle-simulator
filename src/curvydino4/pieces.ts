/**
 * The pieces: 130 that move, and the core with the twelve face centres.
 *
 *   corner  20  3 stickers  the outer layer of its corner
 *   wing    60  2 stickers  the outer layer of one corner and the inner layer of the next; two on every edge
 *   edge    30  2 stickers  the inner layers of both ends of an edge; its two quadrilaterals join under the edge
 *   star    20  3 stickers  the inner layer of one corner only; its three rectangles join under the corner piece
 *   core     1  12 stickers no layer; the pentagon in the middle of every face
 *
 * That is what the two spheres cut the solid into (checked in tests/curvydino4/engine.test.ts), and the
 * museum's list for this puzzle agrees: two kinds of corner, one edge, one wing and the core.
 */

import { INNER_RADIUS, OUTER_RADIUS } from './config';
import { AXES, AXIS_FACES, EDGE_NEIGHBOURS, FACE_NORMAL } from './geometry';

export type PieceKind = 'corner' | 'wing' | 'edge' | 'star' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'wing', 'edge', 'star', 'core'];

export interface Piece {
  readonly kind: PieceKind;
  /** The corner whose outer layer holds it, if any. */
  readonly outer: readonly number[];
  /** The corners whose inner layer holds it. */
  readonly inner: readonly number[];
  /** Faces carrying its stickers. */
  readonly faces: readonly number[];
}

const shared = (a: number, b: number): number[] => AXIS_FACES[a].filter((f) => AXIS_FACES[b].includes(f));

export const PIECES: readonly Piece[] = [
  ...AXES.map((_, a): Piece => ({ kind: 'corner', outer: [a], inner: [], faces: AXIS_FACES[a] })),
  ...AXES.flatMap((_, a) => EDGE_NEIGHBOURS[a].map((b): Piece => ({ kind: 'wing', outer: [a], inner: [b], faces: shared(a, b) }))),
  ...AXES.flatMap((_, a) =>
    EDGE_NEIGHBOURS[a].filter((b) => b > a).map((b): Piece => ({ kind: 'edge', outer: [], inner: [a, b], faces: shared(a, b) })),
  ),
  ...AXES.map((_, a): Piece => ({ kind: 'star', outer: [], inner: [a], faces: AXIS_FACES[a] })),
  { kind: 'core', outer: [], inner: [], faces: FACE_NORMAL.map((_, f) => f) },
];
export const PIECE_COUNT = PIECES.length;
export const MOVING_COUNT = PIECE_COUNT - 1;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.faces.length, 0);
export const COUNT = Object.fromEntries(PIECE_KINDS.map((k) => [k, PIECES.filter((p) => p.kind === k).length])) as Readonly<Record<PieceKind, number>>;

/** The first piece of every kind: the one whose shape is built. */
export const PROTOTYPES = Object.fromEntries(PIECE_KINDS.map((k) => [k, PIECES.find((p) => p.kind === k)!])) as Readonly<Record<PieceKind, Piece>>;

/** One of the spheres that bound a piece. */
export interface Cut {
  readonly axis: number;
  readonly radius: number;
  /** The piece is inside this sphere. */
  readonly inside: boolean;
}

/** The spheres that bound a piece; those that come nowhere near it are left out. */
export function cutsOf(p: Piece): Cut[] {
  const own = [...p.outer, ...p.inner];
  const near = p.kind === 'core' ? AXES.map((_, i) => i) : own.flatMap((a) => EDGE_NEIGHBOURS[a]);
  return [
    ...p.outer.map((axis) => ({ axis, radius: OUTER_RADIUS, inside: true })),
    ...p.inner.map((axis) => ({ axis, radius: INNER_RADIUS, inside: true })),
    // The outer spheres of two joined corners only touch, so a wing needs no cut against its second corner's.
    ...(p.outer.length ? [] : p.inner.map((axis) => ({ axis, radius: OUTER_RADIUS, inside: false }))),
    ...[...new Set(near)].filter((a) => !own.includes(a)).map((axis) => ({ axis, radius: INNER_RADIUS, inside: false })),
  ];
}
