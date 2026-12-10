import { type Plane, halfSpace } from '../puzzle/planes';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, scale } from '../puzzle/vec';
import type { ColorFace } from './config';

/**
 * The mechanism is an ordinary Axis Cube frame: the cube turned 60° about the body diagonal
 * (1, 1, -1). Its three axes, in cube coordinates, are the rows of this matrix. Mechanism
 * coordinates of a point p are q = M·p.
 *
 * `q[0]` is the 3×3×5 axis (orange-green centre ↔ blue-red centre).
 */
export const MECH_AXES: readonly [Vec3, Vec3, Vec3] = [
  [2 / 3, -1 / 3, -2 / 3],
  [2 / 3, 2 / 3, 1 / 3],
  [1 / 3, -2 / 3, 2 / 3],
];

/** M as a row-major matrix (cube → mechanism). */
export const MECH: Mat3 = [...MECH_AXES[0], ...MECH_AXES[1], ...MECH_AXES[2]];
export const MECH_INV: Mat3 = mat3Transpose(MECH);

export function toMech(p: Vec3): Vec3 {
  return [dot(MECH_AXES[0], p), dot(MECH_AXES[1], p), dot(MECH_AXES[2], p)];
}

/** Letters of the six mechanism faces (the pieces you turn), not of the coloured cube faces. */
export type MechFace = 'U' | 'D' | 'R' | 'L' | 'F' | 'B';

export const MECH_FACE_ORDER: readonly MechFace[] = ['U', 'D', 'R', 'L', 'F', 'B'];

export interface MechFaceInfo {
  readonly id: MechFace;
  /** Mechanism axis index 0..2. */
  readonly axis: 0 | 1 | 2;
  /** Which end of the axis. */
  readonly sign: 1 | -1;
  /** Outward direction in cube coordinates. */
  readonly dir: Vec3;
  /** Colours of that face's centre piece in the solved state. */
  readonly centre: readonly [ColorFace, ColorFace];
}

const faceInfo = (id: MechFace, axis: 0 | 1 | 2, sign: 1 | -1, centre: [ColorFace, ColorFace]): MechFaceInfo => ({
  id,
  axis,
  sign,
  dir: scale(MECH_AXES[axis], sign),
  centre,
});

/**
 * U/D is the 3×3×5 axis, so U and D are the faces with thin layers. R, U, F form a right-handed
 * frame, so clockwise means the same as on a Rubik's cube.
 */
export const MECH_FACES: Readonly<Record<MechFace, MechFaceInfo>> = {
  U: faceInfo('U', 0, -1, ['L', 'F']),
  D: faceInfo('D', 0, 1, ['R', 'B']),
  R: faceInfo('R', 1, 1, ['R', 'U']),
  L: faceInfo('L', 1, -1, ['L', 'D']),
  F: faceInfo('F', 2, 1, ['F', 'D']),
  B: faceInfo('B', 2, -1, ['B', 'U']),
};

/** Outward normals of the coloured cube faces. */
export const COLOR_NORMALS: Readonly<Record<ColorFace, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

export const CUBE_PLANES: readonly Plane[] = (['U', 'D', 'F', 'B', 'R', 'L'] as const).map((f) =>
  halfSpace(COLOR_NORMALS[f], 1),
);

/* ------------------------------------------------------------------ rotation group of the frame */

/**
 * The 24 rotations of the mechanism frame as integer matrices in mechanism coordinates (index 0 is
 * the identity). Every reachable piece orientation is one of these, so turns never drift.
 */
export const ROTATIONS: readonly Mat3[] = (() => {
  const out: Mat3[] = [];
  const perms = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [2, 1, 0],
    [1, 0, 2],
  ];
  perms.forEach((perm, pi) => {
    const parity = pi < 3 ? 1 : -1;
    for (let bits = 0; bits < 8; bits++) {
      const s = [bits & 1 ? -1 : 1, bits & 2 ? -1 : 1, bits & 4 ? -1 : 1];
      if (parity * s[0] * s[1] * s[2] !== 1) continue;
      const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let row = 0; row < 3; row++) m[row * 3 + perm[row]] = s[row];
      out.push(m as unknown as Mat3);
    }
  });
  return out;
})();

const keyOf = (m: Mat3): string => m.map((v) => Math.round(v) + 0).join(',');
const ROTATION_INDEX = new Map(ROTATIONS.map((m, i) => [keyOf(m), i]));

/** `COMPOSE[a][b]` is the index of rotation a applied after rotation b. */
export const COMPOSE: readonly (readonly number[])[] = ROTATIONS.map((a) =>
  ROTATIONS.map((b) => ROTATION_INDEX.get(keyOf(mat3Mul(a, b)))!),
);

/** The same rotations expressed in cube coordinates (for meshes). */
export const WORLD_ROTATIONS: readonly Mat3[] = ROTATIONS.map((r) => mat3Mul(MECH_INV, mat3Mul(r, MECH)));

/**
 * Index of the quarter-turn rotation: `quarters` × 90° clockwise looking at mechanism face `face`
 * from outside.
 */
export function faceRotation(face: MechFace, quarters: number): number {
  const { axis, sign } = MECH_FACES[face];
  const n: Vec3 = [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
  // Clockwise seen from +n is a right-hand rotation of -90°: v' = -(n × v) + n (n · v).
  const image = (v: Vec3): Vec3 => {
    const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
    return [
      -(n[1] * v[2] - n[2] * v[1]) + n[0] * d,
      -(n[2] * v[0] - n[0] * v[2]) + n[1] * d,
      -(n[0] * v[1] - n[1] * v[0]) + n[2] * d,
    ];
  };
  const cx = image([1, 0, 0]);
  const cy = image([0, 1, 0]);
  const cz = image([0, 0, 1]);
  const quarter = ROTATION_INDEX.get(keyOf([cx[0], cy[0], cz[0], cx[1], cy[1], cz[1], cx[2], cy[2], cz[2]]))!;
  let r = 0;
  for (let i = 0; i < (((quarters % 4) + 4) % 4); i++) r = COMPOSE[quarter][r];
  return r;
}
