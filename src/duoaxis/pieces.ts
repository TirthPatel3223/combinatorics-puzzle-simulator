import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, dot, scale } from '../puzzle/vec';
import { COLOR_FACES, CUT_FACE, CUT_SPLIT, SPLIT_CENTRES, type ColorFace } from './config';
import { COLOR_NORMALS, CUBE_PLANES, MECH_AXES, toMech } from './geometry';

/**
 * Pieces of the solved puzzle. The 3×3×3 mechanism cuts divide the cube into 27 cells; the extra
 * split cuts divide every corner and edge cell (and the two centres of the 3×3×5 axis) in two:
 *
 *  - 8 corners and the 8 edges of the U and D layers are split across mechanism axis 0;
 *  - the 4 middle-layer edges are split across axes 1 and 2 in a pinwheel, so that the whole cut
 *    pattern repeats after a quarter turn about axis 0.
 */
export type DuoKind = 'corner' | 'edge' | 'centre';

/** `inner` lies between the two cuts, `outer` beyond the split cut, `whole` is an unsplit centre. */
export type DuoHalf = 'inner' | 'outer' | 'whole';

export type Cell = readonly [number, number, number];

export interface DuoSticker {
  readonly face: ColorFace;
  readonly normal: Vec3;
  /** Convex polygon on the cube surface, counter-clockwise seen from outside. */
  readonly verts: readonly Vec3[];
}

export interface DuoPiece {
  readonly id: number;
  readonly kind: DuoKind;
  readonly half: DuoHalf;
  /** Home cell of the mechanism: signs along the three mechanism axes. */
  readonly cell: Cell;
  /** Mechanism axis the piece's split cut is perpendicular to (null for whole centres). */
  readonly splitAxis: 0 | 1 | 2 | null;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly DuoSticker[];
  /** Home extent along each mechanism axis. */
  readonly lo: Vec3;
  readonly hi: Vec3;
}

/** Split axis of the four middle-layer edges, keyed by `cell.join()`. */
const MIDDLE_SPLITS: Readonly<Record<string, 1 | 2>> = {
  '0,-1,-1': 2,
  '0,1,1': 2,
  '0,-1,1': 1,
  '0,1,-1': 1,
};

export function splitAxisOf(cell: Cell): 0 | 1 | 2 | null {
  const nonzero = cell.filter((s) => s !== 0).length;
  if (nonzero === 1) {
    const axis = cell.findIndex((s) => s !== 0) as 0 | 1 | 2;
    return SPLIT_CENTRES[axis] ? axis : null;
  }
  if (cell[0] !== 0) return 0;
  return MIDDLE_SPLITS[cell.join()];
}

function cellPlanes(cell: Cell): Plane[] {
  const planes: Plane[] = [];
  cell.forEach((s, i) => {
    const m = MECH_AXES[i];
    if (s === 0) planes.push(halfSpace(m, CUT_FACE), halfSpace(scale(m, -1), CUT_FACE));
    else planes.push(halfSpace(scale(m, -s), -CUT_FACE));
  });
  return planes;
}

function stickersOf(poly: ConvexPolyhedron): DuoSticker[] {
  const out: DuoSticker[] = [];
  for (const f of poly.faces) {
    if (Math.abs(f.plane.d - 1) > 1e-6) continue;
    const face = COLOR_FACES.find((c) => dot(f.plane.n, COLOR_NORMALS[c]) > 1 - 1e-6);
    if (!face) continue;
    out.push({ face, normal: COLOR_NORMALS[face], verts: f.verts.map((i) => poly.vertices[i]) });
  }
  return out;
}

export function buildDuoPieces(): DuoPiece[] {
  const pieces: DuoPiece[] = [];
  const add = (cell: Cell, half: DuoHalf, splitAxis: 0 | 1 | 2 | null, extra: Plane[]) => {
    const poly = polyhedronFromPlanes([...CUBE_PLANES, ...cellPlanes(cell), ...extra], 1e-7);
    if (!poly) throw new Error(`Empty Duo Axis piece ${cell.join()} ${half}`);
    const lo: [number, number, number] = [Infinity, Infinity, Infinity];
    const hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const v of poly.vertices) {
      const q = toMech(v);
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], q[i]);
        hi[i] = Math.max(hi[i], q[i]);
      }
    }
    const nonzero = cell.filter((s) => s !== 0).length;
    pieces.push({
      id: pieces.length,
      kind: nonzero === 3 ? 'corner' : nonzero === 2 ? 'edge' : 'centre',
      half,
      cell,
      splitAxis,
      poly,
      stickers: stickersOf(poly),
      lo,
      hi,
    });
  };

  const signs = [-1, 0, 1];
  for (const a of signs) {
    for (const b of signs) {
      for (const c of signs) {
        const cell: Cell = [a, b, c];
        if (a === 0 && b === 0 && c === 0) continue; // the core
        const axis = splitAxisOf(cell);
        if (axis === null) {
          add(cell, 'whole', null, []);
          continue;
        }
        const m = scale(MECH_AXES[axis], cell[axis]);
        add(cell, 'inner', axis, [halfSpace(m, CUT_SPLIT)]);
        add(cell, 'outer', axis, [halfSpace(scale(m, -1), -CUT_SPLIT)]);
      }
    }
  }
  return pieces;
}

export const DUO_PIECES: readonly DuoPiece[] = buildDuoPieces();
