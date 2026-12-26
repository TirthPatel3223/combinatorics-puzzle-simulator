import { IDENTITY3, type Mat3, type Vec3, axisAngleMat3, mat3Equal, mat3Mul } from '../puzzle/vec';

const S2 = Math.SQRT2;
const S6 = Math.sqrt(6);
/** Directions of the corners. */
export const CORNER_NAMES = ['U', 'L', 'R', 'B'] as const;
export const V: readonly Vec3[] = [[0, 1, 0], [-S6 / 3, -1 / 3, S2 / 3], [S6 / 3, -1 / 3, S2 / 3], [0, -1 / 3, (-2 * S2) / 3]];
/** Faces D, R, L and F lie opposite the corners U, L, R and B. */
export const FACE_NAMES = ['D', 'R', 'L', 'F'] as const;
export const neg = (v: Vec3): Vec3 => [0 - v[0], 0 - v[1], 0 - v[2]];
export const FACE_NORMALS: readonly Vec3[] = V.map(neg);

/** The twelve rotations of a tetrahedron, the identity first. */
function tetraGroup(): Mat3[] {
  const all: Mat3[] = [IDENTITY3];
  const turns = [axisAngleMat3(V[0], (2 * Math.PI) / 3), axisAngleMat3(V[1], (2 * Math.PI) / 3)];
  for (let i = 0; i < all.length; i++) {
    for (const t of turns) {
      const m = mat3Mul(t, all[i]);
      if (!all.some((e) => mat3Equal(e, m))) all.push(m);
    }
  }
  return all;
}

export const TETRA_GROUP: readonly Mat3[] = tetraGroup();
