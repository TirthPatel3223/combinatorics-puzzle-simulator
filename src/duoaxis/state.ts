import { type Vec3, mat3Vec } from '../puzzle/vec';
import { CUT_FACE, CUT_SPLIT } from './config';
import { COMPOSE, MECH_FACES, ROTATIONS, WORLD_ROTATIONS, type MechFace, faceRotation } from './geometry';
import { DUO_PIECES } from './pieces';

/** 0 = the whole 3×3 face layer, 1 = only the thin outer layer, 2 = only the thin inner layer. */
export type Depth = 0 | 1 | 2;

export interface DuoMove {
  readonly face: MechFace;
  readonly depth: Depth;
  /** Quarter turns clockwise seen from outside that face: 1, -1 or 2. */
  readonly turns: 1 | -1 | 2;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces the turn carries (empty when blocked). */
  readonly moving: readonly number[];
  /** Pieces that cross the layer's cut and so block the turn. */
  readonly straddlers: readonly number[];
}

const EPS = 1e-6;

export function invertMove(m: DuoMove): DuoMove {
  return { ...m, turns: m.turns === 2 ? 2 : m.turns === 1 ? -1 : 1 };
}

export class DuoState {
  private constructor(private readonly orient: Uint8Array) {}

  static solved(): DuoState {
    return new DuoState(new Uint8Array(DUO_PIECES.length));
  }

  clone(): DuoState {
    return new DuoState(new Uint8Array(this.orient));
  }

  /** Index into `ROTATIONS` of one piece's orientation. */
  orientationIndex(id: number): number {
    return this.orient[id];
  }

  /** Extent of a piece along a mechanism face's outward direction, where it currently is. */
  extent(id: number, face: MechFace): [number, number] {
    const { axis, sign } = MECH_FACES[face];
    const r = ROTATIONS[this.orient[id]];
    const p = DUO_PIECES[id];
    for (let j = 0; j < 3; j++) {
      const v = r[axis * 3 + j] * sign;
      if (v > 0.5) return [p.lo[j], p.hi[j]];
      if (v < -0.5) return [-p.hi[j], -p.lo[j]];
    }
    throw new Error('not a rotation');
  }

  /** Mechanism cell the piece currently occupies. */
  cellOf(id: number): [number, number, number] {
    const c = mat3Vec(ROTATIONS[this.orient[id]], DUO_PIECES[id].cell as Vec3);
    return [Math.round(c[0]) + 0, Math.round(c[1]) + 0, Math.round(c[2]) + 0];
  }

  checkTurn(face: MechFace, depth: Depth): TurnCheck {
    const moving: number[] = [];
    const straddlers: number[] = [];
    for (let i = 0; i < DUO_PIECES.length; i++) {
      const [lo, hi] = this.extent(i, face);
      if (depth === 0) {
        // Whole face layers never cross their own cut: every piece lives inside one mechanism cell.
        if (lo >= CUT_FACE - EPS) moving.push(i);
        continue;
      }
      if (lo < CUT_SPLIT - EPS && hi > CUT_SPLIT + EPS) straddlers.push(i);
      else if (depth === 1 ? lo >= CUT_SPLIT - EPS : lo >= CUT_FACE - EPS && hi <= CUT_SPLIT + EPS) moving.push(i);
    }
    if (straddlers.length > 0) return { ok: false, moving: [], straddlers };
    return { ok: true, moving, straddlers };
  }

  /** Apply a turn; returns the pieces that moved, or null when it is blocked. */
  apply(move: DuoMove): readonly number[] | null {
    const check = this.checkTurn(move.face, move.depth);
    if (!check.ok) return null;
    const rot = faceRotation(move.face, move.turns);
    for (const id of check.moving) this.orient[id] = COMPOSE[rot][this.orient[id]];
    return check.moving;
  }

  /** Solved: every piece you can see is home. The two buried centre pieces carry no stickers. */
  isSolved(): boolean {
    return DUO_PIECES.every((p, i) => p.stickers.length === 0 || this.orient[i] === 0);
  }

  /** Furthest any piece reaches along a cube axis (1 for a perfect cube). */
  maxExtent(): number {
    let max = 0;
    for (let i = 0; i < DUO_PIECES.length; i++) {
      const m = WORLD_ROTATIONS[this.orient[i]];
      for (const v of DUO_PIECES[i].poly.vertices) {
        const w = mat3Vec(m, v);
        max = Math.max(max, Math.abs(w[0]), Math.abs(w[1]), Math.abs(w[2]));
      }
    }
    return max;
  }

  isCube(eps = 1e-5): boolean {
    return this.maxExtent() <= 1 + eps;
  }
}
