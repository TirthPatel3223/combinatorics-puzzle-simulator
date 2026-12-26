/**
 * The puzzle's position: how every piece has been rotated from its solved place, as an index into the
 * 60-element rotation group (geometry.ts), so turns never drift however long a scramble is.
 *
 * A turn carries the pieces now in that layer of the face: those that a layer of the same depth on some home
 * face holds, where the piece's pose has turned that home face onto this one. Nothing is compared by
 * distance. Nothing ever blocks, so any move applies to any state.
 *
 * No turn here moves a cap off its face, so the caps say which colour every face is. "Solved" is still scored
 * as the best of the 60 ways of holding the puzzle, as on the other minxes.
 */

import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import { LAYERS } from './config';
import { FACES, FACE_COUNT, GROUP, GROUP_SIZE, type Move, MUL, faceOfPoint, moveElement } from './geometry';
import { NONE, PIECES, PIECE_COUNT } from './pieces';

/** SPOT[g * 12 + f]: the face that face f's normal is turned to by group element g. */
const SPOT: Int8Array = (() => {
  const t = new Int8Array(GROUP_SIZE * FACE_COUNT);
  for (let g = 0; g < GROUP_SIZE; g++) {
    for (let f = 0; f < FACE_COUNT; f++) t[g * FACE_COUNT + f] = faceOfPoint(mat3Vec(GROUP[g], FACES[f].n));
  }
  return t;
})();

/** For every layer and piece, the home faces that have the piece in that layer. */
const HELD: readonly (readonly (readonly number[])[])[] = Array.from({ length: LAYERS }, (_, layer) =>
  PIECES.map((p) => p.layers.flatMap((l, f) => (l === layer ? [f] : []))),
);

export class Kilominx8State {
  private constructor(
    /** Group element of every piece: its rotation from the solved place. */
    private readonly poses: Int16Array,
  ) {}

  static solved(): Kilominx8State {
    return new Kilominx8State(new Int16Array(PIECE_COUNT));
  }

  clone(): Kilominx8State {
    return new Kilominx8State(this.poses.slice());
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
    return mat3Vec(this.pose(piece), PIECES[piece].dir);
  }

  /** The face that face `home` of the piece now points to. */
  spot(piece: number, home: number): number {
    return SPOT[this.poses[piece] * FACE_COUNT + home];
  }

  /** The layer of face f that the piece is now in, or NONE. */
  layer(piece: number, f: number): number {
    const home = PIECES[piece].layers.findIndex((l, h) => l !== NONE && this.spot(piece, h) === f);
    return home < 0 ? NONE : PIECES[piece].layers[home];
  }

  /** The pieces a move carries. */
  members(move: Pick<Move, 'face' | 'layer'>): number[] {
    const out: number[] = [];
    const held = HELD[move.layer];
    for (let i = 0; i < PIECE_COUNT; i++) {
      const g = this.poses[i] * FACE_COUNT;
      if (held[i].some((home) => SPOT[g + home] === move.face)) out.push(i);
    }
    return out;
  }

  apply(move: Move): void {
    const g = moveElement(move) * GROUP_SIZE;
    for (const i of this.members(move)) this.poses[i] = MUL[g + this.poses[i]];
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
