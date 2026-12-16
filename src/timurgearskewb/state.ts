/**
 * The puzzle's position: how every piece has been rotated from its solved place, and how far each geared
 * corner's gear has turned in its carrier. The puzzle keeps its shape and no turn is ever blocked, so any
 * move applies to any state.
 *
 * There is no fixed core: turning one half of the cube is the same as turning the other half the same way
 * seen from its own corner, and then the whole cube. So "solved" and the sticker count ignore how the cube
 * is held.
 *
 * Gear: a turn about a diagonal also turns the gear of the geared corner now on that diagonal by one step
 * (60°), counter-clockwise seen from that corner when the turn is clockwise. The gear belongs to its
 * piece, so it keeps its own count when the piece is carried to another corner.
 */

import { FACE_IDS, FACE_NORMALS } from '../puzzle/pieces';
import { type Mat3, type Vec3, IDENTITY3, axisAngleMat3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { GEAR_STATES, GEAR_STEP, SUN_STEP, SUN_TEETH } from './config';
import { CORNERS, GEARED_CORNER, type Move, inHalf, moveRotation, turnPoint } from './geometry';
import { PIECES, PIECE_COUNT, cornerPiece } from './pieces';

const faceIndex = (n: Vec3): number => FACE_IDS.findIndex((f) => dot(FACE_NORMALS[f], n) > 0.5);

const matFromColumns = (a: Vec3, b: Vec3, c: Vec3): Mat3 => [
  a[0], b[0], c[0],
  a[1], b[1], c[1],
  a[2], b[2], c[2],
];

/** The 24 rotations of the cube. */
export const CUBE_ROTATIONS: readonly Mat3[] = (() => {
  const units: Vec3[] = FACE_IDS.map((f) => FACE_NORMALS[f]);
  const out: Mat3[] = [];
  for (const x of units) {
    for (const y of units) {
      if (dot(x, y) !== 0) continue;
      const z: Vec3 = [x[1] * y[2] - x[2] * y[1] + 0, x[2] * y[0] - x[0] * y[2] + 0, x[0] * y[1] - x[1] * y[0] + 0];
      out.push(matFromColumns(x, y, z));
    }
  }
  return out;
})();

/** Rotation of a sun that has turned `teeth` teeth about its own outward axis. */
export const sunRotation = (face: Vec3, teeth: number): Mat3 => axisAngleMat3(face, teeth * SUN_STEP);

/** Rotation of a gear that has turned `steps` steps about the outward vertex of its home corner. */
export const gearRotation = (corner: number, steps: number): Mat3 =>
  axisAngleMat3(CORNERS[corner].vertex, steps * GEAR_STEP);

export class TimurGearSkewbState {
  private constructor(
    private readonly poses: Mat3[],
    private readonly points: Vec3[],
    /** Gear steps (0-5) of each geared corner's piece, by gear index. */
    private readonly steps: number[],
    /** Teeth (0-7) each sun has turned on its own axis, by piece index (0-5). */
    private readonly sunTeeth: number[],
  ) {}

  static solved(): TimurGearSkewbState {
    return new TimurGearSkewbState(
      PIECES.map(() => IDENTITY3),
      PIECES.map((p) => p.rep),
      [0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0],
    );
  }

  clone(): TimurGearSkewbState {
    return new TimurGearSkewbState([...this.poses], [...this.points], [...this.steps], [...this.sunTeeth]);
  }

  /** Rotation of the piece's cell from its solved place. */
  pose(piece: number): Mat3 {
    return this.poses[piece];
  }

  point(piece: number): Vec3 {
    return this.points[piece];
  }

  /** Steps the gear of the geared piece with this gear index has turned in its carrier. */
  gearSteps(gear: number): number {
    return this.steps[gear];
  }

  /** Teeth a sun (piece 0-5) has turned on its own axis, counter-clockwise seen from outside. */
  sunSteps(piece: number): number {
    return this.sunTeeth[piece];
  }

  /** The three suns around the corner being turned: the suns of the turning half. */
  gearSuns(move: Pick<Move, 'corner'>): number[] {
    const v = CORNERS[move.corner].vertex;
    const out: number[] = [];
    for (let i = 0; i < 6; i++) if (dot(this.points[i], v) > 0.5) out.push(i);
    return out;
  }

  /** The pieces a move carries. */
  members(move: Pick<Move, 'corner'>): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (inHalf(this.points[i], move.corner)) out.push(i);
    return out;
  }

  /** The piece whose gear a move turns: the geared one now at the geared corner of its diagonal. */
  gearPiece(move: Pick<Move, 'corner'>): number {
    const v = CORNERS[GEARED_CORNER[CORNERS[move.corner].diagonal]].vertex;
    let best = -1;
    let bestDot = -Infinity;
    for (let i = 0; i < PIECE_COUNT; i++) {
      if (PIECES[i].gear < 0) continue;
      const d = dot(this.points[i], v);
      if (d > bestDot) {
        bestDot = d;
        best = i;
      }
    }
    if (best >= 0) return best;
    throw new Error('no geared piece at the geared corner');
  }

  apply(move: Move): void {
    const gearPiece = this.gearPiece(move);
    for (const i of this.gearSuns(move)) this.sunTeeth[i] = (((this.sunTeeth[i] - move.dir) % SUN_TEETH) + SUN_TEETH) % SUN_TEETH;
    const r = moveRotation(move);
    for (const i of this.members(move)) {
      this.poses[i] = mat3Mul(r, this.poses[i]);
      this.points[i] = turnPoint(this.points[i], move);
    }
    const g = PIECES[gearPiece].gear;
    this.steps[g] = (((this.steps[g] + move.dir) % GEAR_STATES) + GEAR_STATES) % GEAR_STATES;
  }

  /** World normal of a sticker of the piece, in the current position. */
  stickerNormal(piece: number, sticker: number): Vec3 {
    const p = PIECES[piece];
    const s = p.stickers[sticker];
    const home = s.onGear ? mat3Vec(gearRotation(p.corner, this.steps[p.gear]), s.normal) : s.normal;
    return mat3Vec(this.poses[piece], home);
  }

  /** Is every face a single colour, every gear in line? */
  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }

  /**
   * Stickers off their face, with the cube held whichever of its 24 ways makes that fewest. A sticker
   * on a gear that is a step out of line faces no face at all and always counts.
   */
  wrongStickers(): number {
    // seen[at][home]: stickers now facing `at` that belong on `home`
    const seen = FACE_IDS.map(() => new Array<number>(6).fill(0));
    let total = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      PIECES[i].stickers.forEach((s, k) => {
        total++;
        const n = this.stickerNormal(i, k);
        const at = FACE_IDS.findIndex((f) => dot(FACE_NORMALS[f], n) > 0.99);
        if (at >= 0) seen[at][faceIndex(s.normal)]++;
      });
    }
    let best = 0;
    for (const r of CUBE_ROTATIONS) {
      let right = 0;
      for (let home = 0; home < 6; home++) right += seen[faceIndex(mat3Vec(r, FACE_NORMALS[FACE_IDS[home]]))][home];
      best = Math.max(best, right);
    }
    return total - best;
  }
}

export { cornerPiece };
