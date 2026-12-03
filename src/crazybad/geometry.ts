import { type Mat3, type Vec3, cross, dot } from '../puzzle/vec';
import type { ColorId } from './config';

/**
 * Orthogonal geometry and the exact 24-element chiral octahedral group (proper cube rotations)
 * for the CrazyBad 4×4×5 Cuboid (Center-Shifted).
 *
 * Coordinate frame: x = R (+X), y = U (+Y), z = F (+Z).
 * The 4×4×4 core sits symmetrically around the origin in [-2, +2]^3 (in cubie units).
 * In the solved state, the 5th (extended cap) layer sits on top in y ∈ [+2, +3].
 *
 * Grid positions are stored in exact doubled-cubie integer coordinates:
 *   ix, iy, iz ∈ {-5, -3, -1, +1, +3, +5}
 * where real position in cubie units is (ix/2, iy/2, iz/2):
 *   - core cells: ix, iy, iz ∈ {-3, -1, +1, +3}  (centres at ±0.5, ±1.5)
 *   - cap cells:  one coordinate is ±5 (centre at ±2.5), the other two are in {-3, -1, +1, +3}.
 *
 * Every rotation is an exact signed permutation matrix in CUBE_GROUP, so integer positions and
 * orientations never suffer floating-point drift.
 */

export type FaceId = 'U' | 'D' | 'R' | 'L' | 'F' | 'B';
export type AxisId = 'x' | 'y' | 'z';
export type GridPos = readonly [number, number, number];

export const FACES: readonly FaceId[] = ['U', 'D', 'R', 'L', 'F', 'B'];

export const FACE_NORMAL: Readonly<Record<FaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

export const FACE_AXIS: Readonly<Record<FaceId, { readonly axis: AxisId; readonly sign: 1 | -1 }>> = {
  U: { axis: 'y', sign: 1 },
  D: { axis: 'y', sign: -1 },
  R: { axis: 'x', sign: 1 },
  L: { axis: 'x', sign: -1 },
  F: { axis: 'z', sign: 1 },
  B: { axis: 'z', sign: -1 },
};

export const OPPOSITE_FACE: Readonly<Record<FaceId, FaceId>> = {
  U: 'D',
  D: 'U',
  R: 'L',
  L: 'R',
  F: 'B',
  B: 'F',
};

/** Solved face colour of each exterior face (Calvin's stock Western scheme). */
export const FACE_COLOR: Readonly<Record<FaceId, ColorId>> = {
  U: 'orange',
  D: 'red',
  F: 'green',
  R: 'white',
  B: 'blue',
  L: 'yellow',
};

export const AXIS_INDEX: Readonly<Record<AxisId, 0 | 1 | 2>> = { x: 0, y: 1, z: 2 };

/** Return the face whose outward normal equals `v` (exact ±1 axis unit vector). */
export function faceFromNormal(v: Vec3): FaceId {
  if (v[1] > 0.5) return 'U';
  if (v[1] < -0.5) return 'D';
  if (v[0] > 0.5) return 'R';
  if (v[0] < -0.5) return 'L';
  if (v[2] > 0.5) return 'F';
  return 'B';
}

// ------------------------------------------------------------------ 24-element cube rotation group

export interface CubeGroup {
  readonly mats: readonly Mat3[];
  readonly quats: readonly [number, number, number, number][];
  readonly identity: number;
  /** Group multiplication: mul[a * 24 + b] = index of (mats[a] · mats[b]). */
  readonly mul: Uint8Array;
  /** Group inverse: inv[a] = index of mats[a]^T. */
  readonly inv: Uint8Array;
}

function matKey(m: Mat3): string {
  return m.map((v) => Math.round(v)).join(',');
}

function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function matToQuat(m: Mat3): [number, number, number, number] {
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = m;
  const tr = m00 + m11 + m22;
  let x: number;
  let y: number;
  let z: number;
  let w: number;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    w = 0.25 / s;
    x = (m21 - m12) * s;
    y = (m02 - m20) * s;
    z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  return [x, y, z, w];
}

function buildCubeGroup(): CubeGroup {
  const dirs: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const mats: Mat3[] = [];
  const byKey = new Map<string, number>();
  for (const c0 of dirs) {
    for (const c1 of dirs) {
      if (dot(c0, c1) !== 0) continue;
      const c2 = cross(c0, c1);
      const m: Mat3 = [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
      byKey.set(matKey(m), mats.length);
      mats.push(m);
    }
  }
  const n = mats.length;
  const mul = new Uint8Array(n * n);
  const inv = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = mats[i];
    const at: Mat3 = [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
    inv[i] = byKey.get(matKey(at))!;
    for (let j = 0; j < n; j++) {
      mul[i * n + j] = byKey.get(matKey(mulMat3(a, mats[j])))!;
    }
  }
  const identity = byKey.get('1,0,0,0,1,0,0,0,1')!;
  return { mats, quats: mats.map(matToQuat), identity, mul, inv };
}

export const CUBE_GROUP: CubeGroup = buildCubeGroup();

/**
 * Index in CUBE_GROUP of a 90° clockwise turn seen from outside `face`
 * (i.e. right-handed rotation by -90° about FACE_NORMAL[face]).
 */
function buildFaceQuarterRot(): Readonly<Record<FaceId, number>> {
  const quarter = (axis: Vec3): Mat3 => {
    // Rodrigues formula for angle = -pi/2 (cos = 0, sin = -1): R(v) = (a·v)a - a×v
    const e: Vec3[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const cols = e.map((v) => {
      const k = dot(axis, v);
      const c = cross(axis, v);
      return [k * axis[0] - c[0], k * axis[1] - c[1], k * axis[2] - c[2]];
    });
    return [
      cols[0][0], cols[1][0], cols[2][0],
      cols[0][1], cols[1][1], cols[2][1],
      cols[0][2], cols[1][2], cols[2][2],
    ];
  };
  const byKey = new Map<string, number>();
  CUBE_GROUP.mats.forEach((m, i) => byKey.set(matKey(m), i));
  const out = {} as Record<FaceId, number>;
  for (const f of FACES) {
    out[f] = byKey.get(matKey(quarter(FACE_NORMAL[f])))!;
  }
  return out;
}

export const FACE_QUARTER_ROT: Readonly<Record<FaceId, number>> = buildFaceQuarterRot();

/** Return index in CUBE_GROUP for `quarters` clockwise quarter-turns about `face` (any integer). */
export function faceRotation(face: FaceId, quarters: number): number {
  const q = ((quarters % 4) + 4) % 4;
  let r = CUBE_GROUP.identity;
  const step = FACE_QUARTER_ROT[face];
  for (let i = 0; i < q; i++) r = CUBE_GROUP.mul[r * 24 + step];
  return r;
}

/** Apply exact integer rotation `rotIdx` to an integer grid position `[ix, iy, iz]`. */
export function rotateGridPos(rotIdx: number, p: GridPos): GridPos {
  const m = CUBE_GROUP.mats[rotIdx];
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
    m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
    m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
  ];
}

/** Apply exact integer rotation `rotIdx` to a face normal and return the resulting FaceId. */
export function rotateFace(rotIdx: number, face: FaceId): FaceId {
  const n = FACE_NORMAL[face];
  const m = CUBE_GROUP.mats[rotIdx];
  return faceFromNormal([
    m[0] * n[0] + m[1] * n[1] + m[2] * n[2],
    m[3] * n[0] + m[4] * n[1] + m[5] * n[2],
    m[6] * n[0] + m[7] * n[1] + m[8] * n[2],
  ]);
}
