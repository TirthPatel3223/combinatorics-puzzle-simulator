import { FACES, FACE_COUNT, GROUP, GROUP_SIZE, MUL, type Move, faceOfPoint, moveElement } from '../petaminx/geometry';
import { type Vec3, mat3Vec } from '../puzzle/vec';
import { type BigminxModel, slabOf } from './model';

/** SPOT[g * 12 + f]: the face that the normal of face f is turned to by rotation g. */
export const SPOT: Int8Array = Int8Array.from({ length: GROUP_SIZE * FACE_COUNT }, (_, i) => faceOfPoint(mat3Vec(GROUP[Math.floor(i / FACE_COUNT)], FACES[i % FACE_COUNT].n)));

/**
 * How every piece has been turned from its solved place, as an index into the 60 rotations: turns never drift. Nothing
 * ever blocks. A turn of the middle layer carries centres to other faces, so the puzzle counts as solved when its twelve
 * faces are twelve single colours, however it is held.
 */
export class BigminxState {
  private constructor(readonly model: BigminxModel, private readonly poses: Uint8Array, private readonly points: Vec3[]) {}

  static solved(model: BigminxModel): BigminxState {
    return new BigminxState(model, new Uint8Array(model.pieces.length), model.pieces.map((p) => p.rep));
  }
  clone(): BigminxState {
    return new BigminxState(this.model, this.poses.slice(), [...this.points]);
  }
  pose(piece: number): number {
    return this.poses[piece];
  }
  /** The pieces a turn carries. */
  members(move: Pick<Move, 'face' | 'layer'>): number[] {
    const { cuts } = this.model.spec;
    const out: number[] = [];
    for (let i = 0; i < this.points.length; i++) if (slabOf(cuts, this.points[i], move.face) === move.layer) out.push(i);
    return out;
  }
  apply(move: Move, members = this.members(move)): void {
    const g = moveElement(move);
    for (const i of members) {
      this.poses[i] = MUL[g * GROUP_SIZE + this.poses[i]];
      this.points[i] = mat3Vec(GROUP[g], this.points[i]);
    }
  }
  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }
  /** Tiles off their face, held whichever of the 60 ways makes that fewest. */
  wrongStickers(): number {
    const { kinds, pieces } = this.model;
    const seen = new Int32Array(FACE_COUNT * FACE_COUNT);
    let total = 0;
    pieces.forEach((p, i) => {
      for (const s of kinds[p.kind].stickers) {
        const home = SPOT[p.home * FACE_COUNT + SPOT[s.turn * FACE_COUNT]];
        seen[SPOT[this.poses[i] * FACE_COUNT + home] * FACE_COUNT + home]++;
        total++;
      }
    });
    let best = 0;
    for (let r = 0; r < GROUP_SIZE; r++) {
      let right = 0;
      for (let home = 0; home < FACE_COUNT; home++) right += seen[SPOT[r * FACE_COUNT + home] * FACE_COUNT + home];
      best = Math.max(best, right);
    }
    return total - best;
  }
}
