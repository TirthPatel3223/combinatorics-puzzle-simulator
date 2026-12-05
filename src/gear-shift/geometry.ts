/**
 * Exact 3D geometry tables for the 8 corner gears of the Gear Shift.
 *
 * The 4 Large (8-tooth) corners lie at s_x * s_y * s_z = +1 (UFR, UBL, DFL, DBR).
 * The 4 Small (5-tooth) corners lie at s_x * s_y * s_z = -1 (UFL, UBR, DFR, DBL).
 * Each set of 4 is related by the proper Klein-4 subgroup V4 = {I, Rx(180°), Ry(180°), Rz(180°)},
 * which maps X-edges to X-edges, Y-edges to Y-edges and Z-edges to Z-edges while preserving
 * right-handedness — guaranteeing simultaneous exact meshing across all 12 cube edges!
 */

import type { Vec3 } from '../puzzle/vec';

export type Face = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';
export type SplitAxis = 'x' | 'y' | 'z';
export type CornerKind = 'large' | 'small';

export const FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'L', 'R'];
export const AXES: readonly SplitAxis[] = ['x', 'y', 'z'];

export const FACE_NORMAL: Readonly<Record<Face, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  L: [-1, 0, 0],
  R: [1, 0, 0],
};

export const FACE_SPLIT_AXIS: Readonly<Record<Face, SplitAxis>> = {
  U: 'y',
  D: 'y',
  F: 'z',
  B: 'z',
  L: 'x',
  R: 'x',
};

export const AXIS_VECTOR: Readonly<Record<SplitAxis, Vec3>> = {
  x: [1, 0, 0],
  y: [0, 1, 0],
  z: [0, 0, 1],
};

export interface CornerSlot {
  readonly id: number;
  readonly name: string;
  readonly kind: CornerKind;
  readonly teeth: 8 | 5;
  /** Sign vector (±1, ±1, ±1) identifying the corner octant. */
  readonly signs: readonly [1 | -1, 1 | -1, 1 | -1];
  /** Normalized outward body-diagonal spin axis. */
  readonly axis: Vec3;
  /** Proper V4 diagonal rotation mapping the kind's prototype (UFR or UFL) onto this corner. */
  readonly v4Diag: readonly [1 | -1, 1 | -1, 1 | -1];
  /** The 3 cube faces belonging to this corner, in order corresponding to prototype's (Y, Z, X) faces. */
  readonly faces: readonly [Face, Face, Face];
}

const INV_SQRT3 = 1 / Math.sqrt(3);

function makeSlot(
  id: number,
  name: string,
  kind: CornerKind,
  signs: readonly [1 | -1, 1 | -1, 1 | -1],
  v4Diag: readonly [1 | -1, 1 | -1, 1 | -1],
): CornerSlot {
  const [sx, sy, sz] = signs;
  const fY: Face = sy > 0 ? 'U' : 'D';
  const fZ: Face = sz > 0 ? 'F' : 'B';
  const fX: Face = sx > 0 ? 'R' : 'L';
  return {
    id,
    name,
    kind,
    teeth: kind === 'large' ? 8 : 5,
    signs,
    axis: [sx * INV_SQRT3, sy * INV_SQRT3, sz * INV_SQRT3],
    v4Diag,
    faces: [fY, fZ, fX],
  };
}

export const CORNERS: readonly CornerSlot[] = [
  // 4 Large (8-tooth) corners: proto at UFR (+1,+1,+1)
  makeSlot(0, 'UFR', 'large', [1, 1, 1], [1, 1, 1]),
  makeSlot(1, 'UBL', 'large', [-1, 1, -1], [-1, 1, -1]),
  makeSlot(2, 'DFL', 'large', [-1, -1, 1], [-1, -1, 1]),
  makeSlot(3, 'DBR', 'large', [1, -1, -1], [1, -1, -1]),
  // 4 Small (5-tooth) corners: proto at UFL (-1,+1,+1)
  makeSlot(4, 'UFL', 'small', [-1, 1, 1], [1, 1, 1]),
  makeSlot(5, 'UBR', 'small', [1, 1, -1], [-1, 1, -1]),
  makeSlot(6, 'DFR', 'small', [1, -1, 1], [-1, -1, 1]),
  makeSlot(7, 'DBL', 'small', [-1, -1, -1], [1, -1, -1]),
];

/** Indices of the 4 corners lying on a given cube face. */
export const FACE_CORNERS: Readonly<Record<Face, readonly number[]>> = {
  U: CORNERS.filter((c) => c.signs[1] > 0).map((c) => c.id),
  D: CORNERS.filter((c) => c.signs[1] < 0).map((c) => c.id),
  F: CORNERS.filter((c) => c.signs[2] > 0).map((c) => c.id),
  B: CORNERS.filter((c) => c.signs[2] < 0).map((c) => c.id),
  R: CORNERS.filter((c) => c.signs[0] > 0).map((c) => c.id),
  L: CORNERS.filter((c) => c.signs[0] < 0).map((c) => c.id),
};

/** Sign (+1 or -1) of a corner along a split axis. */
export function cornerHalfSign(cornerId: number, axis: SplitAxis): 1 | -1 {
  const c = CORNERS[cornerId]!;
  return axis === 'x' ? c.signs[0] : axis === 'y' ? c.signs[1] : c.signs[2];
}

/**
 * Outward rotation angle (radians, CCW around corner's outward body diagonal) for `steps` tooth steps.
 * Large corners spin +45° per step; Small corners spin −72° per step to stay locked in mesh.
 */
export function cornerSpinAngle(cornerId: number, steps: number): number {
  const c = CORNERS[cornerId]!;
  return c.kind === 'large' ? steps * ((2 * Math.PI) / 8) : -steps * ((2 * Math.PI) / 5);
}

/**
 * Local right-handed orthonormal basis (xAxis, yAxis, zAxis) for each prototype gear cone:
 *   - zAxis = outward corner diagonal
 *   - xAxis = meridian pointing toward the X-edge neighbor (phase 0 = tooth on Large, valley on Small)
 *   - yAxis = zAxis × xAxis
 */
export function prototypeBasis(kind: CornerKind): { x: Vec3; y: Vec3; z: Vec3 } {
  const invS6 = 1 / Math.sqrt(6);
  const invS2 = 1 / Math.sqrt(2);
  if (kind === 'large') {
    // Prototype at UFR (+1,+1,+1), X-edge neighbor UFL (-1,+1,+1)
    return {
      x: [-2 * invS6, invS6, invS6],
      y: [0, -invS2, invS2],
      z: [INV_SQRT3, INV_SQRT3, INV_SQRT3],
    };
  }
  // Prototype at UFL (-1,+1,+1), X-edge neighbor UFR (+1,+1,+1)
  return {
    x: [2 * invS6, invS6, invS6],
    y: [0, invS2, -invS2],
    z: [-INV_SQRT3, INV_SQRT3, INV_SQRT3],
  };
}
