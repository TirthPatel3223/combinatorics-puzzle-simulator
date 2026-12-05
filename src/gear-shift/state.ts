/**
 * Exact discrete state model for Gear Shift.
 *
 * State is the 8-tuple of corner tooth orientations:
 *   - Large corners (0..3): ori[i] in {0..7} (each step = +45° CCW around outward body diagonal)
 *   - Small corners (4..7): ori[i] in {0..4} (each step = +72° CCW around outward body diagonal)
 *
 * Because every move advances 2 large corners by +k (mod 8) and 2 small corners by -k (mod 5)
 * (or all 4 large +k and all 4 small -k for G):
 *   1. All moves commute (abelian group!).
 *   2. sum(ori[0..3]) ≡ 0 (mod 2) is an exact invariant.
 *   3. Exact reachable state space = (8^4 / 2) * 5^4 = 1,280,000 states (Jaap's Puzzle Page).
 */

import { CORNERS, FACE_CORNERS } from './geometry';
import type { Move, MoveTarget } from './notation';

export function moveCornerIndices(target: MoveTarget): readonly number[] {
  return target === 'G' ? [0, 1, 2, 3, 4, 5, 6, 7] : FACE_CORNERS[target];
}

export class GearShiftState {
  /** Discrete tooth orientation for each of the 8 corners: 0..7 for large, 0..4 for small. */
  readonly ori: readonly number[];

  private constructor(ori: readonly number[]) {
    this.ori = ori;
  }

  static solved(): GearShiftState {
    return new GearShiftState([0, 0, 0, 0, 0, 0, 0, 0]);
  }

  static fromOrientations(ori: readonly number[]): GearShiftState {
    if (ori.length !== 8) throw new Error('GearShiftState requires 8 corner orientations.');
    const norm = ori.map((v, i) => {
      const mod = CORNERS[i]!.teeth;
      return ((Math.trunc(v) % mod) + mod) % mod;
    });
    return new GearShiftState(norm);
  }

  clone(): GearShiftState {
    return new GearShiftState([...this.ori]);
  }

  apply(move: Move): GearShiftState {
    const next = [...this.ori];
    for (const idx of moveCornerIndices(move.target)) {
      const c = CORNERS[idx]!;
      if (c.kind === 'large') {
        next[idx] = (((next[idx]! + move.amount) % 8) + 8) % 8;
      } else {
        // Meshed small gear turns in the opposite outward sense (-amount teeth mod 5)
        next[idx] = (((next[idx]! - move.amount) % 5) + 5) % 5;
      }
    }
    return new GearShiftState(next);
  }

  applySequence(moves: readonly Move[]): GearShiftState {
    let s: GearShiftState = this;
    for (const m of moves) s = s.apply(m);
    return s;
  }

  isSolved(): boolean {
    return this.ori.every((v) => v === 0);
  }

  /** Number of corners flush with the cube faces (0..8). */
  alignedCorners(): number {
    let n = 0;
    for (const v of this.ori) if (v === 0) n++;
    return n;
  }

  /** Exact parity invariant: always 0 for all reachable states. */
  largeParity(): 0 | 1 {
    return ((this.ori[0]! + this.ori[1]! + this.ori[2]! + this.ori[3]!) & 1) as 0 | 1;
  }

  /**
   * Signed outward rotation angle (radians) of corner `idx` in this state.
   * Large: ori * 45°; Small: ori * 72° (note ori stores CCW tooth steps directly!).
   */
  cornerAngle(idx: number): number {
    const c = CORNERS[idx]!;
    return (this.ori[idx]! * (2 * Math.PI)) / c.teeth;
  }

  key(): string {
    return this.ori.join(',');
  }

  equals(other: GearShiftState): boolean {
    for (let i = 0; i < 8; i++) if (this.ori[i] !== other.ori[i]) return false;
    return true;
  }
}
