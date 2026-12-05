/**
 * Exact 98-piece, 150-sticker discrete engine for Oskar's / CubeTwist Geared 5×5×5.
 *
 * Every 180° outer move `X2` (dir = +1 CW, -1 CCW):
 *   - Rotates layer +2 (outer face X) by 180° around X's outward normal;
 *   - Rotates layer +1 (adjacent inner wing slice) by 90° CW/CCW around X's outward normal;
 *   - Flips all 4 geared wing edges in layer +1 by 180° (900° = 2.5 revolutions!) about their
 *     outward diagonal axles, keeping every piece on the exact 5×5×5 integer cube lattice!
 */

import { type Mat3, mat3Mul, mat3Vec } from '../puzzle/vec';
import {
  FACES,
  FACE_NORMAL,
  type Face,
  type GridCoord,
  PIECE_SLOTS,
  SLOT_BY_GRID,
  faceRot180,
  faceRot90,
  gridKey,
  layerAlongFace,
  wingFlip180,
} from './geometry';
import type { Move } from './notation';

export interface PieceState {
  readonly pieceId: number;
  /** Current slot index 0..97. */
  readonly slot: number;
  /** Exact proper cube-group orientation mapping the prototype mesh onto this piece's current world pose. */
  readonly ori: Mat3;
}

const ROT90_CW = new Map<Face, Mat3>(FACES.map((f) => [f, faceRot90(f, 1)]));
const ROT90_CCW = new Map<Face, Mat3>(FACES.map((f) => [f, faceRot90(f, -1)]));
const ROT180 = new Map<Face, Mat3>(FACES.map((f) => [f, faceRot180(f)]));

export class Gear5State {
  readonly pieces: readonly PieceState[];

  private constructor(pieces: readonly PieceState[]) {
    this.pieces = pieces;
  }

  static solved(): Gear5State {
    return new Gear5State(
      PIECE_SLOTS.map((s) => ({
        pieceId: s.id,
        slot: s.id,
        ori: s.homeOri,
      })),
    );
  }

  clone(): Gear5State {
    return new Gear5State(this.pieces.map((p) => ({ ...p, ori: [...p.ori] as Mat3 })));
  }

  private applyOneStep(face: Face, dir: 1 | -1): Gear5State {
    const rOuter = ROT180.get(face)!;
    const rInner = (dir > 0 ? ROT90_CW : ROT90_CCW).get(face)!;

    const next = this.pieces.map((p) => {
      const slotInfo = PIECE_SLOTS[p.slot]!;
      const layer = layerAlongFace(slotInfo.grid, face);
      if (layer === 2) {
        const ng = mat3Vec(rOuter, [...slotInfo.grid]).map((v) => Math.round(v)) as unknown as GridCoord;
        return {
          pieceId: p.pieceId,
          slot: SLOT_BY_GRID.get(gridKey(ng))!,
          ori: mat3Mul(rOuter, p.ori).map((v) => Math.round(v)) as unknown as Mat3,
        };
      }
      if (layer === 1) {
        const ng = mat3Vec(rInner, [...slotInfo.grid]).map((v) => Math.round(v)) as unknown as GridCoord;
        let newOri = p.ori;
        if (slotInfo.kind === 'wing') {
          // Exact 4:40 gearing: 10 teeth / 4 teeth = 2.5 revolutions = 180° flip about diagonal axle!
          const flip = wingFlip180(slotInfo.grid, face);
          newOri = mat3Mul(flip, newOri).map((v) => Math.round(v)) as unknown as Mat3;
        }
        newOri = mat3Mul(rInner, newOri).map((v) => Math.round(v)) as unknown as Mat3;
        return {
          pieceId: p.pieceId,
          slot: SLOT_BY_GRID.get(gridKey(ng))!,
          ori: newOri,
        };
      }
      return p;
    });
    return new Gear5State(next);
  }

  apply(move: Move): Gear5State {
    const count = Math.abs(move.steps);
    const dir: 1 | -1 = move.steps > 0 ? 1 : -1;
    let cur: Gear5State = this;
    for (let i = 0; i < count; i++) cur = cur.applyOneStep(move.face, dir);
    return cur;
  }

  applySequence(moves: readonly Move[]): Gear5State {
    let cur: Gear5State = this;
    for (const m of moves) cur = cur.apply(m);
    return cur;
  }

  /**
   * Read all 150 stickers grouped by current face (25 per face).
   * Exact visual solve condition: every face has all 25 stickers matching one uniform color!
   */
  faceStickerColors(): Record<Face, Face[]> {
    const out: Record<Face, Face[]> = { U: [], D: [], F: [], B: [], L: [], R: [] };
    for (const p of this.pieces) {
      const home = PIECE_SLOTS[p.pieceId]!;
      // Map each sticker normal from solved home space -> current world space via ori * homeOri^T
      const hT: Mat3 = [
        home.homeOri[0], home.homeOri[3], home.homeOri[6],
        home.homeOri[1], home.homeOri[4], home.homeOri[7],
        home.homeOri[2], home.homeOri[5], home.homeOri[8],
      ];
      const delta = mat3Mul(p.ori, hT);
      for (const st of home.stickers) {
        const wn = mat3Vec(delta, st.normal);
        const rx = Math.round(wn[0]);
        const ry = Math.round(wn[1]);
        const rz = Math.round(wn[2]);
        let target: Face;
        if (ry === 1) target = 'U';
        else if (ry === -1) target = 'D';
        else if (rz === 1) target = 'F';
        else if (rz === -1) target = 'B';
        else if (rx === 1) target = 'R';
        else target = 'L';
        out[target].push(st.face);
      }
    }
    return out;
  }

  isSolved(): boolean {
    const colors = this.faceStickerColors();
    for (const f of FACES) {
      const arr = colors[f];
      if (arr.length !== 25) return false;
      const first = arr[0];
      for (let i = 1; i < 25; i++) if (arr[i] !== first) return false;
    }
    return true;
  }

  /** Count how many of the 6 faces currently have all 25 stickers matching one color. */
  solvedFaceCount(): number {
    const colors = this.faceStickerColors();
    let count = 0;
    for (const f of FACES) {
      const arr = colors[f];
      if (arr.length === 25 && arr.every((c) => c === arr[0])) count++;
    }
    return count;
  }

  /** Check exact identity (every piece in home slot with exact home orientation). */
  isIdentity(): boolean {
    for (const p of this.pieces) {
      if (p.slot !== p.pieceId) return false;
      const h = PIECE_SLOTS[p.pieceId]!.homeOri;
      for (let i = 0; i < 9; i++) if (p.ori[i] !== h[i]) return false;
    }
    return true;
  }

  /** Outward normal of a solved sticker mapped to world space (useful for tests). */
  faceNormalOf(face: Face) {
    return FACE_NORMAL[face];
  }
}
