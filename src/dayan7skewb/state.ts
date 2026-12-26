/**
 * The puzzle's position: how every piece has been rotated from its solved place. The puzzle keeps its
 * shape and no turn is ever blocked, so any move applies to any state.
 *
 * There is no fixed core: turning one half of the cube is the same as turning the other half the other
 * way and then the whole cube. So "solved" and the sticker count ignore how the cube is held.
 */

import { FACE_IDS, FACE_NORMALS } from '../puzzle/pieces';
import { type Mat3, type Vec3, IDENTITY3, dot, mat3Vec } from '../puzzle/vec';
import { type Move, inPart, moveRotation, turnPoint } from './geometry';
import { PIECES, PIECE_COUNT } from './pieces';

/** Outward normals of each piece's stickers when solved. */
const NORMALS: readonly (readonly Vec3[])[] = PIECES.map((p) => p.stickers.map((s) => FACE_NORMALS[s.face]));

const matFromColumns = (a: Vec3, b: Vec3, c: Vec3): Mat3 => [
  a[0], b[0], c[0],
  a[1], b[1], c[1],
  a[2], b[2], c[2],
];

/** The 24 rotations of the cube. */
export const CUBE_ROTATIONS: readonly Mat3[] = (() => {
  const units: Vec3[] = FACE_IDS.map((f) => FACE_NORMALS[f]);
  const out: Mat3[] = [];
  for (const x of units) {
    for (const y of units) {
      if (dot(x, y) !== 0) continue;
      const z: Vec3 = [x[1] * y[2] - x[2] * y[1] + 0, x[2] * y[0] - x[0] * y[2] + 0, x[0] * y[1] - x[1] * y[0] + 0];
      out.push(matFromColumns(x, y, z));
    }
  }
  return out;
})();

const faceIndex = (n: Vec3): number => FACE_IDS.findIndex((f) => dot(FACE_NORMALS[f], n) > 0.5);

export class Dayan7SkewbState {
  private constructor(
    private readonly poses: Mat3[],
    /** Current representative point of every piece. */
    private readonly points: Vec3[],
  ) {}

  static solved(): Dayan7SkewbState {
    return new Dayan7SkewbState(
      PIECES.map(() => IDENTITY3),
      PIECES.map((p) => p.rep),
    );
  }

  clone(): Dayan7SkewbState {
    return new Dayan7SkewbState([...this.poses], [...this.points]);
  }

  /** Rotation of the piece from its solved place. */
  pose(piece: number): Mat3 {
    return this.poses[piece];
  }

  point(piece: number): Vec3 {
    return this.points[piece];
  }

  /** The pieces that a move carries. */
  members(move: Pick<Move, 'corner' | 'depth'>): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) if (inPart(this.points[i], move.corner, move.depth)) out.push(i);
    return out;
  }

  apply(move: Move): void {
    const r = moveRotation(move);
    for (const i of this.members(move)) {
      const m = this.poses[i];
      this.poses[i] = [
        r[0] * m[0] + r[1] * m[3] + r[2] * m[6], r[0] * m[1] + r[1] * m[4] + r[2] * m[7], r[0] * m[2] + r[1] * m[5] + r[2] * m[8],
        r[3] * m[0] + r[4] * m[3] + r[5] * m[6], r[3] * m[1] + r[4] * m[4] + r[5] * m[7], r[3] * m[2] + r[4] * m[5] + r[5] * m[8],
        r[6] * m[0] + r[7] * m[3] + r[8] * m[6], r[6] * m[1] + r[7] * m[4] + r[8] * m[7], r[6] * m[2] + r[7] * m[5] + r[8] * m[8],
      ];
      this.points[i] = turnPoint(this.points[i], move);
    }
  }

  /** Is every face a single colour? */
  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }

  /** Stickers off their face, with the cube held whichever of its 24 ways makes that fewest. */
  wrongStickers(): number {
    // seen[at][home]: stickers now facing `at` that belong on `home`
    const seen = FACE_IDS.map(() => new Array<number>(6).fill(0));
    let total = 0;
    for (let i = 0; i < PIECE_COUNT; i++) {
      for (const home of NORMALS[i]) {
        seen[faceIndex(mat3Vec(this.poses[i], home))][faceIndex(home)]++;
        total++;
      }
    }
    let best = 0;
    for (const r of CUBE_ROTATIONS) {
      let right = 0;
      for (let home = 0; home < 6; home++) right += seen[faceIndex(mat3Vec(r, FACE_NORMALS[FACE_IDS[home]]))][home];
      best = Math.max(best, right);
    }
    return total - best;
  }
}
