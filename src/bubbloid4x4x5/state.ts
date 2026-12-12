/**
 * The puzzle's position: where every piece is, as a placement x -> m x + t of its solved self.
 * The puzzle keeps its shape and no turn is ever blocked, so any move applies to any state.
 */

import { type Mat3, type Vec3, IDENTITY3, add, distance, mat3Mul, mat3Vec, sub } from '../puzzle/vec';
import { CORNERS, FACE_NORMAL, type Move, type Pose, inCorner, moveRotation, turnPoint } from './geometry';
import { PIECES, PIECE_COUNT, SHAPES } from './pieces';

const SOLVED_POSE: Pose = { m: IDENTITY3, t: [0, 0, 0] };

/** The placement after a turn, for a piece that the turn carries. */
export function turnPose(pose: Pose, move: Move): Pose {
  const p: Mat3 = moveRotation(move);
  const o = CORNERS[move.corner].origin;
  return { m: mat3Mul(p, pose.m), t: add(mat3Vec(p, sub(pose.t, o)), o) };
}

/** Outward normals of each piece's stickers when solved. */
const NORMALS: readonly (readonly Vec3[])[] = PIECES.map((p) => p.colors.map((f) => FACE_NORMAL[f]));

export class BubbloidState {
  private constructor(
    private readonly poses: Pose[],
    /** Current representative point of every piece. */
    private readonly points: Vec3[],
  ) {}

  static solved(): BubbloidState {
    return new BubbloidState(
      PIECES.map(() => SOLVED_POSE),
      PIECES.map((p) => p.rep),
    );
  }

  clone(): BubbloidState {
    return new BubbloidState([...this.poses], [...this.points]);
  }

  pose(piece: number): Pose {
    return this.poses[piece];
  }

  point(piece: number): Vec3 {
    return this.points[piece];
  }

  /** The pieces that turning `corner` carries. */
  members(corner: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (inCorner(this.points[i], corner)) out.push(i);
    return out;
  }

  apply(move: Move): void {
    for (const i of this.members(move.corner)) {
      this.poses[i] = turnPose(this.poses[i], move);
      this.points[i] = turnPoint(this.points[i], move);
    }
  }

  /** Does every sticker face the way its colour belongs? (Alike pieces may have traded places.) */
  isSolved(): boolean {
    return this.poses.every((pose, i) =>
      NORMALS[i].every((n) => distance(mat3Vec(pose.m, n), n) < 1e-6),
    );
  }

  /** Number of stickers showing on a face that is not their colour's. */
  wrongStickers(): number {
    let n = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      for (let k = 0; k < SHAPES[PIECES[i].kind].faces.length; k++) {
        if (distance(mat3Vec(this.poses[i].m, NORMALS[i][k]), NORMALS[i][k]) > 1e-6) n++;
      }
    }
    return n;
  }
}
