/**
 * The puzzle's position: how every piece has been rotated from its solved place, as an index into the
 * 60-element rotation group (geometry.ts), so turns never drift however long a scramble is.
 *
 * A turn of face f carries the pieces now in that layer of f: those whose level on some home face,
 * rotated by the piece's pose onto f, is the layer's. Nothing is compared by distance. Nothing ever
 * blocks, so any move applies to any state. "Solved" means 12 single-coloured faces, scored the best of
 * the 60 ways of holding the puzzle. The black pieces have no stickers, so where they are never counts.
 */

import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import { FACES, FACE_COUNT, GROUP, GROUP_SIZE, type Move, MUL, faceOfPoint, moveElement, movedLevel } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

/** SPOT[g * 12 + f]: the face that face f's normal is turned to by group element g. */
const SPOT: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * FACE_COUNT);
  for (let g = 0; g < GROUP_SIZE; g++) {
    for (let f = 0; f < FACE_COUNT; f++) t[g * FACE_COUNT + f] = faceOfPoint(mat3Vec(GROUP[g], FACES[f].n));
  }
  return t;
})();

/** For every piece, the home faces it has a level 2 and a level 1 on. */
const HELD: readonly (readonly (readonly number[])[])[] = PIECES.map((p) => [p.second, p.outer]);

export class MasterKilominxState {
  private constructor(
    /** Group element of every piece: its rotation from the solved place. */
    private readonly poses: Int16Array,
  ) {}

  static solved(): MasterKilominxState {
    return new MasterKilominxState(new Int16Array(PIECE_COUNT));
  }

  clone(): MasterKilominxState {
    return new MasterKilominxState(this.poses.slice());
  }

  /** Group element index of the piece's rotation from its solved place. */
  poseIndex(piece: number): number {
    return this.poses[piece];
  }

  /** Rotation of the piece from its solved place. */
  pose(piece: number): Mat3 {
    return GROUP[this.poses[piece]];
  }

  /** Where the middle of the piece is now, as a unit direction. */
  direction(piece: number): Vec3 {
    return mat3Vec(GROUP[this.poses[piece]], PIECES[piece].dir);
  }

  /** The face that face `face` of the piece's home now points to. */
  spot(piece: number, face: number): number {
    return SPOT[this.poses[piece] * FACE_COUNT + face];
  }

  /** The level of the piece on face f, where it now is. */
  level(piece: number, f: number): 0 | 1 | 2 {
    const g = this.poses[piece] * FACE_COUNT;
    const p = PIECES[piece];
    for (const home of p.outer) if (SPOT[g + home] === f) return 2;
    for (const home of p.second) if (SPOT[g + home] === f) return 1;
    return 0;
  }

  /** The pieces a move carries. */
  members(move: Pick<Move, 'face' | 'layer'>): number[] {
    const out: number[] = [];
    const which = movedLevel(move.layer) - 1;
    for (let i = 0; i < PIECE_COUNT; i++) {
      const g = this.poses[i] * FACE_COUNT;
      if (HELD[i][which].some((home) => SPOT[g + home] === move.face)) out.push(i);
    }
    return out;
  }

  apply(move: Move): void {
    const g = moveElement(move);
    for (const i of this.members(move)) this.poses[i] = MUL[g * GROUP_SIZE + this.poses[i]];
  }

  /** Is every face a single colour, however the puzzle is held? */
  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }

  /** Stickers off their face, with the puzzle held whichever of its 60 ways makes that fewest. */
  wrongStickers(): number {
    // seen[at * 12 + home]: stickers now facing `at` that belong on `home`
    const seen = new Int16Array(FACE_COUNT * FACE_COUNT);
    let total = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      for (const home of PIECES[i].stickers) {
        seen[this.spot(i, home) * FACE_COUNT + home]++;
        total++;
      }
    }
    let best = 0;
    for (let r = 0; r < GROUP_SIZE; r++) {
      let right = 0;
      for (let home = 0; home < FACE_COUNT; home++) right += seen[SPOT[r * FACE_COUNT + home] * FACE_COUNT + home];
      best = Math.max(best, right);
    }
    return total - best;
  }
}

