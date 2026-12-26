/**
 * FTO position: each piece's rotation from its solved place, stored as an index into the
 * 24-element chiral octahedral group (geometry.ts) so turns never drift.
 *
 * Solved means every sticker sits on the face of its own colour. Because the three centre triangles
 * on any one face share the same colour, permuting them within that face keeps the puzzle solved.
 */

import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import { FACES, FACE_COUNT, GROUP, GROUP_SIZE, type Move, MUL, type Part, carries, faceOfNormal, moveElement } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

/** Home face of every sticker, per piece. */
const HOME: readonly (readonly number[])[] = PIECES.map((p) => p.stickers.map((s) => s.face));

/** SPOT[g * 8 + f]: the face that face f's normal is carried to by group element g. */
const SPOT: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * FACE_COUNT);
  for (let g = 0; g < GROUP_SIZE; g++) {
    for (let f = 0; f < FACE_COUNT; f++) t[g * FACE_COUNT + f] = faceOfNormal(mat3Vec(GROUP[g], FACES[f].n));
  }
  return t;
})();

export class FtoState {
  private constructor(
    private readonly poses: Int8Array,
    private readonly points: Vec3[],
  ) {}

  static solved(): FtoState {
    return new FtoState(
      new Int8Array(PIECE_COUNT),
      PIECES.map((p) => p.rep),
    );
  }

  clone(): FtoState {
    return new FtoState(this.poses.slice(), [...this.points]);
  }

  poseIndex(piece: number): number {
    return this.poses[piece];
  }

  pose(piece: number): Mat3 {
    return GROUP[this.poses[piece]];
  }

  point(piece: number): Vec3 {
    return this.points[piece];
  }

  /** Indices of all pieces carried by `move`. */
  members(move: Part): number[] {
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
    return this.wrongStickers() === 0;
  }

  /** Stickers not currently on the face of their home colour. */
  wrongStickers(): number {
    let wrong = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      for (const home of HOME[i]) if (SPOT[this.poses[i] * FACE_COUNT + home] !== home) wrong++;
    }
    return wrong;
  }
}
