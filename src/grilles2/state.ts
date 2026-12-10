/**
 * The puzzle's position: how every piece has been rotated from its solved place. Every turn is legal
 * from any position (the cuts never block a turn: see cells.ts), so any move applies to any state.
 */

import { type Mat3, type Vec3, IDENTITY3, distance, mat3Mul, mat3Vec } from '../puzzle/vec';
import { FACE_NORMAL, type Move, inRegion, moveRotation, turnPoint } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

/** Outward normals of each piece's stickers when solved. */
const NORMALS: readonly (readonly Vec3[])[] = PIECES.map((p) => p.colors.map((f) => FACE_NORMAL[f]));

export class GrillesState {
  private constructor(
    private readonly poses: Mat3[],
    /** Current representative point of every piece. */
    private readonly points: Vec3[],
  ) {}

  static solved(): GrillesState {
    return new GrillesState(
      PIECES.map(() => IDENTITY3),
      PIECES.map((p) => p.rep),
    );
  }

  clone(): GrillesState {
    return new GrillesState([...this.poses], [...this.points]);
  }

  /** Rotation of the piece from its solved place. */
  pose(piece: number): Mat3 {
    return this.poses[piece];
  }

  point(piece: number): Vec3 {
    return this.points[piece];
  }

  /** The pieces that a move carries. */
  members(move: Move): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (inRegion(this.points[i], move)) out.push(i);
    return out;
  }

  apply(move: Move): void {
    const r = moveRotation(move);
    for (const i of this.members(move)) {
      this.poses[i] = mat3Mul(r, this.poses[i]);
      this.points[i] = turnPoint(this.points[i], move);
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
