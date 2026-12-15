import { type Plane, halfSpace } from '../puzzle/planes';
import { type Vec3, add, cross, normalize, scale } from '../puzzle/vec';
import {
  type AxisId,
  EDGE_ORDER,
  type EdgeId,
  type FaceId,
  QUANTUM_VARIANTS,
  type QuantumVariant,
} from './config';

export interface FaceInfo {
  readonly id: FaceId;
  readonly normal: Vec3;
  /** Orthonormal tangent frame on the face (`u x w = normal`, view-right / view-up). */
  readonly u: Vec3;
  readonly w: Vec3;
  /** Direction along X-edges & Central X triangles (`row` axis, `|row| > CUT_D` are X-edges). */
  readonly rowAxis: Vec3;
  /** Direction along Band-edges & Central X pentagons (`lat` axis, `|lat| > CUT_D` are Band-edges). */
  readonly latAxis: Vec3;
}

/**
 * Calibrated solved face orientations from official Black (12.jpg) & Stickerless (20.jpg) photos
 * (chiral 3-cycle (X, Y, Z) so every edge pairs one face's X-edge with its neighbor's Band-edge):
 * - F/B: X-edges at +-Y (rowAxis = Y), Band-edges at +-X (latAxis = X)
 * - R/L: X-edges at +-Z (rowAxis = Z), Band-edges at +-Y (latAxis = Y)
 * - U/D: X-edges at +-X (rowAxis = X), Band-edges at +-Z (latAxis = Z)
 */
export const FACES: Record<FaceId, FaceInfo> = {
  F: {
    id: 'F',
    normal: [0, 0, 1],
    u: [1, 0, 0],
    w: [0, 1, 0],
    rowAxis: [0, 1, 0],
    latAxis: [1, 0, 0],
  },
  B: {
    id: 'B',
    normal: [0, 0, -1],
    u: [-1, 0, 0],
    w: [0, 1, 0],
    rowAxis: [0, 1, 0],
    latAxis: [-1, 0, 0],
  },
  R: {
    id: 'R',
    normal: [1, 0, 0],
    u: [0, 0, -1],
    w: [0, 1, 0],
    rowAxis: [0, 0, -1],
    latAxis: [0, 1, 0],
  },
  L: {
    id: 'L',
    normal: [-1, 0, 0],
    u: [0, 0, 1],
    w: [0, 1, 0],
    rowAxis: [0, 0, 1],
    latAxis: [0, 1, 0],
  },
  U: {
    id: 'U',
    normal: [0, 1, 0],
    u: [1, 0, 0],
    w: [0, 0, -1],
    rowAxis: [1, 0, 0],
    latAxis: [0, 0, 1],
  },
  D: {
    id: 'D',
    normal: [0, -1, 0],
    u: [1, 0, 0],
    w: [0, 0, 1],
    rowAxis: [1, 0, 0],
    latAxis: [0, 0, -1],
  },
};

/** Lateral (`lat`) and row (`row`) directions of a face's pattern, `lat x row = normal`. */
export interface FaceFrame {
  readonly lat: Vec3;
  readonly row: Vec3;
}

/**
 * The frame in which a variant's face pattern is described.
 *
 * V2 and V4 use the calibrated `FACES` (symmetric patterns, so only the Central-X offset depends on the
 * row sign). V1 and V3 have a chiral pattern that must be the image of one face under the 12 rotations
 * of the tetrahedral group, so every frame is right-handed (`lat x row = normal`): the same as `FACES`
 * except that R and L have `row` = +Z and -Z.
 */
export function faceFrame(face: FaceId, variant: QuantumVariant): FaceFrame {
  const info = FACES[face];
  if (QUANTUM_VARIANTS[variant].outer === 'sym') return { lat: info.latAxis, row: info.rowAxis };
  const flip = face === 'R' || face === 'L';
  return { lat: info.latAxis, row: flip ? scale(info.rowAxis, -1) : info.rowAxis };
}

export interface EdgeInfo {
  readonly id: EdgeId;
  readonly f1: FaceId;
  readonly f2: FaceId;
  readonly opp: EdgeId;
  /** Unit normal pointing out of the cube edge (`(n_f1 + n_f2)/sqrt(2)`). */
  readonly normal: Vec3;
  /** Midpoint handle on the unit cube `[-1, 1]^3` for edge picking & badges. */
  readonly handle: Vec3;
  /** Orthogonal unit vector perpendicular to `normal` (cube tangent along the edge). */
  readonly u: Vec3;
  readonly w: Vec3;
}

const OPP_EDGE: Record<EdgeId, EdgeId> = {
  UF: 'DB',
  DB: 'UF',
  UB: 'DF',
  DF: 'UB',
  UR: 'DL',
  DL: 'UR',
  UL: 'DR',
  DR: 'UL',
  FR: 'BL',
  BL: 'FR',
  FL: 'BR',
  BR: 'FL',
};

export const OPP_FACE: Record<FaceId, FaceId> = {
  U: 'D',
  D: 'U',
  F: 'B',
  B: 'F',
  R: 'L',
  L: 'R',
};

export const EDGES: Record<EdgeId, EdgeInfo> = Object.fromEntries(
  EDGE_ORDER.map((id) => {
    const f1 = id[0] as FaceId;
    const f2 = id[1] as FaceId;
    const n1 = FACES[f1].normal;
    const n2 = FACES[f2].normal;
    const handle = add(n1, n2);
    const normal = normalize(handle);
    const u = cross(n1, n2);
    const w = cross(normal, u);
    return [id, { id, f1, f2, opp: OPP_EDGE[id], normal, handle, u, w }];
  }),
) as Record<EdgeId, EdgeInfo>;

export function axisNormal(axis: AxisId): Vec3 {
  return axis.length === 1 ? FACES[axis as FaceId].normal : EDGES[axis as EdgeId].normal;
}

export const CUBE_BOUNDS: readonly Plane[] = (['U', 'D', 'F', 'B', 'R', 'L'] as const).map((f) =>
  halfSpace(FACES[f].normal, 1),
);

export const CUT_HALFSPACE = (n: Vec3, d: number): Plane => halfSpace(n, d);

export function isEdgeId(ax: AxisId): ax is EdgeId {
  return ax.length === 2;
}

export function diagHalfSpace(v1: Vec3, s1: number, v2: Vec3, s2: number, d: number): Plane {
  return halfSpace(add(scale(v1, s1), scale(v2, s2)), d);
}
