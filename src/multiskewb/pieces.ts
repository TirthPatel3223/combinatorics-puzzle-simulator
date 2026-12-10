/**
 * The pieces. A piece is named by the set of corners whose turn carries it, so the whole puzzle is
 * the arrangement of the eight corner cuts:
 *
 *  corners  piece               count  shows
 *  0        core                1      the middle square of the ball under each window
 *  1        ball corner         8      3 stickers on the ball
 *  2        edge                12     2 small triangles on the shell and 2 stickers on the ball
 *  3        x-centre (a bar)    24     1 sticker on the shell
 *  4        centre (a frame)    6      1 sticker on the shell, with the window
 *  4        corner              8      3 stickers on the shell
 *
 * The first three make up the ball (a shallow corner-turning cube, the "inner Dino" with its corners
 * and centres); the last four make up the shell (a Master Skewb). The edges belong to both.
 */

import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import { FACE_IDS, type FaceId } from './config';
import { CORNERS, FACE_NORMAL, cornerAt, faceOfNormal } from './geometry';

export type PieceKind = 'core' | 'ballCorner' | 'edge' | 'bar' | 'centre' | 'corner';
export const PIECE_KINDS: readonly PieceKind[] = ['core', 'ballCorner', 'edge', 'bar', 'centre', 'corner'];

/** Where a sticker is: flat on the cube's surface, or on the inner ball under a window. */
export type Layer = 'shell' | 'ball';

export interface StickerSlot {
  readonly face: FaceId;
  readonly layer: Layer;
}

export interface Shape {
  readonly kind: PieceKind;
  /** The corners (own frame) whose turns carry it. */
  readonly caps: readonly number[];
  readonly stickers: readonly StickerSlot[];
}

const c = (name: string): number => CORNERS.findIndex((corner) => corner.name === name);
const on = (layer: Layer, ...faces: FaceId[]): StickerSlot[] => faces.map((face) => ({ face, layer }));

/**
 * Own frames: corner and ball corner are UFR; the edge lies where U meets F; the bar is on the front,
 * towards UFR; the centre is on the front.
 */
export const SHAPES: Readonly<Record<PieceKind, Shape>> = {
  core: { kind: 'core', caps: [], stickers: on('ball', ...FACE_IDS) },
  ballCorner: { kind: 'ballCorner', caps: [c('UFR')], stickers: on('ball', 'U', 'F', 'R') },
  edge: {
    kind: 'edge',
    caps: [c('UFR'), c('UFL')],
    stickers: [...on('shell', 'U', 'F'), ...on('ball', 'U', 'F')],
  },
  bar: { kind: 'bar', caps: [c('UFR'), c('UFL'), c('DFR')], stickers: on('shell', 'F') },
  centre: { kind: 'centre', caps: [c('UFR'), c('UFL'), c('DFR'), c('DFL')], stickers: on('shell', 'F') },
  corner: { kind: 'corner', caps: [c('UFR'), c('UFL'), c('UBR'), c('DFR')], stickers: on('shell', 'U', 'F', 'R') },
};

/** How many pieces of each kind there are. */
export const COUNT: Readonly<Record<PieceKind, number>> = {
  core: 1,
  ballCorner: 8,
  edge: 12,
  bar: 24,
  centre: 6,
  corner: 8,
};

export interface Piece {
  readonly kind: PieceKind;
  /** Solved placement of the shape: x -> rot x. */
  readonly rot: Mat3;
  /** The corners whose turns carry it when solved, ascending. */
  readonly caps: readonly number[];
  /** Faces its stickers are on when solved (and so their colours), in the order of its shape's. */
  readonly colors: readonly FaceId[];
}

const matFromColumns = (a: Vec3, b: Vec3, d: Vec3): Mat3 => [
  a[0], b[0], d[0],
  a[1], b[1], d[1],
  a[2], b[2], d[2],
];

/** The 24 rotations of the cube. */
export const CUBE_ROTATIONS: readonly Mat3[] = (() => {
  const units: Vec3[] = FACE_IDS.map((f) => FACE_NORMAL[f]);
  const out: Mat3[] = [];
  for (const x of units) {
    for (const y of units) {
      if (x[0] * y[0] + x[1] * y[1] + x[2] * y[2] !== 0) continue;
      const z: Vec3 = [x[1] * y[2] - x[2] * y[1] + 0, x[2] * y[0] - x[0] * y[2] + 0, x[0] * y[1] - x[1] * y[0] + 0];
      out.push(matFromColumns(x, y, z));
    }
  }
  return out;
})();

/** The corners `caps` are carried to by the rotation `rot`, ascending. */
export const rotatedCaps = (caps: readonly number[], rot: Mat3): number[] =>
  caps.map((k) => cornerAt(mat3Vec(rot, CORNERS[k].vertex))).sort((a, b) => a - b);

/** One piece of the kind in every place the cube's rotations can carry the shape. */
function piecesOf(kind: PieceKind): Piece[] {
  const shape = SHAPES[kind];
  const seen = new Set<string>();
  const out: Piece[] = [];
  for (const rot of CUBE_ROTATIONS) {
    const caps = rotatedCaps(shape.caps, rot);
    const key = caps.join();
    if (seen.has(key)) continue;
    seen.add(key);
    const colors = shape.stickers.map((s) => faceOfNormal(mat3Vec(rot, FACE_NORMAL[s.face])));
    out.push({ kind, rot, caps, colors });
  }
  return out;
}

export const PIECES: readonly Piece[] = PIECE_KINDS.flatMap(piecesOf);
export const PIECE_COUNT = PIECES.length;
export const CORE_PIECE = 0;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);
