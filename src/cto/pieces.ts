/**
 * The pieces: every convex cell left by the 12 cut planes (±CUT_INNER, ±CUT_OUTER along the
 * 3 coordinate vertex axes) across the octahedron.
 *
 * 25 convex cells total: 24 external stickered pieces (72 stickers, 9 per face) + 1 hidden core:
 *
 *  - tip   6   4 stickers: at the six vertices (trivial Pyraminx-like tips)
 *  - hub   6   4 stickers: 4-arm centre spider in the 2nd ring around each vertex
 *  - edge 12   2 stickers: along the twelve octahedron edges
 *  - core  1   0 stickers: hidden central cube inside all six inner cuts
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, scale } from '../puzzle/vec';
import { CUT_INNER, CUT_OUTER, FACES, SOLID_HALFSPACES, VERTICES } from './geometry';

export type PieceKind = 'tip' | 'hub' | 'edge' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['tip', 'hub', 'edge', 'core'];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  tip: 6,
  hub: 6,
  edge: 12,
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
  /** Layer index (0..4 along +R, +U, +F: <-outer, [-outer,-inner], [-inner,inner], [inner,outer], >outer). */
  readonly code: readonly number[];
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  readonly rep: Vec3;
}

// Coordinate axes corresponding to R (+x), U (+y), F (+z)
const AXES: readonly Vec3[] = [VERTICES[1].dir, VERTICES[0].dir, VERTICES[2].dir];
const BOUNDS: readonly number[] = [-Infinity, -CUT_OUTER, -CUT_INNER, CUT_INNER, CUT_OUTER, Infinity];

/** Cell for a 3-axis layer code (each entry 0..4 along x, y, z), or null if empty. */
export function cellOf(code: readonly number[]): ConvexPolyhedron | null {
  const planes: Plane[] = [...SOLID_HALFSPACES];
  for (let a = 0; a < 3; a++) {
    const n = AXES[a];
    const lo = BOUNDS[code[a]];
    const hi = BOUNDS[code[a] + 1];
    if (Number.isFinite(hi)) planes.push(halfSpace(n, hi));
    if (Number.isFinite(lo)) planes.push(halfSpace(scale(n, -1), -lo));
  }
  return polyhedronFromPlanes(planes, 1e-9);
}

/** Every non-empty cell among the 5^3 = 125 layer combinations. */
export function allCells(): { code: number[]; poly: ConvexPolyhedron }[] {
  const out: { code: number[]; poly: ConvexPolyhedron }[] = [];
  for (let ix = 0; ix < 5; ix++) {
    for (let iy = 0; iy < 5; iy++) {
      for (let iz = 0; iz < 5; iz++) {
        const code = [ix, iy, iz];
        const poly = cellOf(code);
        if (poly && poly.volume > 1e-6) out.push({ code, poly });
      }
    }
  }
  return out;
}

function kindOf(code: readonly number[], stickerCount: number): PieceKind {
  if (stickerCount === 0) return 'core';
  if (stickerCount === 2) return 'edge';
  if (stickerCount === 4) {
    const isTip = code.some((c) => c === 0 || c === 4);
    return isTip ? 'tip' : 'hub';
  }
  throw new Error(`unexpected CTO cell: code=${code.join()}, stickers=${stickerCount}`);
}

function build(): Piece[] {
  const pieces = allCells().map(({ code, poly }): Piece => {
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = FACES.findIndex((g) => Math.abs(dot(g.n, f.plane.n) - 1) < 1e-9 && Math.abs(f.plane.d - 1) < 1e-9);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    const kind = kindOf(code, stickers.length);
    return { kind, code, poly, stickers, rep: poly.centroid };
  });
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.code.join().localeCompare(b.code.join()),
  );
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const SURFACE_PIECE_COUNT = PIECES.filter((p) => p.stickers.length > 0).length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
export const FACE_TRIANGLE_COUNT = FACES.length * 9;
