/**
 * The pieces: every convex cell left by the 12 cut planes (n_f·x = 1/2 for all 8 faces plus
 * n_a·x = 0 on the 4 opposite-face axes) across the octahedron.
 *
 * 124 convex cells total: 86 external stickered pieces (128 stickers, 16 per face) and 38 hidden
 * internal cells:
 *
 *  - corner      6   4 stickers: at the six vertices
 *  - edge       24   2 stickers: two per edge (split into two 12-piece chiral orbits)
 *  - tipCentre  24   1 sticker:  three per face next to corners (two 12-piece tetrahedral orbits)
 *  - wingCentre 24   1 sticker:  three per face flanking the centre (two 12-piece tetrahedral orbits)
 *  - midCentre   8   1 sticker:  one in the middle of each face (two 4-piece tetrahedral orbits)
 *  - core       38   0 stickers: hidden internal blocks and core cells
 */

import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, cross, dot, scale } from '../puzzle/vec';
import { CUT_DEPTH } from './config';
import { FACES, FACE_COUNT, SOLID_HALFSPACES } from './geometry';

export type PieceKind = 'corner' | 'edge' | 'tipCentre' | 'wingCentre' | 'midCentre' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = [
  'corner',
  'edge',
  'tipCentre',
  'wingCentre',
  'midCentre',
  'core',
];

export const COUNT: Readonly<Record<PieceKind, number>> = {
  corner: 6,
  edge: 24,
  tipCentre: 24,
  wingCentre: 24,
  midCentre: 8,
  core: 38,
};

export interface Sticker {
  /** Face index 0..7. */
  readonly face: number;
  /** Polygon on the face plane, counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Piece {
  readonly kind: PieceKind;
  /** Layer index (0..3: >d, [0,d], [-d,0], <-d) along each of the 4 axes (U, F, R, L). */
  readonly code: readonly number[];
  /** Orbit index (0 or 1) for edges (chiral edge half) and centres (tetrahedral face orbit). */
  readonly orbit: 0 | 1 | null;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  readonly rep: Vec3;
}

const AXES = [0, 1, 2, 3] as const;

/** Cell for a 4-axis layer code (each entry 0..3 along U, F, R, L), or null if empty. */
export function cellOf(code: readonly number[]): ConvexPolyhedron | null {
  const planes: Plane[] = [...SOLID_HALFSPACES];
  for (let a = 0; a < AXES.length; a++) {
    const n = FACES[AXES[a]].n;
    const lay = code[a];
    if (lay === 0) {
      // CUT_DEPTH <= n·x <= 1
      planes.push(halfSpace(scale(n, -1), -CUT_DEPTH));
    } else if (lay === 1) {
      // 0 <= n·x <= CUT_DEPTH
      planes.push(halfSpace(n, CUT_DEPTH), halfSpace(scale(n, -1), 0));
    } else if (lay === 2) {
      // -CUT_DEPTH <= n·x <= 0
      planes.push(halfSpace(n, 0), halfSpace(scale(n, -1), CUT_DEPTH));
    } else {
      // -1 <= n·x <= -CUT_DEPTH
      planes.push(halfSpace(n, -CUT_DEPTH));
    }
  }
  return polyhedronFromPlanes(planes, 1e-9);
}

/** Every non-empty cell among the 4^4 = 256 layer combinations of the 4 axes. */
export function allCells(): { code: number[]; poly: ConvexPolyhedron }[] {
  const out: { code: number[]; poly: ConvexPolyhedron }[] = [];
  for (let id = 0; id < 256; id++) {
    const code = [id & 3, (id >> 2) & 3, (id >> 4) & 3, (id >> 6) & 3];
    const poly = cellOf(code);
    if (poly && poly.volume > 1e-6) out.push({ code, poly });
  }
  return out;
}

function kindOf(stickerCount: number, code: readonly number[]): PieceKind {
  if (stickerCount === 0) return 'core';
  if (stickerCount === 4) return 'corner';
  if (stickerCount === 2) return 'edge';
  if (stickerCount === 1) {
    const outerCount = code.filter((l) => l === 0 || l === 3).length;
    if (outerCount === 3) return 'tipCentre';
    if (outerCount === 2) return 'wingCentre';
    if (outerCount === 1) return 'midCentre';
  }
  throw new Error(`unexpected Master FTO cell: stickers=${stickerCount}, code=${code.join()}`);
}

function orbitOf(kind: PieceKind, stickers: readonly Sticker[], rep: Vec3): 0 | 1 | null {
  if (kind === 'tipCentre' || kind === 'wingCentre' || kind === 'midCentre') {
    return FACES[stickers[0].face].orbit;
  }
  if (kind === 'edge') {
    // Every octahedron edge separates an orbit-0 face from an orbit-1 face, giving a group-invariant edge orientation.
    const f0 = FACES[stickers[0].face];
    const f1 = FACES[stickers[1].face];
    const a = f0.orbit === 0 ? f0 : f1;
    const b = f0.orbit === 0 ? f1 : f0;
    return dot(rep, cross(a.n, b.n)) > 0 ? 0 : 1;
  }
  return null;
}

function build(): Piece[] {
  const pieces = allCells().map(({ code, poly }): Piece => {
    const stickers: Sticker[] = [];
    for (const f of poly.faces) {
      const face = FACES.findIndex((g) => Math.abs(dot(g.n, f.plane.n) - 1) < 1e-9 && Math.abs(f.plane.d - 1) < 1e-9);
      if (face >= 0) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
    }
    const kind = kindOf(stickers.length, code);
    const orbit = orbitOf(kind, stickers, poly.centroid);
    return { kind, code, orbit, poly, stickers, rep: poly.centroid };
  });
  return pieces.sort(
    (a, b) => PIECE_KINDS.indexOf(a.kind) - PIECE_KINDS.indexOf(b.kind) || a.code.join().localeCompare(b.code.join()),
  );
}

export const PIECES: readonly Piece[] = build();
export const PIECE_COUNT = PIECES.length;
export const SURFACE_PIECE_COUNT = PIECES.filter((p) => p.stickers.length > 0).length;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.stickers.length, 0);
export const FACE_STICKER_COUNT = FACE_COUNT * 16;
