import { type Plane, halfSpace } from '../puzzle/planes';
import { type Vec3, add, cross, scale } from '../puzzle/vec';
import { CUT_C, CUT_D1, CUT_D2, type FaceId } from './config';

export interface FaceInfo {
  readonly id: FaceId;
  readonly normal: Vec3;
  /** Orthonormal right-handed tangent frame on the face (`u x w = normal`). */
  readonly u: Vec3;
  readonly w: Vec3;
}

export const FACES: Record<FaceId, FaceInfo> = {
  U: { id: 'U', normal: [0, 1, 0], u: [1, 0, 0], w: [0, 0, -1] },
  D: { id: 'D', normal: [0, -1, 0], u: [1, 0, 0], w: [0, 0, 1] },
  F: { id: 'F', normal: [0, 0, 1], u: [1, 0, 0], w: [0, 1, 0] },
  B: { id: 'B', normal: [0, 0, -1], u: [-1, 0, 0], w: [0, 1, 0] },
  R: { id: 'R', normal: [1, 0, 0], u: [0, 0, -1], w: [0, 1, 0] },
  L: { id: 'L', normal: [-1, 0, 0], u: [0, 0, 1], w: [0, 1, 0] },
};

/** 12 cube edges defined by two orthogonal face normals `n1, n2` and edge tangent `t = n1 x n2`. */
export interface EdgeFrame {
  readonly index: number;
  readonly f1: FaceId;
  readonly f2: FaceId;
  readonly n1: Vec3;
  readonly n2: Vec3;
  readonly t: Vec3;
}

const EDGE_PAIRS: readonly [FaceId, FaceId][] = [
  ['U', 'F'],
  ['U', 'B'],
  ['U', 'R'],
  ['U', 'L'],
  ['D', 'F'],
  ['D', 'B'],
  ['D', 'R'],
  ['D', 'L'],
  ['F', 'R'],
  ['F', 'L'],
  ['B', 'R'],
  ['B', 'L'],
];

export const EDGES: readonly EdgeFrame[] = EDGE_PAIRS.map(([f1, f2], index) => {
  const n1 = FACES[f1].normal;
  const n2 = FACES[f2].normal;
  return { index, f1, f2, n1, n2, t: cross(n1, n2) };
});

/** Outer cube boundary half-spaces `n·x <= 1`. */
export const CUBE_BOUNDS: readonly Plane[] = (['U', 'D', 'F', 'B', 'R', 'L'] as const).map((f) =>
  halfSpace(FACES[f].normal, 1),
);

/** Convenience helper for diagonal cut plane `(a·v1 + b·v2)·x <= d`, normalized internally. */
export function diagHalfSpace(v1: Vec3, s1: number, v2: Vec3, s2: number, d: number): Plane {
  return halfSpace(add(scale(v1, s1), scale(v2, s2)), d);
}

/** Exact half-spaces of the 7 piece types (in normalized `[-1, 1]^3` cube coordinates). */
export const BAGUA_PARAMS = { d1: CUT_D1, d2: CUT_D2, c: CUT_C } as const;
