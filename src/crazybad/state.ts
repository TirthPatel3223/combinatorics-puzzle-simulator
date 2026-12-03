import type { ColorId } from './config';
import {
  AXIS_INDEX,
  CUBE_GROUP,
  FACE_AXIS,
  FACES,
  type FaceId,
  type GridPos,
  faceRotation,
  rotateFace,
  rotateGridPos,
} from './geometry';
import { CAP_PIECE_COUNT, PIECES, PIECE_COUNT } from './model';
import { MOVE_SPECS, type MoveToken, inMoveSlab, isCapOnFace } from './moves';

export interface Move {
  readonly token: MoveToken;
  /** Quarter turns clockwise (seen from outside the move's face): -1 ('), +1, or 2. */
  readonly amount: -1 | 1 | 2;
}

export interface MoveCheck {
  readonly ok: boolean;
  /** When `ok` is false, the reason the move is bandaged. */
  readonly reason?: string;
  /**
   * When `ok` is false, piece IDs to flash/highlight in red: the flat core pieces sitting in the
   * empty cap slots on the bandaged face (whose missing cap track physically blocks the turn),
   * together with any caps remaining on that face.
   */
  readonly blockers: readonly number[];
  /** How many of the 16 cap pieces are missing from the required face. */
  readonly missingCaps: number;
}

export interface CrazyBadReport {
  readonly solved: boolean;
  readonly cuboidShape: boolean;
  /** Which face currently holds all 16 cap pieces (making a flush 4×4×5 cuboid), or null if split. */
  readonly activeCapFace: FaceId | null;
  /** Number of cap pieces currently on +Y (U) when in solved frame. */
  readonly capsOnTop: number;
  /** Number of cap pieces NOT on +Y (protruding from bottom or sides relative to solved shape). */
  readonly capsOffTop: number;
  /** Number of distinct faces that currently have at least one protruding cap piece. */
  readonly capFacesUsed: number;
  /** Whether the primary top U / 2U cut is currently bandaged. */
  readonly topBandaged: boolean;
}

/**
 * Exact discrete state of the CrazyBad 4×4×5 Cuboid.
 *
 * Every piece `i ∈ 0..71` has:
 *   - an exact integer doubled-cubie grid position `pos[i] = [ix, iy, iz]`
 *   - an exact orientation index `ori[i] ∈ 0..23` into CUBE_GROUP.
 */
export class CrazyBadState {
  readonly pos: [number, number, number][];
  readonly ori: Uint8Array;

  private constructor(pos: [number, number, number][], ori: Uint8Array) {
    this.pos = pos;
    this.ori = ori;
  }

  static solved(): CrazyBadState {
    const pos = PIECES.map((p): [number, number, number] => [p.homePos[0], p.homePos[1], p.homePos[2]]);
    const ori = new Uint8Array(PIECE_COUNT).fill(CUBE_GROUP.identity);
    return new CrazyBadState(pos, ori);
  }

  clone(): CrazyBadState {
    return new CrazyBadState(
      this.pos.map((p) => [p[0], p[1], p[2]]),
      this.ori.slice(),
    );
  }

  /** Count how many of the 16 cap pieces currently sit on the outer cap layer (±5) of `face`. */
  capsOnFace(face: FaceId): number {
    let n = 0;
    for (const p of PIECES) {
      if (p.isCap && isCapOnFace(this.pos[p.id], face)) n++;
    }
    return n;
  }

  /**
   * Return the face that currently holds all 16 cap pieces (meaning the puzzle is in a flush
   * 4×4×5 cuboid shape and that face's cap layer can turn), or `null` if the caps are split across
   * multiple faces (shape-shifted / bandaged).
   */
  activeCapFace(): FaceId | null {
    for (const f of FACES) {
      if (this.capsOnFace(f) === CAP_PIECE_COUNT) return f;
    }
    return null;
  }

  /** True when the puzzle forms a flush 4×4×5 cuboid (all 16 caps assembled on one face). */
  isCuboidShape(): boolean {
    return this.activeCapFace() !== null;
  }

  /** Check whether `token` is physically legal in this state (exact bandaging rule). */
  checkMove(token: MoveToken): MoveCheck {
    const spec = MOVE_SPECS[token];
    const req = spec.requiresCompleteCapOn;
    if (!req) return { ok: true, blockers: [], missingCaps: 0 };

    const count = this.capsOnFace(req);
    if (count === CAP_PIECE_COUNT) return { ok: true, blockers: [], missingCaps: 0 };

    // Identify the flat core pieces currently occupying the empty cap slots on `req` (they lack the
    // circular cap-track groove and physically block the cap layer from rotating) plus any caps on `req`.
    const { axis, sign } = FACE_AXIS[req];
    const axIdx = AXIS_INDEX[axis];
    const occupied = new Set<string>();
    const blockers: number[] = [];
    for (const p of PIECES) {
      if (!p.isCap) continue;
      const gp = this.pos[p.id];
      if (gp[axIdx] === 5 * sign) {
        blockers.push(p.id);
        const key = `${axIdx === 0 ? 0 : gp[0]},${axIdx === 1 ? 0 : gp[1]},${axIdx === 2 ? 0 : gp[2]}`;
        occupied.add(key);
      }
    }
    for (const p of PIECES) {
      if (p.isCap) continue;
      const gp = this.pos[p.id];
      if (gp[axIdx] !== 3 * sign) continue;
      const key = `${axIdx === 0 ? 0 : gp[0]},${axIdx === 1 ? 0 : gp[1]},${axIdx === 2 ? 0 : gp[2]}`;
      if (!occupied.has(key)) blockers.push(p.id);
    }

    const missingCaps = CAP_PIECE_COUNT - count;
    const faceLabel = req === 'U' ? 'top' : req;
    const reason =
      count === 0
        ? `no cap pieces on ${faceLabel} (all 16 caps are elsewhere)`
        : `${missingCaps} of 16 cap pieces are off ${faceLabel}`;
    return { ok: false, reason, blockers, missingCaps };
  }

  /** IDs of the pieces moved by `token` in the current state. */
  movingPieces(token: MoveToken): number[] {
    const out: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) {
      if (inMoveSlab(token, this.pos[i])) out.push(i);
    }
    return out;
  }

  /** Apply `move` in place. Throws if `check` is true and the move is bandaged. */
  apply(move: Move, check = true): void {
    if (check) {
      const c = this.checkMove(move.token);
      if (!c.ok) throw new Error(`${move.token} is bandaged: ${c.reason}`);
    }
    const spec = MOVE_SPECS[move.token];
    const rot = faceRotation(spec.face, move.amount);
    const mul = CUBE_GROUP.mul;
    for (let i = 0; i < PIECE_COUNT; i++) {
      if (!inMoveSlab(move.token, this.pos[i])) continue;
      const np = rotateGridPos(rot, this.pos[i]);
      this.pos[i][0] = np[0];
      this.pos[i][1] = np[1];
      this.pos[i][2] = np[2];
      this.ori[i] = mul[rot * 24 + this.ori[i]];
    }
  }

  applyAll(moves: readonly Move[], check = true): void {
    for (const m of moves) this.apply(m, check);
  }

  /**
   * True when the puzzle is visually solved:
   *   1. Flush 4×4×5 cuboid (all 16 cap pieces assembled on one face `capFace`).
   *   2. Every one of the 6 exterior faces is monochromatic (all visible stickers facing outward on
   *      that face share one colour), and the 6 faces have 6 distinct colours.
   *
   * This naturally allows whole-puzzle rotations (the 4×4×4 core has no fixed centres) and
   * indistinguishable permutations of same-coloured centre pieces or 1-sticker top-core edges.
   */
  isSolved(): boolean {
    const capFace = this.activeCapFace();
    if (!capFace) return false;
    const faceColor = new Map<FaceId, ColorId>();
    const usedColors = new Set<ColorId>();
    const faceCounts = new Map<FaceId, number>();

    for (const p of PIECES) {
      const o = this.ori[p.id];
      for (const s of p.stickers) {
        const wf = rotateFace(o, s.face);
        const prev = faceColor.get(wf);
        if (prev === undefined) {
          faceColor.set(wf, s.color);
          usedColors.add(s.color);
        } else if (prev !== s.color) {
          return false;
        }
        faceCounts.set(wf, (faceCounts.get(wf) ?? 0) + 1);
      }
    }

    if (faceColor.size !== 6 || usedColors.size !== 6) return false;
    // Verify expected sticker counts: 16 on capFace and its opposite, 20 on the 4 side faces.
    const { axis } = FACE_AXIS[capFace];
    for (const f of FACES) {
      const expected = FACE_AXIS[f].axis === axis ? 16 : 20;
      if (faceCounts.get(f) !== expected) return false;
    }
    return true;
  }

  /** Structural and bandaging summary for the UI status bar. */
  report(): CrazyBadReport {
    const activeCapFace = this.activeCapFace();
    const capsOnTop = this.capsOnFace('U');
    let capFacesUsed = 0;
    for (const f of FACES) {
      if (this.capsOnFace(f) > 0) capFacesUsed++;
    }
    return {
      solved: this.isSolved(),
      cuboidShape: activeCapFace !== null,
      activeCapFace,
      capsOnTop,
      capsOffTop: CAP_PIECE_COUNT - capsOnTop,
      capFacesUsed,
      topBandaged: capsOnTop !== CAP_PIECE_COUNT,
    };
  }

  /** Exact position of piece `id` in doubled-cubie integer coordinates. */
  gridPos(id: number): GridPos {
    return this.pos[id];
  }

  /** Key uniquely identifying the exact discrete state (for caching). */
  stateKey(): string {
    const parts: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) {
      parts.push(this.pos[i][0], this.pos[i][1], this.pos[i][2], this.ori[i]);
    }
    return parts.join(',');
  }
}
