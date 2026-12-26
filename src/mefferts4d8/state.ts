/**
 * The puzzle's position: how every piece has been turned from its solved place, as an index into the 24 rotations.
 * Nothing ever blocks. The turning pieces are plain black, so only the tips count: the puzzle is solved when all eight
 * tips have been turned alike (that is the solved puzzle held another way).
 */

import { type Mat3, dot, mat3Vec } from '../puzzle/vec';
import { CORNERS, FACES, GROUP, GROUP_SIZE, MUL, type Move, type Part, cornerOf, moveElement } from './geometry';

/** SLOT[g * 8 + c]: where rotation g takes corner c. */
const SLOT = Int8Array.from({ length: GROUP_SIZE * 8 }, (_, i) => cornerOf(mat3Vec(GROUP[Math.floor(i / 8)], CORNERS[i % 8].dir)));

/** The twelve pairs of neighbouring corners. */
export const PAIRS: readonly (readonly [number, number])[] = CORNERS.flatMap((a, i) =>
  CORNERS.flatMap((b, j) => (j > i && a.signs.filter((v, k) => v !== b.signs[k]).length === 1 ? [[i, j] as const] : [])),
);

export class State {
  private constructor(private readonly poses: Int8Array) {}

  static solved(): State {
    return new State(new Int8Array(16));
  }

  clone(): State {
    return new State(this.poses.slice());
  }

  /** Index of the piece's rotation from its solved place. */
  poseIndex(piece: number): number {
    return this.poses[piece];
  }

  pose(piece: number): Mat3 {
    return GROUP[this.poses[piece]];
  }

  /** The corner the piece is at. */
  slot(piece: number): number {
    return SLOT[this.poses[piece] * 8 + (piece % 8)];
  }

  /** The pieces a move carries. */
  members(part: Part): number[] {
    const out: number[] = [];
    for (let i = part.tip ? 8 : 0; i < 16; i++) {
      const at = this.slot(i);
      if (part.tip ? at === part.i : dot(CORNERS[at].dir, FACES[part.i].dir) > 0) out.push(i);
    }
    return out;
  }

  apply(move: Move): void {
    const g = moveElement(move);
    for (const i of this.members(move)) this.poses[i] = MUL[g * GROUP_SIZE + this.poses[i]];
  }

  /** Tips that do not agree with the largest set of tips that do. */
  wrongTips(): number {
    const n = new Map<number, number>();
    for (let i = 8; i < 16; i++) n.set(this.poses[i], (n.get(this.poses[i]) ?? 0) + 1);
    return 8 - Math.max(...n.values());
  }

  isSolved(): boolean {
    return this.wrongTips() === 0;
  }

  /** Neighbouring tips still in their solved place beside each other, of 12. */
  pairsTogether(): number {
    return PAIRS.filter(([a, b]) => this.poses[a + 8] === this.poses[b + 8]).length;
  }
}
