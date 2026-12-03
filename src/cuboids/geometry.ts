/**
 * Exact integer geometry for arbitrary axis-aligned cuboids:
 *
 * Every piece occupies an axis-aligned 3D rectangular prism `Box6 = [x0, x1, y0, y1, z0, z1]`
 * in doubled cubie coordinates (so a standard 1×1×1 cubie has side length 2, and every cut plane
 * and box endpoint is an exact integer for both even and odd dimensions).
 *
 * Orientations live in the 24-element proper rotational symmetry group of the cube (S4).
 */

export type AxisId = 'X' | 'Y' | 'Z';
export type FaceId = 'U' | 'D' | 'R' | 'L' | 'F' | 'B';
export type Vec3 = readonly [number, number, number];
/** Exact integer AABB: [x0, x1, y0, y1, z0, z1] in doubled cubie coordinates. */
export type Box6 = readonly [number, number, number, number, number, number];
export type Mat3 = readonly [Vec3, Vec3, Vec3];
export type Quat = readonly [number, number, number, number];

export const AXES: readonly AxisId[] = ['X', 'Y', 'Z'];
export const FACES: readonly FaceId[] = ['U', 'D', 'R', 'L', 'F', 'B'];

export const AXIS_INDEX: Readonly<Record<AxisId, 0 | 1 | 2>> = { X: 0, Y: 1, Z: 2 };

export const AXIS_FACES: Readonly<Record<AxisId, { readonly pos: FaceId; readonly neg: FaceId }>> = {
  X: { pos: 'R', neg: 'L' },
  Y: { pos: 'U', neg: 'D' },
  Z: { pos: 'F', neg: 'B' },
};

export const FACE_NORMAL: Readonly<Record<FaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

export const FACE_AXIS: Readonly<Record<FaceId, { readonly axis: AxisId; readonly sign: 1 | -1 }>> = {
  U: { axis: 'Y', sign: 1 },
  D: { axis: 'Y', sign: -1 },
  R: { axis: 'X', sign: 1 },
  L: { axis: 'X', sign: -1 },
  F: { axis: 'Z', sign: 1 },
  B: { axis: 'Z', sign: -1 },
};

export function normalToFace(v: Vec3): FaceId {
  if (v[1] === 1) return 'U';
  if (v[1] === -1) return 'D';
  if (v[0] === 1) return 'R';
  if (v[0] === -1) return 'L';
  if (v[2] === 1) return 'F';
  if (v[2] === -1) return 'B';
  throw new Error(`Invalid face normal: ${v.join(',')}`);
}

/** Right-handed +90° (CCW looking from +axis) rotation matrix around axis. */
function axisRot90(axis: AxisId): Mat3 {
  if (axis === 'X') {
    return [
      [1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
    ];
  }
  if (axis === 'Y') {
    return [
      [0, 0, 1],
      [0, 1, 0],
      [-1, 0, 0],
    ];
  }
  return [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ];
}

function mulMat3(a: Mat3, b: Mat3): Mat3 {
  const out: [number[], number[], number[]] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c];
    }
  }
  return [
    [out[0][0], out[0][1], out[0][2]],
    [out[1][0], out[1][1], out[1][2]],
    [out[2][0], out[2][1], out[2][2]],
  ];
}

function matKey(m: Mat3): string {
  return `${m[0][0]},${m[0][1]},${m[0][2]},${m[1][0]},${m[1][1]},${m[1][2]},${m[2][0]},${m[2][1]},${m[2][2]}`;
}

function mat3ToQuat(m: Mat3): Quat {
  const t = m[0][0] + m[1][1] + m[2][2];
  let x = 0;
  let y = 0;
  let z = 0;
  let w = 1;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    w = 0.25 * s;
    x = (m[2][1] - m[1][2]) / s;
    y = (m[0][2] - m[2][0]) / s;
    z = (m[1][0] - m[0][1]) / s;
  } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2;
    w = (m[2][1] - m[1][2]) / s;
    x = 0.25 * s;
    y = (m[0][1] + m[1][0]) / s;
    z = (m[0][2] + m[2][0]) / s;
  } else if (m[1][1] > m[2][2]) {
    const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2;
    w = (m[0][2] - m[2][0]) / s;
    x = (m[0][1] + m[1][0]) / s;
    y = 0.25 * s;
    z = (m[1][2] + m[2][1]) / s;
  } else {
    const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
    w = (m[1][0] - m[0][1]) / s;
    x = (m[0][2] + m[2][0]) / s;
    y = (m[1][2] + m[2][1]) / s;
    z = 0.25 * s;
  }
  const len = Math.hypot(x, y, z, w);
  return [x / len, y / len, z / len, w / len];
}

export interface CubeGroup {
  readonly mats: readonly Mat3[];
  readonly quats: readonly Quat[];
  readonly identity: number;
  readonly rotX90: number;
  readonly rotY90: number;
  readonly rotZ90: number;
  mul(a: number, b: number): number;
  inv(a: number): number;
  pow(gen: number, k: number): number;
}

function buildCubeGroup(): CubeGroup {
  const id: Mat3 = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const gens: readonly Mat3[] = [axisRot90('X'), axisRot90('Y'), axisRot90('Z')];
  const mats: Mat3[] = [id];
  const byKey = new Map<string, number>([[matKey(id), 0]]);

  for (let head = 0; head < mats.length; head++) {
    for (const g of gens) {
      const m = mulMat3(g, mats[head]);
      const k = matKey(m);
      if (!byKey.has(k)) {
        byKey.set(k, mats.length);
        mats.push(m);
      }
    }
  }
  if (mats.length !== 24) throw new Error(`Expected 24 cube rotations, got ${mats.length}`);

  const n = mats.length;
  const mulTable = new Int32Array(n * n);
  const invTable = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const idx = byKey.get(matKey(mulMat3(mats[i], mats[j])))!;
      mulTable[i * n + j] = idx;
      if (idx === 0) invTable[i] = j;
    }
  }

  const quats = mats.map(mat3ToQuat);
  const rotX90 = byKey.get(matKey(gens[0]))!;
  const rotY90 = byKey.get(matKey(gens[1]))!;
  const rotZ90 = byKey.get(matKey(gens[2]))!;

  const mul = (a: number, b: number) => mulTable[a * n + b];
  const inv = (a: number) => invTable[a];
  const pow = (gen: number, k: number) => {
    let steps = ((k % 4) + 4) % 4;
    let acc = 0;
    while (steps-- > 0) acc = mul(gen, acc);
    return acc;
  };

  return { mats, quats, identity: 0, rotX90, rotY90, rotZ90, mul, inv, pow };
}

export const CUBE_GROUP: CubeGroup = buildCubeGroup();

export function axisGen(axis: AxisId): number {
  return axis === 'X' ? CUBE_GROUP.rotX90 : axis === 'Y' ? CUBE_GROUP.rotY90 : CUBE_GROUP.rotZ90;
}

/** Exact integer vector rotation. */
export function rotateVec(rotIdx: number, v: Vec3): Vec3 {
  const m = CUBE_GROUP.mats[rotIdx];
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

/** Exact rotation of a face normal id. */
export function rotateFace(rotIdx: number, face: FaceId): FaceId {
  return normalToFace(rotateVec(rotIdx, FACE_NORMAL[face]));
}

/**
 * Exact rotation of an axis-aligned 3D box around the origin (0, 0, 0) by a signed permutation
 * matrix in CUBE_GROUP. Because every matrix row has exactly one ±1 entry, rotating the two
 * opposite corners [x0,y0,z0] and [x1,y1,z1] gives the exact min/max bounds along every axis.
 */
export function rotateBox(rotIdx: number, box: Box6): Box6 {
  const m = CUBE_GROUP.mats[rotIdx];
  const a0 = m[0][0] * box[0] + m[0][1] * box[2] + m[0][2] * box[4];
  const a1 = m[0][0] * box[1] + m[0][1] * box[3] + m[0][2] * box[5];
  const b0 = m[1][0] * box[0] + m[1][1] * box[2] + m[1][2] * box[4];
  const b1 = m[1][0] * box[1] + m[1][1] * box[3] + m[1][2] * box[5];
  const c0 = m[2][0] * box[0] + m[2][1] * box[2] + m[2][2] * box[4];
  const c1 = m[2][0] * box[1] + m[2][1] * box[3] + m[2][2] * box[5];
  return [
    a0 < a1 ? a0 : a1,
    a0 < a1 ? a1 : a0,
    b0 < b1 ? b0 : b1,
    b0 < b1 ? b1 : b0,
    c0 < c1 ? c0 : c1,
    c0 < c1 ? c1 : c0,
  ];
}

/** Center of a Box6 in doubled coordinates (exact integer for symmetric boxes, half-int otherwise). */
export function boxCenter(box: Box6): Vec3 {
  return [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2, (box[4] + box[5]) / 2];
}

/** Exact integer box extents [dx, dy, dz] in doubled coordinates. */
export function boxSize(box: Box6): Vec3 {
  return [box[1] - box[0], box[3] - box[2], box[5] - box[4]];
}

/** Min and max bounds of a box along an axis. */
export function boxSpan(box: Box6, axis: AxisId): readonly [number, number] {
  const i = AXIS_INDEX[axis];
  return [box[i * 2], box[i * 2 + 1]];
}

/** Strict interior overlap test between two integer AABBs. */
export function boxesOverlapStrict(a: Box6, b: Box6): boolean {
  return a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3] && a[4] < b[5] && b[4] < a[5];
}

/**
 * True iff two non-overlapping AABBs share a positive-area 2D face:
 * touching on one axis (aMax === bMin || bMax === aMin) and strictly overlapping on the other two.
 */
export function boxesFaceAdjacent(a: Box6, b: Box6): boolean {
  const ox = a[0] < b[1] && b[0] < a[1];
  const oy = a[2] < b[3] && b[2] < a[3];
  const oz = a[4] < b[5] && b[4] < a[5];
  const tx = a[1] === b[0] || b[1] === a[0];
  const ty = a[3] === b[2] || b[3] === a[2];
  const tz = a[5] === b[4] || b[5] === a[4];
  return (tx && oy && oz) || (ty && ox && oz) || (tz && ox && oy);
}

/** True iff the exact doubled point (px, py, pz) lies strictly inside box (x0 < px < x1, etc.). */
export function boxContainsPoint(box: Box6, x: number, y: number, z: number): boolean {
  return box[0] < x && x < box[1] && box[2] < y && y < box[3] && box[4] < z && z < box[5];
}
