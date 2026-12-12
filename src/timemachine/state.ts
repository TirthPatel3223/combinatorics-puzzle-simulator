/**
 * The Time Machine as a permutation puzzle.
 *
 *  - 8 corners of a 2x2, each a rotation of the cube (an integer matrix), carrying its three hub quarters.
 *  - 72 ring sectors (12 numbered ones per face colour) sitting in the 12 slots of the 6 wheels.
 *
 * A layer turn carries the corners of its layer and every ring sector whose centre lies in it: the whole
 * wheel on its own face, and the half of each side wheel that touches the layer (6 sectors, because a
 * cut always runs between two sectors). A dial turn spins one ring by whole sectors and moves nothing else.
 */

import type { Mat3, Vec3 } from '../puzzle/vec';
import { SECTORS } from './config';
import {
  FACES,
  FRAMES,
  type Face,
  NORMALS,
  clean,
  cornerSigns,
  faceOfNormal,
  mul,
  mulVec,
  quarterTurnMatrix,
  ringPose,
  slotAngle,
  transpose,
} from './geometry';

export type Move =
  | { readonly kind: 'turn'; readonly face: Face; /** Clockwise quarter turns, 1 to 3. */ readonly quarters: 1 | 2 | 3 }
  | { readonly kind: 'dial'; readonly face: Face; /** Sectors clockwise, -5 to 6. */ readonly steps: number };

export const turn = (face: Face, quarters: number): Move => ({
  kind: 'turn',
  face,
  quarters: ((((quarters % 4) + 4) % 4) || 4) as 1 | 2 | 3,
});
export const dial = (face: Face, steps: number): Move => {
  const s = ((((steps % SECTORS) + SECTORS) % SECTORS) + 5) % SECTORS - 5; // -5 .. 6
  return { kind: 'dial', face, steps: s };
};

export function invertMove(m: Move): Move {
  return m.kind === 'turn' ? turn(m.face, 4 - m.quarters) : dial(m.face, -m.steps);
}
export const isNoop = (m: Move): boolean => m.kind === 'dial' && m.steps === 0;

export const CORNERS = 8;
export const PIECES = 6 * SECTORS;

/** Ring sector `p` started in slot `p % 12` of face `floor(p / 12)`. */
export const homeOf = (p: number): { face: Face; slot: number } => ({
  face: Math.floor(p / SECTORS) as Face,
  slot: p % SECTORS,
});

const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const key3 = (m: Mat3) => m.join(',');

/** For one clockwise quarter turn of each face: where every ring slot's sector goes (or -1 if it stays). */
const SLOT_MOVE: Int16Array[] = [];
/** For each face: which of its ring slots (in any wheel) the quarter turn carries. */
function buildTables(): void {
  if (SLOT_MOVE.length) return;
  for (const f of FACES) {
    const m = quarterTurnMatrix(f);
    const n = NORMALS[f];
    const to = new Int16Array(6 * SECTORS).fill(-1);
    for (const f2 of FACES) {
      for (let s = 0; s < SECTORS; s++) {
        // Which side of the cut the sector centre lies on.
        const a = slotAngle(s);
        const c: Vec3 = [
          NORMALS[f2][0] * 1.17 + 0.7 * (Math.cos(a) * FRAMES[f2][0] + Math.sin(a) * FRAMES[f2][1]),
          NORMALS[f2][1] * 1.17 + 0.7 * (Math.cos(a) * FRAMES[f2][3] + Math.sin(a) * FRAMES[f2][4]),
          NORMALS[f2][2] * 1.17 + 0.7 * (Math.cos(a) * FRAMES[f2][6] + Math.sin(a) * FRAMES[f2][7]),
        ];
        const side = c[0] * n[0] + c[1] * n[1] + c[2] * n[2];
        if (Math.abs(side) < 1e-6) throw new Error('A ring sector lies across a cut');
        if (side < 0) continue;
        const nf = faceOfNormal(mulVec(m, NORMALS[f2]));
        if (nf < 0) throw new Error('Turn did not map a face to a face');
        const q = mul(transpose(FRAMES[nf]), mul(m, FRAMES[f2]));
        const shift = Math.round(Math.atan2(q[3], q[0]) / ((2 * Math.PI) / SECTORS));
        to[f2 * SECTORS + s] = nf * SECTORS + ((s + shift) % SECTORS + SECTORS) % SECTORS;
      }
    }
    SLOT_MOVE[f] = to;
  }
}

export class TimeMachineState {
  /** Pose of each corner: the rotation that takes it from its home place to where it is now. */
  readonly corners: Mat3[];
  /** Ring sector in each of the 72 slots (face * 12 + slot). */
  readonly ring: Int16Array;
  /** Slot (face * 12 + slot) of each ring sector. */
  readonly where: Int16Array;

  private constructor(corners: Mat3[], ring: Int16Array) {
    buildTables();
    this.corners = corners;
    this.ring = ring;
    this.where = new Int16Array(PIECES);
    this.index();
  }

  private index(): void {
    for (let i = 0; i < PIECES; i++) this.where[this.ring[i]] = i;
  }

  static solved(): TimeMachineState {
    const ring = new Int16Array(PIECES);
    for (let i = 0; i < PIECES; i++) ring[i] = i;
    return new TimeMachineState(
      Array.from({ length: CORNERS }, () => IDENTITY),
      ring,
    );
  }

  clone(): TimeMachineState {
    return new TimeMachineState(this.corners.slice(), this.ring.slice());
  }

  key(): string {
    return `${this.corners.map(key3).join(';')}|${this.ring.join(',')}`;
  }

  /** Where corner `i` is now, as a vector of signs. */
  cornerPosition(i: number): Vec3 {
    return mulVec(this.corners[i], cornerSigns(i));
  }

  /** The face of a ring sector's wheel right now. */
  faceOf(piece: number): Face {
    return Math.floor(this.where[piece] / SECTORS) as Face;
  }
  slotOf(piece: number): number {
    return this.where[piece] % SECTORS;
  }

  /** Pose of a ring sector (rotation from its home place). */
  ringPoseOf(piece: number): Mat3 {
    return ringPose(homeOf(piece), this.faceOf(piece), this.slotOf(piece));
  }

  /** The corners and ring sectors a layer turn of `face` carries. */
  layer(face: Face): { corners: number[]; rings: number[] } {
    const n = NORMALS[face];
    const corners: number[] = [];
    for (let i = 0; i < CORNERS; i++) {
      const p = this.cornerPosition(i);
      if (p[0] * n[0] + p[1] * n[1] + p[2] * n[2] > 0) corners.push(i);
    }
    const to = SLOT_MOVE[face];
    const rings: number[] = [];
    for (let i = 0; i < PIECES; i++) if (to[i] >= 0) rings.push(this.ring[i]);
    return { corners, rings };
  }

  /** The 12 ring sectors of a wheel. */
  wheel(face: Face): number[] {
    return Array.from(this.ring.slice(face * SECTORS, face * SECTORS + SECTORS));
  }

  apply(move: Move): void {
    if (move.kind === 'dial') {
      this.spin(move.face, move.steps);
      return;
    }
    for (let k = 0; k < move.quarters; k++) this.quarter(move.face);
  }

  private spin(face: Face, steps: number): void {
    if (!steps) return;
    const old = this.ring.slice(face * SECTORS, face * SECTORS + SECTORS);
    for (let s = 0; s < SECTORS; s++) {
      // Clockwise lowers the slot angle.
      this.ring[face * SECTORS + ((((s - steps) % SECTORS) + SECTORS) % SECTORS)] = old[s];
    }
    this.index();
  }

  private quarter(face: Face): void {
    const m = quarterTurnMatrix(face);
    const n = NORMALS[face];
    for (let i = 0; i < CORNERS; i++) {
      const p = this.cornerPosition(i);
      if (p[0] * n[0] + p[1] * n[1] + p[2] * n[2] > 0) this.corners[i] = clean(mul(m, this.corners[i]));
    }
    const to = SLOT_MOVE[face];
    const old = this.ring.slice();
    for (let i = 0; i < PIECES; i++) if (to[i] >= 0) this.ring[to[i]] = old[i];
    this.index();
  }

  /**
   * The rotation of the whole puzzle from its home orientation, if the 2x2 body is solved (every corner
   * carries the same pose), else null. A 2x2 has no fixed centres, so it may be solved in any of 24 orientations.
   */
  bodyFrame(): Mat3 | null {
    const g = this.corners[0];
    return this.corners.every((c) => key3(c) === key3(g)) ? g : null;
  }

  /** Ring sectors that are not on the wheel of their own colour, given the body's orientation `g`. */
  wrongWheel(g: Mat3 = this.corners[0]): number {
    let wrong = 0;
    for (let p = 0; p < PIECES; p++) {
      const home = homeOf(p);
      if (faceOfNormal(mulVec(g, NORMALS[home.face])) !== this.faceOf(p)) wrong++;
    }
    return wrong;
  }

  /**
   * Ring sectors out of order: on the right wheel, but not where the others of that wheel have them.
   * Counted against the position most of the wheel agrees on, so one stray sector counts as one.
   */
  misplaced(g: Mat3 = this.corners[0]): number {
    let bad = 0;
    for (const f of FACES) {
      const votes = new Array<number>(SECTORS).fill(0);
      const offsets: (number | null)[] = [];
      for (let s = 0; s < SECTORS; s++) {
        const p = this.ring[f * SECTORS + s];
        const home = homeOf(p);
        if (faceOfNormal(mulVec(g, NORMALS[home.face])) !== f) {
          offsets.push(null);
          continue;
        }
        const q = mul(transpose(FRAMES[f]), mul(g, FRAMES[home.face]));
        const shift = Math.round(Math.atan2(q[3], q[0]) / ((2 * Math.PI) / SECTORS));
        const off = (((s - home.slot - shift) % SECTORS) + SECTORS) % SECTORS;
        offsets.push(off);
        votes[off]++;
      }
      const best = votes.indexOf(Math.max(...votes));
      for (const o of offsets) if (o !== null && o !== best) bad++;
    }
    return bad;
  }

  /** Every corner home and every wheel holding its own colour, 1 to 12 clockwise (in any rotation of the dial). */
  isSolved(): boolean {
    const g = this.bodyFrame();
    return g !== null && this.wrongWheel(g) === 0 && this.misplaced(g) === 0;
  }

  /** The 2x2 body alone is solved. */
  bodySolved(): boolean {
    return this.bodyFrame() !== null;
  }

  /** Dials all in their home position (12 straight up on a solved wheel). */
  dialsHome(): boolean {
    for (let p = 0; p < PIECES; p++) {
      const home = homeOf(p);
      const g = this.corners[0];
      const f = this.faceOf(p);
      if (faceOfNormal(mulVec(g, NORMALS[home.face])) !== f) return false;
      const q = mul(transpose(FRAMES[f]), mul(g, FRAMES[home.face]));
      const shift = Math.round(Math.atan2(q[3], q[0]) / ((2 * Math.PI) / SECTORS));
      if (this.slotOf(p) !== (((home.slot + shift) % SECTORS) + SECTORS) % SECTORS) return false;
    }
    return true;
  }
}
