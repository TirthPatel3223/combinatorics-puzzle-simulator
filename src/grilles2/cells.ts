/**
 * The pieces of the puzzle, found numerically from its cuts.
 *
 * The cuts are 6 face-slab planes (|x|, |y|, |z| = FACE_PLANE) and 16 corner spheres (a tip and a deep
 * one at each vertex). Every point of the cube lies on one side of each cut, so its signature (one bit
 * per cut) says which region it is in. A piece is a connected set of points with one signature: a cell
 * of the arrangement. Enumerating them on a grid is exact enough here: the cuts never meet at a grid
 * point, and the grid is symmetric under the cube's rotations, so a rotation maps grid points to grid
 * points exactly.
 */

import { type Mat3, type Vec3, dot, distance } from '../puzzle/vec';
import { CORNERS, FACE_NORMAL, faceOfNormal } from './geometry';
import { DEEP_RADIUS, FACE_PLANE, type FaceId, TIP_RADIUS } from './config';

/** Grid points per axis. Points sit at the centres of N³ equal cells of the cube. */
export const GRID = 72;
const H = 2 / GRID;

/** Cuts, in bit order: 6 planes (+x, −x, +y, −y, +z, −z), 8 tip spheres, 8 deep spheres. */
export const PLANE_NORMAL: readonly Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
export const CUT_COUNT = 22;
export const TIP_BIT = (c: number) => 6 + c;
export const DEEP_BIT = (c: number) => 14 + c;

/** One bit per cut: 1 when the point is on the far side (beyond the plane, or inside the sphere). */
export function signature(p: Vec3): number {
  let s = 0;
  for (let j = 0; j < 6; j++) if (dot(PLANE_NORMAL[j], p) > FACE_PLANE) s |= 1 << j;
  for (let c = 0; c < CORNERS.length; c++) {
    const d = distance(p, CORNERS[c].centre);
    if (d < TIP_RADIUS) s |= 1 << TIP_BIT(c);
    if (d < DEEP_RADIUS) s |= 1 << DEEP_BIT(c);
  }
  return s;
}

export const gridCoord = (i: number): number => -1 + (i + 0.5) * H;
export const gridPoint = (idx: number): Vec3 => {
  const k = idx % GRID;
  const j = Math.floor(idx / GRID) % GRID;
  const i = Math.floor(idx / (GRID * GRID));
  return [gridCoord(i), gridCoord(j), gridCoord(k)];
};
/** Grid index of a point on the grid, or -1 when it is not on it. */
export function gridIndex(p: Vec3): number {
  const i = Math.round((p[0] + 1) / H - 0.5);
  const j = Math.round((p[1] + 1) / H - 0.5);
  const k = Math.round((p[2] + 1) / H - 0.5);
  if (i < 0 || j < 0 || k < 0 || i >= GRID || j >= GRID || k >= GRID) return -1;
  if (distance(p, [gridCoord(i), gridCoord(j), gridCoord(k)]) > 1e-9) return -1;
  return (i * GRID + j) * GRID + k;
}

export interface Cell {
  readonly id: number;
  readonly sig: number;
  /** Grid indices of its points. */
  readonly points: Int32Array;
  /** Its point nearest the centroid, which lies inside the cell. */
  readonly rep: number;
  readonly centroid: Vec3;
  /** Cube faces it reaches, with the number of grid points on each face's outer layer. */
  readonly facePoints: Readonly<Partial<Record<FaceId, number>>>;
}

/** Cells with fewer grid points than this are slivers of the grid, not pieces. */
const MIN_POINTS = 12;

export interface Arrangement {
  readonly cells: readonly Cell[];
  /** Cells that are one piece up to a rotation: `rep` is solved in place, the others are its images. */
  readonly orbits: readonly { readonly rep: number; readonly images: readonly { readonly cell: number; readonly rot: Mat3 }[] }[];
  /** Grid points dropped as slivers. */
  readonly slivers: number;
}

/** The 24 rotations of the cube (signed permutation matrices with determinant +1). */
export const ROTATIONS: readonly Mat3[] = (() => {
  const out: Mat3[] = [];
  const perms = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  for (const p of perms) {
    for (let s = 0; s < 8; s++) {
      const sg = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1];
      const m: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let r = 0; r < 3; r++) m[r * 3 + p[r]] = sg[r];
      const det =
        m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
      if (det > 0) out.push(m as unknown as Mat3);
    }
  }
  return out;
})();

/** Enumerate the cells of the arrangement and group them into orbits under the cube's rotations. */
export function buildArrangement(): Arrangement {
  const n = GRID ** 3;
  const sigs = new Int32Array(n);
  for (let idx = 0; idx < n; idx++) sigs[idx] = signature(gridPoint(idx));

  const label = new Int32Array(n).fill(-1);
  const raw: { sig: number; points: number[] }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < n; start++) {
    if (label[start] >= 0) continue;
    const id = raw.length;
    const sig = sigs[start];
    const points: number[] = [];
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const idx = stack.pop()!;
      points.push(idx);
      const i = Math.floor(idx / (GRID * GRID));
      const j = Math.floor(idx / GRID) % GRID;
      const k = idx % GRID;
      const nb: number[] = [];
      if (i > 0) nb.push(idx - GRID * GRID);
      if (i < GRID - 1) nb.push(idx + GRID * GRID);
      if (j > 0) nb.push(idx - GRID);
      if (j < GRID - 1) nb.push(idx + GRID);
      if (k > 0) nb.push(idx - 1);
      if (k < GRID - 1) nb.push(idx + 1);
      for (const q of nb) {
        if (label[q] < 0 && sigs[q] === sig) {
          label[q] = id;
          stack.push(q);
        }
      }
    }
    raw.push({ sig, points });
  }

  let slivers = 0;
  const kept = raw.filter((c) => {
    if (c.points.length < MIN_POINTS) {
      slivers += c.points.length;
      return false;
    }
    return true;
  });

  const faces = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
  const cells: Cell[] = kept.map((c, id) => {
    const pts = Int32Array.from(c.points);
    let cx = 0;
    let cy = 0;
    let cz = 0;
    const facePoints: Partial<Record<FaceId, number>> = {};
    for (const idx of pts) {
      const p = gridPoint(idx);
      cx += p[0];
      cy += p[1];
      cz += p[2];
      for (const f of faces) {
        if (dot(FACE_NORMAL[f], p) > 1 - 0.75 * H) facePoints[f] = (facePoints[f] ?? 0) + 1;
      }
    }
    const centroid: Vec3 = [cx / pts.length, cy / pts.length, cz / pts.length];
    let rep = pts[0];
    let best = Infinity;
    for (const idx of pts) {
      const d = distance(gridPoint(idx), centroid);
      if (d < best) {
        best = d;
        rep = idx;
      }
    }
    return { id, sig: c.sig, points: pts, rep, centroid, facePoints };
  });

  const bySig = new Map<number, Cell[]>();
  for (const c of cells) bySig.set(c.sig, [...(bySig.get(c.sig) ?? []), c]);
  const cellOfGrid = new Int32Array(n).fill(-1);
  for (const c of cells) for (const idx of c.points) cellOfGrid[idx] = c.id;

  const assigned = new Set<number>();
  const orbits: Arrangement['orbits'][number][] = [];
  for (const c of cells) {
    if (assigned.has(c.id)) continue;
    const images: { cell: number; rot: Mat3 }[] = [];
    for (const rot of ROTATIONS) {
      const q = gridIndex(applyRot(rot, gridPoint(c.rep)));
      if (q < 0) continue;
      const target = cellOfGrid[q];
      if (target < 0 || assigned.has(target)) continue;
      if (cells[target].sig !== signature(gridPoint(q))) continue;
      assigned.add(target);
      images.push({ cell: target, rot });
    }
    orbits.push({ rep: c.id, images });
  }
  return { cells, orbits, slivers };
}

function applyRot(m: Mat3, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
    m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
    m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
  ];
}

/** The face a cell's outer-layer point lies on, for the face list of a shape. */
export const cellFaces = (c: Cell): FaceId[] => Object.keys(c.facePoints) as FaceId[];

/** Colour of a sticker in the solved puzzle, from the face it sits on after a placement. */
export const solvedFace = (rot: Mat3, shapeFace: FaceId): FaceId => {
  const n = FACE_NORMAL[shapeFace];
  return faceOfNormal(applyRot(rot, n));
};
