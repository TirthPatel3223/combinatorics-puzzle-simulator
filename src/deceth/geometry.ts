import { type Plane, complement, halfSpace } from '../puzzle/planes';
import { type Vec3, add, normalize } from '../puzzle/vec';
import { CUT } from './config';

/**
 * Coordinates: x = R, y = U, z = F; the cube is [-1,1]^3.
 *
 * The DeCETH (Deeper Cut Edge Turning Hexahedron, designed by Grégoire Pfennig) has 12 turning
 * axes through the edge midpoints. Each is cut by one flat plane, e·x = CUT, where e is the edge
 * midpoint. The "cap" beyond the plane turns; the opposite edge's cap is disjoint from it, and the
 * band between the two planes is the "middle slice".
 */

export type CubeFace = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACES: readonly CubeFace[] = ['U', 'D', 'F', 'B', 'R', 'L'];
export const FACE_NORMAL: Readonly<Record<CubeFace, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

/** Edges (grips) in UI order: top layer, equator, bottom layer. */
export const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;
export type EdgeName = (typeof EDGES)[number];

/** Edge midpoint, with components 0 and ±1: the click handle and the un-normalised cut normal. */
export const EDGE_HANDLE: Readonly<Record<EdgeName, Vec3>> = Object.fromEntries(
  EDGES.map((e) => [e, add(FACE_NORMAL[e[0] as CubeFace], FACE_NORMAL[e[1] as CubeFace])]),
) as Record<EdgeName, Vec3>;

/** Unit turning axis of each edge. */
export const EDGE_AXIS: Readonly<Record<EdgeName, Vec3>> = Object.fromEntries(
  EDGES.map((e) => [e, normalize(EDGE_HANDLE[e])]),
) as Record<EdgeName, Vec3>;

/** The edge on the far side of the cube: its cap never overlaps this one, so the two commute. */
export const OPPOSITE: Readonly<Record<EdgeName, EdgeName>> = Object.fromEntries(
  EDGES.map((e) => {
    const a = EDGE_HANDLE[e];
    return [e, EDGES.find((f) => EDGE_HANDLE[f].every((v, i) => v === -a[i]))!];
  }),
) as Record<EdgeName, EdgeName>;

/** Half-space "not beyond the cut" of an edge: e·x <= CUT. */
export const cutPlane = (e: EdgeName): Plane => halfSpace(EDGE_HANDLE[e], CUT);

/** Half-space "beyond the cut", i.e. in the edge's cap. */
export const capSide = (e: EdgeName): Plane => complement(cutPlane(e));

export const CUBE_PLANES: readonly Plane[] = FACES.map((f) => halfSpace(FACE_NORMAL[f], 1));

/** Face name of an axis-aligned unit vector, or null. */
export function faceOf(n: Vec3, eps = 1e-6): CubeFace | null {
  for (const f of FACES) {
    const m = FACE_NORMAL[f];
    if (Math.abs(m[0] - n[0]) < eps && Math.abs(m[1] - n[1]) < eps && Math.abs(m[2] - n[2]) < eps) return f;
  }
  return null;
}
