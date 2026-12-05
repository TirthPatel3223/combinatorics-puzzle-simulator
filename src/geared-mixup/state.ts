import { type Mat3, mat3Mul } from '../puzzle/vec';
import { CENTRE_SLOT_COUNT, CORNER_SLOTS, type Face, RADIAL_SLOTS, RZ, inFaceLayer, inRingOf } from './geometry';
import { CORNER_SLOT_OF_ORI, CUBE_GROUP, PIECES } from './model';
import { quarterTable } from './moves';
import type { Move } from './notation';

export interface GearedMixupShapeReport {
  readonly edgesProud: number;
  readonly centresSunk: number;
  readonly edgesRotated: number;
}

export interface MovingParts {
  readonly layer: number[];
  readonly ring: number[];
}

export class GearedMixupState {
  private constructor(
    readonly slot: Int8Array,
    readonly ori: Int8Array,
  ) {}

  static solved(): GearedMixupState {
    const slot = new Int8Array(PIECES.length);
    const ori = new Int8Array(PIECES.length);
    for (const p of PIECES) {
      slot[p.id] = p.home;
      ori[p.id] = p.kind === 'corner' ? p.homeOri : 0;
    }
    return new GearedMixupState(slot, ori);
  }

  clone(): GearedMixupState {
    return new GearedMixupState(this.slot.slice(), this.ori.slice());
  }

  applyQuarter(face: Face, dir: 1 | -1): void {
    const t = quarterTable(face, dir);
    for (const p of PIECES) {
      const i = p.id;
      if (p.kind === 'corner') {
        if (!inFaceLayer(CORNER_SLOTS[this.slot[i]].dir, face)) continue;
        const o = CUBE_GROUP.mul(t.cornerRot, this.ori[i]);
        this.ori[i] = o;
        this.slot[i] = CORNER_SLOT_OF_ORI[o];
        continue;
      }
      const st = t.radial[this.slot[i]];
      if (!st) continue;
      this.slot[i] = st.to;
      this.ori[i] = (this.ori[i] + st.dk) % 4;
    }
  }

  apply(move: Move): void {
    const dir: 1 | -1 = move.amount > 0 ? 1 : -1;
    for (let q = 0; q < Math.abs(move.amount); q++) this.applyQuarter(move.face, dir);
  }

  applyAll(moves: readonly Move[]): this {
    for (const m of moves) this.apply(m);
    return this;
  }

  matrix(id: number): Mat3 {
    const p = PIECES[id];
    if (p.kind === 'corner') return CUBE_GROUP.elements[this.ori[id]];
    return mat3Mul(RADIAL_SLOTS[this.slot[id]].frame, RZ[this.ori[id]]);
  }

  movingParts(face: Face): MovingParts {
    const layer: number[] = [];
    const ring: number[] = [];
    for (const p of PIECES) {
      const dir = p.kind === 'corner' ? CORNER_SLOTS[this.slot[p.id]].dir : RADIAL_SLOTS[this.slot[p.id]].dir;
      if (inFaceLayer(dir, face)) layer.push(p.id);
      else if (p.kind !== 'corner' && inRingOf(dir, face)) ring.push(p.id);
    }
    return { layer, ring };
  }

  shapeReport(): GearedMixupShapeReport {
    let edgesProud = 0;
    let centresSunk = 0;
    let edgesRotated = 0;
    for (const p of PIECES) {
      const s = this.slot[p.id];
      const k = this.ori[p.id];
      if (p.kind === 'edge') {
        if (s < CENTRE_SLOT_COUNT) edgesProud++;
        else if (k % 2 === 1) edgesRotated++;
      } else if (p.kind === 'centre') {
        if (s >= CENTRE_SLOT_COUNT) centresSunk++;
      }
    }
    return { edgesProud, centresSunk, edgesRotated };
  }

  isCubeShape(): boolean {
    const r = this.shapeReport();
    return r.edgesProud + r.centresSunk + r.edgesRotated === 0;
  }

  isExactIdentity(): boolean {
    for (const p of PIECES) {
      if (this.slot[p.id] !== p.home) return false;
      if (this.ori[p.id] !== (p.kind === 'corner' ? p.homeOri : 0)) return false;
    }
    return true;
  }

  /** Visually solved (up to any rigid whole-cube rotation in CUBE_GROUP; centres have 4-fold visual symmetry). */
  isSolved(): boolean {
    // Anchor whole-cube rotation from corner 0 (UFR, homeOri = 0).
    const wholeInvMat = CUBE_GROUP.elements[CUBE_GROUP.inv[this.ori[0]]];
    const wholeInv = CUBE_GROUP.inv[this.ori[0]];

    for (const p of PIECES) {
      if (p.kind === 'corner') {
        if (CUBE_GROUP.mul(wholeInv, this.ori[p.id]) !== p.homeOri) return false;
        continue;
      }
      const curM = mat3Mul(wholeInvMat, this.matrix(p.id));
      const homeM = RADIAL_SLOTS[p.home].frame;
      // Check outward radial direction matches home slot:
      const dotZ = curM[2] * homeM[2] + curM[5] * homeM[5] + curM[8] * homeM[8];
      if (dotZ < 1 - 1e-6) return false;
      if (p.kind === 'edge') {
        // Both ridge axis (+x) and sticker polarity (+y) must match home edge frame!
        const dotX = curM[0] * homeM[0] + curM[3] * homeM[3] + curM[6] * homeM[6];
        const dotY = curM[1] * homeM[1] + curM[4] * homeM[4] + curM[7] * homeM[7];
        if (dotX < 1 - 1e-6 || dotY < 1 - 1e-6) return false;
      }
    }
    return true;
  }

  key(): string {
    return `${Array.from(this.slot).join(',')}|${Array.from(this.ori).join(',')}`;
  }

  equals(other: GearedMixupState): boolean {
    return this.key() === other.key();
  }
}
