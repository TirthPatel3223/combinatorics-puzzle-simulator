/**
 * The OS Cube: a 2x2x2 whose 24 tiles are pulled in or pushed out by magnets.
 *
 * Every tile sits on a rod that runs straight through its corner to the cut on the far side, with a magnet at its end.
 * There it meets the rod of the tile on the opposite face of the cube. Unlike poles attract: both tiles lie flat. Like
 * poles repel: both stand out. So tiles come in 12 pairs, and a turn changes only pairs across the cut it slides along:
 * those of the face that turns and of the face opposite.
 */

import type { Mat3, Vec3 } from '../puzzle/vec';
import { FACE_LETTERS, type Face, NORMALS, clean, cornerSigns, mul, mulVec, quarterTurnMatrix } from '../timemachine/geometry';
import { POLES } from './config';

export { FACE_LETTERS, type Face, cornerSigns };
export const FACES: readonly Face[] = [0, 1, 2, 3, 4, 5];
export const CORNERS = 8;
export const TILES = 24;

export interface Move {
  readonly face: Face;
  /** Clockwise quarter turns, seen from outside. */
  readonly quarters: 1 | 2 | 3;
}
export const turn = (face: Face, quarters: number): Move => ({ face, quarters: ((((quarters % 4) + 4) % 4) || 4) as 1 | 2 | 3 });
export const invertMove = (m: Move): Move => turn(m.face, 4 - m.quarters);

const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export type Poles = readonly (readonly number[])[];
const HOME_POLES: Poles = Array.from({ length: CORNERS }, (_, i) => POLES[cornerSigns(i).join()]);

/** Slot of the corner at these signs: the numbering of `cornerSigns`. */
const slotOf = (p: Vec3): number => (p[0] > 0 ? 1 : 0) + (p[1] > 0 ? 2 : 0) + (p[2] > 0 ? 4 : 0);

export class OsCubeState {
  private constructor(
    /** Pose of each corner: the rotation that takes it from its home place to where it is now. */
    readonly corners: Mat3[],
    /** For each corner the poles of its x, y and z tile, in its home place. */
    readonly poles: Poles,
  ) {}

  /** `poles` describes other cubes than the one in the app: the corners can be put together in more than one way. */
  static solved(poles: Poles = HOME_POLES): OsCubeState {
    return new OsCubeState(Array.from({ length: CORNERS }, () => IDENTITY), poles);
  }

  static of(corners: readonly Mat3[], poles: Poles = HOME_POLES): OsCubeState {
    return new OsCubeState([...corners], poles);
  }

  clone(): OsCubeState {
    return new OsCubeState(this.corners.slice(), this.poles);
  }

  key(): string {
    return this.corners.map((c) => c.join('')).join(';');
  }

  /** Where corner `i` is now, as signs. */
  positionOf(i: number): Vec3 {
    return mulVec(this.corners[i], cornerSigns(i));
  }

  /** The corners a turn of `face` carries. */
  layer(face: Face): number[] {
    const n = NORMALS[face];
    return ALL.filter((i) => {
      const p = this.positionOf(i);
      return p[0] * n[0] + p[1] * n[1] + p[2] * n[2] > 0;
    });
  }

  apply(move: Move): void {
    const m = quarterTurnMatrix(move.face);
    for (const i of this.layer(move.face)) {
      let c = this.corners[i];
      for (let k = 0; k < move.quarters; k++) c = mul(m, c);
      this.corners[i] = clean(c);
    }
  }

  /** The axis (0 x, 1 y, 2 z) that tile `axis` of corner `i` points along now. */
  private axisNow(i: number, axis: number): number {
    const c = this.corners[i];
    return [0, 1, 2].find((r) => Math.abs(c[3 * r + axis]) > 0.5)!;
  }

  /** The pole at every place: index 3 * slot + axis. */
  polesNow(): Int8Array {
    const at = new Int8Array(TILES);
    for (let i = 0; i < CORNERS; i++) {
      const slot = slotOf(this.positionOf(i));
      for (let a = 0; a < 3; a++) at[3 * slot + this.axisNow(i, a)] = this.poles[i][a];
    }
    return at;
  }

  /** Which tiles stand out: index 3 * corner + axis, both as in the solved cube. */
  raised(): boolean[] {
    const at = this.polesNow();
    const out = new Array<boolean>(TILES);
    for (let i = 0; i < CORNERS; i++) {
      const slot = slotOf(this.positionOf(i));
      for (let a = 0; a < 3; a++) {
        const now = this.axisNow(i, a);
        // The rod across the cut belongs to the corner on the other side of it: the same place with one sign changed.
        out[3 * i + a] = at[3 * slot + now] === at[3 * (slot ^ (1 << now)) + now];
      }
    }
    return out;
  }

  raisedCount(): number {
    return this.raised().filter(Boolean).length;
  }

  /** Solved: every tile is in. */
  isFlat(): boolean {
    return this.raisedCount() === 0;
  }

  /** The second solution: every tile is out. */
  isRaised(): boolean {
    return this.raisedCount() === TILES;
  }

  /** Every face shows one colour, however the cube is held. */
  coloursMatch(): boolean {
    const first = this.corners[0].join();
    return this.corners.every((c) => c.join() === first);
  }
}

const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
