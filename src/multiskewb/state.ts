/**
 * The puzzle's position: how every piece has been rotated from its solved place. The puzzle keeps its
 * shape and no turn is ever blocked, so any move applies to any state. The core never moves.
 */

import { type Mat3, type Vec3, IDENTITY3, distance, mat3Mul, mat3Vec } from '../puzzle/vec';
import { FACE_NORMAL, type Move, moveRotation } from './geometry';
import { PIECES, PIECE_COUNT, rotatedCaps } from './pieces';

/** Outward normals of each piece's stickers when solved. */
const NORMALS: readonly (readonly Vec3[])[] = PIECES.map((p) => p.colors.map((f) => FACE_NORMAL[f]));

export class MultiSkewbState {
  private constructor(
    private readonly poses: Mat3[],
    /** The corners whose turns carry each piece where it now is. */
    private readonly carried: (readonly number[])[],
  ) {}

  static solved(): MultiSkewbState {
    return new MultiSkewbState(
      PIECES.map(() => IDENTITY3),
      PIECES.map((p) => p.caps),
    );
  }

  clone(): MultiSkewbState {
    return new MultiSkewbState([...this.poses], [...this.carried]);
  }

  /** Rotation of the piece from its solved place. */
  pose(piece: number): Mat3 {
    return this.poses[piece];
  }

  /** The corners whose turns carry the piece now. */
  caps(piece: number): readonly number[] {
    return this.carried[piece];
  }

  /** The pieces that turning `corner` carries. */
  members(corner: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (this.carried[i].includes(corner)) out.push(i);
    return out;
  }

  apply(move: Move): void {
    const rot = moveRotation(move);
    for (const i of this.members(move.corner)) {
      this.poses[i] = mat3Mul(rot, this.poses[i]);
      this.carried[i] = rotatedCaps(this.carried[i], rot);
    }
  }

  /** Does every sticker face the way its colour belongs? */
  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }

  /** Number of stickers showing on a face that is not their colour's. */
  wrongStickers(): number {
    let n = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      for (const normal of NORMALS[i]) if (distance(mat3Vec(this.poses[i], normal), normal) > 1e-6) n++;
    }
    return n;
  }
}
