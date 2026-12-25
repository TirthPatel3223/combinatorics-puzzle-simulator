/**
 * The puzzle's position: how every piece has been rotated from its solved place, as an index into the
 * 60-element rotation group, so turns never drift.
 *
 * Nothing ever blocks. Turning a face moves exactly half the puzzle, so the same position can be held in
 * different ways (U followed by D' is just the whole puzzle turned). "Solved" is therefore judged up to a
 * rotation of the whole: every sticker on the side where one of the 60 rotations of the solved puzzle has
 * it. Without the wall dots a centre's own twist cannot be seen; with them it can.
 */

import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import { FACES, FACE_COUNT, GROUP, GROUP_SIZE, type Move, MUL, carries, faceOfPoint, moveElement, moveRotation } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

/** SPOT[g * 12 + f]: the face that face f's normal is turned to by group element g. */
export const SPOT: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * FACE_COUNT);
  for (let g = 0; g < GROUP_SIZE; g++) {
    for (let f = 0; f < FACE_COUNT; f++) t[g * FACE_COUNT + f] = faceOfPoint(mat3Vec(GROUP[g], FACES[f].n));
  }
  return t;
})();

export class VoidState {
  private constructor(
    private readonly poses: Int16Array,
    private readonly points: Vec3[],
  ) {}

  static solved(): VoidState {
    return new VoidState(
      new Int16Array(PIECE_COUNT),
      PIECES.map((p) => p.rep),
    );
  }

  clone(): VoidState {
    return new VoidState(this.poses.slice(), [...this.points]);
  }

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

  /** The 16 pieces a move carries: 6 centres and 10 corners. */
  members(move: Pick<Move, 'face'>): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (carries(this.points[i], move)) out.push(i);
    return out;
  }

  apply(move: Move): void {
    const g = moveElement(move);
    const r = moveRotation(move);
    for (const i of this.members(move)) {
      this.poses[i] = MUL[g * GROUP_SIZE + this.poses[i]];
      this.points[i] = mat3Vec(r, this.points[i]);
    }
  }

  /**
   * The way of holding the solved puzzle that agrees with the most stickers, and how many stickers it
   * leaves off their side. `dots` counts the wall dots too.
   */
  bestFit(dots: boolean): { rotation: number; wrong: number } {
    // seen[at * 12 + home]: stickers now on side `at` that belong on `home`
    const seen = new Int16Array(FACE_COUNT * FACE_COUNT);
    let total = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      const g = this.poses[i] * FACE_COUNT;
      for (const s of PIECES[i].stickers) {
        if (s.kind === 'dot' && !dots) continue;
        seen[SPOT[g + s.home] * FACE_COUNT + s.home]++;
        total++;
      }
    }
    let best = -1;
    let rotation = 0;
    for (let r = 0; r < GROUP_SIZE; r++) {
      let right = 0;
      for (let home = 0; home < FACE_COUNT; home++) right += seen[SPOT[r * FACE_COUNT + home] * FACE_COUNT + home];
      if (right > best) {
        best = right;
        rotation = r;
      }
    }
    return { rotation, wrong: total - best };
  }

  wrongStickers(dots = true): number {
    return this.bestFit(dots).wrong;
  }

  isSolved(dots = true): boolean {
    return this.wrongStickers(dots) === 0;
  }
}
