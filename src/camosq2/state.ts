/**
 * The 2×2×6 SQ2 as a 2×2×2 whose corners carry wedges.
 *
 * Every corner is a quarter of three layers: a brick in the middle, four wedges of 22.5° outside it and four more inside. So a
 * corner is long in one direction, its axis. The six halves turn by 90° like a 2×2×2's, whatever shape that gives, since no piece
 * ever lies across the three planes in the middle. On a side where all four corners point outwards, their sixteen outer wedges form
 * a ring that turns by itself in steps of 22.5°, and so do the sixteen inner ones. That is the puzzle's Square-2.
 *
 * A wedge's place is a corner and one of four slots, counted counter-clockwise as seen from the end the corner points at. A half
 * turn carries the corners with everything in them, so the slots only change when a ring turns.
 */

import { type Mat3, type Vec3, IDENTITY3, axisAngleMat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';

export type FaceName = 'U' | 'D' | 'R' | 'L' | 'F' | 'B';
export const FACES: readonly FaceName[] = ['U', 'D', 'R', 'L', 'F', 'B'];
export const FACE_AXES: Readonly<Record<FaceName, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

/** Which ring of wedges: the outer one is the end of the puzzle, the inner one lies next to its middle. */
export type Ring = 'o' | 'i';
export const RINGS: readonly Ring[] = ['o', 'i'];

export type Move =
  /** A half of the puzzle by quarter turns, clockwise seen from that side. */
  | { readonly kind: 'half'; readonly face: FaceName; readonly amount: 1 | 2 | -1 }
  /** A ring of wedges by steps of 22.5°, from -7 to 8, clockwise seen from that side. */
  | { readonly kind: 'ring'; readonly face: FaceName; readonly ring: Ring; readonly steps: number };

export const CORNERS = 8;
/** Wedges (and places for them) in each corner's quarter of a ring, and in a whole ring. */
export const SLOTS = 4;
export const RING_SLOTS = 16;
export const WEDGES = CORNERS * SLOTS;
export const STEP_DEGREES = 22.5;

/** Where a corner sits in the solved puzzle: -1 or 1 along x, y and z. */
export const homeOf = (corner: number): Vec3 => [corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1];

/** The two walls of a corner, first and second counter-clockwise, and the direction it points in, as the columns of a rotation. */
export function homeFrame(corner: number): Mat3 {
  const [x, y, z] = homeOf(corner);
  const first: Vec3 = -x * z === y ? [x, 0, 0] : [0, 0, z];
  const second: Vec3 = -x * z === y ? [0, 0, z] : [x, 0, 0];
  const axis: Vec3 = [0, y, 0];
  return [first[0], second[0], axis[0], first[1], second[1], axis[1], first[2], second[2], axis[2]];
}
const FRAMES: readonly Mat3[] = Array.from({ length: CORNERS }, (_, c) => homeFrame(c));
const column = (m: Mat3, i: 0 | 1 | 2): Vec3 => [m[i], m[3 + i], m[6 + i]];
const round = (m: Mat3): Mat3 => m.map((v) => Math.round(v) + 0) as unknown as Mat3;

const QUARTER: Readonly<Record<FaceName, readonly Mat3[]>> = Object.fromEntries(
  FACES.map((f) => [f, [0, 1, 2, 3].map((q) => round(axisAngleMat3(FACE_AXES[f], (-q * Math.PI) / 2)))]),
) as unknown as Record<FaceName, readonly Mat3[]>;

export const wrapSteps = (n: number): number => {
  const m = ((n % RING_SLOTS) + RING_SLOTS) % RING_SLOTS;
  return m > RING_SLOTS / 2 ? m - RING_SLOTS : m;
};
export const half = (face: FaceName, amount: 1 | 2 | -1): Move => ({ kind: 'half', face, amount });
export const ringTurn = (face: FaceName, ring: Ring, steps: number): Move => ({ kind: 'ring', face, ring, steps: wrapSteps(steps) });

export function invertMove(m: Move): Move {
  if (m.kind === 'half') return m.amount === 2 ? m : half(m.face, -m.amount as 1 | -1);
  return ringTurn(m.face, m.ring, -m.steps);
}

export class CamoState {
  private constructor(
    /** How far every corner has been carried from its home. */
    readonly turned: Mat3[],
    /** The wedge in every slot of each ring: slot k of corner c is number 4c + k, and so is the wedge that starts there. */
    readonly wedges: Readonly<Record<Ring, number[]>>,
  ) {}

  static solved(): CamoState {
    const ids = () => Array.from({ length: WEDGES }, (_, i) => i);
    return new CamoState(new Array<Mat3>(CORNERS).fill(IDENTITY3), { o: ids(), i: ids() });
  }

  clone(): CamoState {
    return new CamoState([...this.turned], { o: [...this.wedges.o], i: [...this.wedges.i] });
  }

  /** The corner's walls and the direction it points in, where it is now. */
  frame(corner: number): Mat3 {
    return round(mat3Mul(this.turned[corner], FRAMES[corner]));
  }

  axisOf(corner: number): Vec3 {
    return column(this.frame(corner), 2);
  }

  /** The four corners of a half. */
  cornersOn(face: FaceName): number[] {
    const n = FACE_AXES[face];
    return Array.from({ length: CORNERS }, (_, c) => c).filter((c) => dot(mat3Vec(this.turned[c], homeOf(c)), n) > 0);
  }

  /** All four corners on this side point outwards, so that its wedges form rings. */
  ringFree(face: FaceName): boolean {
    return this.cornersOn(face).every((c) => dot(this.axisOf(c), FACE_AXES[face]) > 0.5);
  }

  freeFaces(): FaceName[] {
    return FACES.filter((f) => this.ringFree(f));
  }

  /** The sixteen slots of a side's ring, counter-clockwise seen from that side. */
  ringSlots(face: FaceName): number[] {
    const left = this.cornersOn(face);
    const out: number[] = [];
    let at = left[0];
    for (let n = 0; n < 4; n++) {
      for (let k = 0; k < SLOTS; k++) out.push(at * SLOTS + k);
      const second = column(this.frame(at), 1);
      at = left.find((c) => dot(column(this.frame(c), 0), second) > 0.5)!;
    }
    return out;
  }

  canMove(m: Move): boolean {
    return m.kind === 'half' || this.ringFree(m.face);
  }

  apply(m: Move): void {
    if (m.kind === 'half') {
      const q = QUARTER[m.face][(m.amount + 4) % 4];
      for (const c of this.cornersOn(m.face)) this.turned[c] = round(mat3Mul(q, this.turned[c]));
      return;
    }
    if (!this.ringFree(m.face)) throw new Error(`The ring on ${m.face} is not whole: all four corners there have to point outwards`);
    const slots = this.ringSlots(m.face);
    const ring = this.wedges[m.ring];
    const held = slots.map((s) => ring[s]);
    held.forEach((w, i) => (ring[slots[(i - m.steps + 2 * RING_SLOTS) % RING_SLOTS]] = w));
  }

  /** The turn that carries a wedge from its home to where it is. */
  wedgeMatrix(ring: Ring, slot: number): Mat3 {
    const c = slot >> 2;
    const wedge = this.wedges[ring][slot];
    const from = wedge >> 2;
    const spin = axisAngleMat3([0, 0, 1], ((((slot & 3) - (wedge & 3)) * STEP_DEGREES) * Math.PI) / 180);
    return mat3Mul(this.frame(c), mat3Mul(spin, mat3Transpose(FRAMES[from])));
  }

  /** The outline is the 2×2×6 again: all corners along one line, and every wedge where its shape fits. */
  isCuboid(): boolean {
    const a = this.axisOf(0);
    for (let c = 1; c < CORNERS; c++) if (Math.abs(dot(a, this.axisOf(c))) < 0.5) return false;
    return RINGS.every((r) => this.wedges[r].every((w, s) => (w & 3) === (s & 3)));
  }

  /** The cuboid with one colour on each side. Pieces that look the same may have changed places. */
  isSolved(): boolean {
    if (!this.isCuboid()) return false;
    const shown = new Map<string, string>();
    const show = (side: Vec3, colour: Vec3) => {
      const key = side.map(Math.round).join();
      const was = shown.get(key);
      if (was === undefined) shown.set(key, colour.join());
      return was === undefined || was === colour.join();
    };
    for (let c = 0; c < CORNERS; c++) {
      const now = this.frame(c);
      for (const i of [0, 1] as const) if (!show(column(now, i), column(FRAMES[c], i))) return false;
      for (const r of RINGS) {
        for (let k = 0; k < SLOTS; k++) {
          const from = FRAMES[this.wedges[r][c * SLOTS + k] >> 2];
          const wall = k < 2 ? 0 : 1;
          if (!show(column(now, wall), column(from, wall))) return false;
          if (r === 'o' && !show(column(now, 2), column(from, 2))) return false;
        }
      }
    }
    return true;
  }

  /** Neighbouring wedges in the slots that belong together, out of 48 pairs: 48 when solved, about 1.5 when well mixed. */
  pairs(): number {
    let n = 0;
    for (const r of RINGS) {
      this.wedges[r].forEach((w, s) => {
        if ((s & 3) < 3 && this.wedges[r][s + 1] === w + 1 && (w & 3) < 3) n++;
      });
    }
    return n;
  }

  key(): string {
    return `${this.turned.map((m) => m.join('')).join('.')}|${this.wedges.o.join('.')}|${this.wedges.i.join('.')}`;
  }
}

/** The frames are rotations, not mirror images (their slots all count the same way round). */
export const frameIsProper = (corner: number): boolean => dot(cross(column(FRAMES[corner], 0), column(FRAMES[corner], 1)), column(FRAMES[corner], 2)) > 0.5;
