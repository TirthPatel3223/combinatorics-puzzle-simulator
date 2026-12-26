/**
 * The puzzle's position: how every piece has been rotated from its solved place, as an index into the
 * 12-element rotation group (geometry.ts), so turns never drift.
 *
 * Nothing ever blocks, so any move applies to any state. The four tips and four axial pieces only spin
 * where they are and every edge is different, so the puzzle is solved exactly when every piece is back
 * to no rotation: there is no second way of holding it that looks solved.
 */

import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import { FACES, GROUP, GROUP_SIZE, type Move, MUL, carries, faceOfNormal, moveElement } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

/** Home face of every sticker, per piece. */
const HOME: readonly (readonly number[])[] = PIECES.map((p) => p.stickers.map((s) => s.face));

/** SPOT[g * 4 + f]: the face that face f's normal is turned to by group element g. */
const SPOT: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * 4);
  for (let g = 0; g < GROUP_SIZE; g++) {
    for (let f = 0; f < 4; f++) t[g * 4 + f] = faceOfNormal(mat3Vec(GROUP[g], FACES[f].n));
  }
  return t;
})();

export class PyraminxState {
  private constructor(
    /** Group element of every piece: its rotation from the solved place. */
    private readonly poses: Int8Array,
    /** Current representative point of every piece. */
    private readonly points: Vec3[],
  ) {}

  static solved(): PyraminxState {
    return new PyraminxState(
      new Int8Array(PIECE_COUNT),
      PIECES.map((p) => p.rep),
    );
  }

  clone(): PyraminxState {
    return new PyraminxState(this.poses.slice(), [...this.points]);
  }

  /** Group element index of the piece's rotation from its solved place. */
  poseIndex(piece: number): number {
    return this.poses[piece];
  }

  /** Rotation of the piece from its solved place. */
  pose(piece: number): Mat3 {
    return GROUP[this.poses[piece]];
  }

  point(piece: number): Vec3 {
    return this.points[piece];
  }

  /** The pieces a move carries. */
  members(move: Pick<Move, 'v' | 'tip'>): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (carries(this.points[i], move)) out.push(i);
    return out;
  }

  apply(move: Move): void {
    const g = moveElement(move);
    const r = GROUP[g];
    for (const i of this.members(move)) {
      this.poses[i] = MUL[g * GROUP_SIZE + this.poses[i]];
      this.points[i] = mat3Vec(r, this.points[i]);
    }
  }

  isSolved(): boolean {
    return this.poses.every((g, i) => g === 0 || PIECES[i].kind === 'core');
  }

  /** Stickers that are not on the face of their colour. */
  wrongStickers(): number {
    let wrong = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      for (const home of HOME[i]) if (SPOT[this.poses[i] * 4 + home] !== home) wrong++;
    }
    return wrong;
  }
}
