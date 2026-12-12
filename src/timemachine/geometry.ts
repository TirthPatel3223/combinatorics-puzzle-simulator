/**
 * Frames and slots of the Time Machine.
 *
 * Every face has a frame (a = right, b = up as seen from outside, n = outward), so a ring slot `s` is
 * the 30° sector whose centre lies at angle 30·s + 15 degrees counter-clockwise from `a`. The numbers
 * of the wheel run clockwise and slot 2 is number 1, so a wheel in its home position has the gap
 * between 12 and 1 straight up.
 */

import type { Mat3, Vec3 } from '../puzzle/vec';
import { SECTORS, SECTOR_DEG } from './config';

export type Face = 0 | 1 | 2 | 3 | 4 | 5;
export const FACE_LETTERS = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
export const FACES: readonly Face[] = [0, 1, 2, 3, 4, 5];

export const NORMALS: readonly Vec3[] = [
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [1, 0, 0],
  [-1, 0, 0],
];
const RIGHT: readonly Vec3[] = [
  [1, 0, 0],
  [1, 0, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, -1],
  [0, 0, 1],
];
const UP: readonly Vec3[] = [
  [0, 0, -1],
  [0, 0, 1],
  [0, 1, 0],
  [0, 1, 0],
  [0, 1, 0],
  [0, 1, 0],
];

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Row-major matrix whose columns are a, b, n: maps face coordinates (x right, y up, z out) to the model. */
function frame(f: Face): Mat3 {
  const a = RIGHT[f];
  const b = UP[f];
  const n = cross(a, b);
  return [a[0], b[0], n[0], a[1], b[1], n[1], a[2], b[2], n[2]];
}
export const FRAMES: readonly Mat3[] = FACES.map(frame);

export function mul(a: Mat3, b: Mat3): Mat3 {
  const o = new Array<number>(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      o[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c];
    }
  }
  return o as unknown as Mat3;
}
export const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const mulVec = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

/** Rotation by `angle` radians about the z axis. */
export function rotZ(angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

/** Integer rotation by a quarter turn clockwise (seen from outside) about the outward axis of a face. */
export function quarterTurnMatrix(f: Face): Mat3 {
  const [x, y, z] = NORMALS[f];
  // Rotation by -90 degrees about the unit axis (x, y, z): R = I cos + (1-cos) n n^T + sin [n]x with cos = 0, sin = -1.
  return [x * x, x * y + z, x * z - y, x * y - z, y * y, y * z + x, x * z + y, y * z - x, z * z].map((v) =>
    Math.abs(v) < 1e-9 ? 0 : v,
  ) as unknown as Mat3;
}

/** The face whose outward normal is `v` (an integer axis vector), or -1. */
export function faceOfNormal(v: Vec3): Face | -1 {
  for (const f of FACES) {
    const n = NORMALS[f];
    if (Math.abs(n[0] - v[0]) + Math.abs(n[1] - v[1]) + Math.abs(n[2] - v[2]) < 1e-6) return f;
  }
  return -1;
}

/** Slot angle (centre), radians, counter-clockwise from the face's right-hand axis. */
export const slotAngle = (s: number): number => ((s + 0.5) * SECTOR_DEG * Math.PI) / 180;

/** The number printed on the ring sector that starts in slot `s` of its wheel (1..12, clockwise). */
export const numberOfSlot = (s: number): number => ((((3 - s) % SECTORS) + SECTORS) % SECTORS) || SECTORS;

/** Corner i sits at the signs of its bits: x = bit 0, y = bit 1, z = bit 2 (set means +). */
export const cornerSigns = (i: number): Vec3 => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];

/** The three faces a corner touches, as seen from its home position. */
export function cornerFaces(i: number): readonly [Face, Face, Face] {
  const [x, y, z] = cornerSigns(i);
  return [y > 0 ? 0 : 1, z > 0 ? 2 : 3, x > 0 ? 4 : 5];
}

/** Pose (rotation of the whole piece from its home place) of a ring sector now in slot `s` of face `f`. */
export function ringPose(home: { face: Face; slot: number }, f: Face, s: number): Mat3 {
  const delta = ((s - home.slot) * SECTOR_DEG * Math.PI) / 180;
  return mul(FRAMES[f], mul(rotZ(delta), transpose(FRAMES[home.face])));
}

/** Integer-valued rotation matrix, cleaned of rounding noise. */
export const clean = (m: Mat3): Mat3 => m.map((v) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e9) / 1e9)) as unknown as Mat3;
