import { type Mat3, axisAngleMat3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { FACES, FACE_NORMAL, type Face, RADIAL_SLOTS, findRadialByDir, inFaceLayer, inRingOf } from './geometry';
import { CUBE_GROUP } from './model';

/**
 * Exact quarter-turn tables for Meffert's Mixup Gear Cube (Geared Mixup, Oskar van Deventer 2010).
 *
 * Exact 16:4 bevel-gear kinematics (verified against RedKB's physical solve algorithms, Jim Storer's
 * Move 1/2 photographs, and mid-turn gear-mesh photos):
 * A clockwise quarter turn of face X (`X`, dir = +1):
 *  - rotates X's face layer (4 corners + X centre + 4 X-edges = 9 pieces) by -90° about X's outward normal;
 *  - drives the perpendicular middle ring (8 radial 4-tooth gears: 4 centres + 4 edges) by -45°;
 *  - spins each of those 8 radial 4-tooth gears by +180° CCW seen from outside (+2 quarter turns about
 *    each gear's own outward radial axis), rolling cleanly 16:4 between the turning and fixed corners!
 *  - leaves the opposite face layer fixed.
 *
 * Consequences (all verified against RedKB's real puzzle algorithms in `tests/geared-mixup/engine.test.ts`):
 *  - Every face has exact order 8 (`X4` turns the ring 180° and returns all pieces to cube shape);
 *  - `U D'` is the exact whole-cube rotation `y` with zero gear spin;
 *  - `(R4 U R4 U')3` swaps `F <-> B` centres and `FR <-> BL` edges while rotating `U` and `D` centres ±90°;
 *  - `(R2 U2)3` flips all 4 edges on `F` and all 4 edges on `B` by 180°;
 *  - `F (R2 U2 F2)4 F'` flips `UR` and `DL` edges by 180°;
 *  - `(R U)105` flips all 11 edges except `DL` by 180°.
 */

export const QUARTER = -Math.PI / 2;
export const RING_RATIO = 0.5;
/** +2 quarter turns (+180° CCW seen from outside) per clockwise 90° face turn (exact 16:4 ratio). */
export const GEAR_SPIN_PER_QUARTER = 2;

export interface SlotStep {
  readonly to: number;
  readonly dk: number;
}

export interface QuarterTable {
  readonly face: Face;
  readonly dir: 1 | -1;
  readonly cornerRot: number;
  readonly radial: readonly (SlotStep | null)[];
}

function roundMat(m: Mat3): Mat3 {
  return m.map((x) => Math.round(x)) as unknown as Mat3;
}

function stepRadial(from: number, rot: Mat3, spin: number): SlotStep {
  const s = RADIAL_SLOTS[from];
  const to = findRadialByDir(mat3Vec(rot, s.dir));
  if (to < 0) throw new Error('Geared Mixup move table: missing rotated slot');
  const m = mat3Mul(mat3Transpose(RADIAL_SLOTS[to].frame), mat3Mul(rot, s.frame));
  const dk = ((Math.round(Math.atan2(m[3], m[0]) / (Math.PI / 2)) % 4) + 4) % 4;
  return { to, dk: (((dk + spin) % 4) + 4) % 4 };
}

function buildTable(face: Face, dir: 1 | -1): QuarterTable {
  const n = FACE_NORMAL[face];
  const faceRot = roundMat(axisAngleMat3(n, dir * QUARTER));
  const ringRot = axisAngleMat3(n, dir * QUARTER * RING_RATIO);
  const cornerRot = CUBE_GROUP.indexOf(faceRot);
  const radial = RADIAL_SLOTS.map((s, i) =>
    inFaceLayer(s.dir, face)
      ? stepRadial(i, faceRot, 0)
      : inRingOf(s.dir, face)
        ? stepRadial(i, ringRot, dir * GEAR_SPIN_PER_QUARTER)
        : null,
  );
  return { face, dir, cornerRot, radial };
}

const TABLES = new Map<string, QuarterTable>();
for (const f of FACES) {
  for (const d of [1, -1] as const) TABLES.set(`${f}${d}`, buildTable(f, d));
}

export function quarterTable(face: Face, dir: 1 | -1): QuarterTable {
  return TABLES.get(`${face}${dir}`)!;
}
