/**
 * The puzzle's position: how every piece has been rotated from its solved place, as an index into the
 * 60-element rotation group of the dodecahedron, so turns never drift however long a scramble is.
 *
 * Every turn is a third of a circle, which puts every cut back where it was, so nothing ever blocks and the
 * shape never changes. No other angle leads anywhere: a corner stopped part way only blocks its neighbours
 * (tests/curvydino4/engine.test.ts sweeps the whole circle). The core never moves, so the face centres
 * always show where each colour belongs.
 */

import type { Mat3 } from '../puzzle/vec';
import { AXIS_COUNT, AXIS_SPOT, FACE_COUNT, FACE_SPOT, GROUP, GROUP_SIZE, MUL, type Move, carries, moveElement } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

export class DinominxState {
  private constructor(private readonly poses: Int16Array) {}

  static solved(): DinominxState {
    return new DinominxState(new Int16Array(PIECE_COUNT));
  }

  clone(): DinominxState {
    return new DinominxState(this.poses.slice());
  }

  /** Group element index of the piece's rotation from its solved place. */
  poseIndex(piece: number): number {
    return this.poses[piece];
  }

  /** Rotation of the piece from its solved place. */
  pose(piece: number): Mat3 {
    return GROUP[this.poses[piece]];
  }

  /** Which layer of a corner the piece is in now: 2 outer, 1 inner, 0 neither. */
  level(piece: number, axis: number): 0 | 1 | 2 {
    const g = this.poses[piece] * AXIS_COUNT;
    const p = PIECES[piece];
    if (p.outer.some((a) => AXIS_SPOT[g + a] === axis)) return 2;
    return p.inner.some((a) => AXIS_SPOT[g + a] === axis) ? 1 : 0;
  }

  /** The face the piece's sticker of home face `face` is on now. */
  spot(piece: number, face: number): number {
    return FACE_SPOT[this.poses[piece] * FACE_COUNT + face];
  }

  /** The pieces a move carries. */
  members(move: Pick<Move, 'axis' | 'layer'>): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (carries(move.layer, this.level(i, move.axis))) out.push(i);
    return out;
  }

  apply(move: Move): void {
    const g = moveElement(move);
    for (const i of this.members(move)) this.poses[i] = MUL[g * GROUP_SIZE + this.poses[i]];
  }

  /** Stickers that are not on the face of their colour. */
  wrongStickers(): number {
    let n = 0;
    PIECES.forEach((p, i) => {
      for (const f of p.faces) if (this.spot(i, f) !== f) n++;
    });
    return n;
  }

  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }
}
