import { type Mat3, mat3Mul } from '../puzzle/vec';
import { TEETH } from './config';
import { CORNERS, CORNER_SLOTS, type CornerId, EDGE_SLOTS, FACE_SLOTS, QUARTERS, spinZ } from './geometry';
import type { Move } from './notation';
import { EDGE0, FACE0, PIECES } from './pieces';

/**
 * For every piece its slot and how many teeth it is turned there (counterclockwise from outside, 0 to 7). Corner gears
 * never leave their slot; face pieces look the same turned in place, so their turn is not kept.
 */
export class GearOctaState {
  private constructor(
    readonly slot: Int8Array,
    readonly k: Int8Array,
  ) {}

  static solved(): GearOctaState {
    return new GearOctaState(Int8Array.from(PIECES, (p) => p.home), new Int8Array(PIECES.length));
  }
  clone(): GearOctaState {
    return new GearOctaState(this.slot.slice(), this.k.slice());
  }

  apply(m: Move): void {
    const q = QUARTERS[CORNERS.indexOf(m.corner)];
    const turns = (((m.amount % TEETH) + TEETH) % TEETH);
    for (let t = 0; t < turns; t++) {
      this.k[q.corner] = (this.k[q.corner] + q.cornerDk) % TEETH;
      for (let i = EDGE0; i < FACE0; i++) {
        const s = q.edges.find((e) => e.from === this.slot[i]);
        if (!s) continue;
        this.slot[i] = s.to;
        this.k[i] = (this.k[i] + s.dk) % TEETH;
      }
      for (let i = FACE0; i < PIECES.length; i++) {
        const s = q.faces.find((e) => e.from === this.slot[i]);
        if (s) this.slot[i] = s.to;
      }
    }
  }
  applyAll(ms: readonly Move[]): this {
    for (const m of ms) this.apply(m);
    return this;
  }

  /** Pieces that turn with this corner. */
  moving(corner: CornerId): number[] {
    const q = QUARTERS[CORNERS.indexOf(corner)];
    return PIECES.filter((p) =>
      p.kind === 'corner' ? p.home === q.corner : (p.kind === 'edge' ? q.edges : q.faces).some((s) => s.from === this.slot[p.id]),
    ).map((p) => p.id);
  }

  /** Rotation taking the piece's prototype (built in the frame of its slot) to where it is now. */
  matrix(id: number): Mat3 {
    const p = PIECES[id];
    const s = this.slot[id];
    if (p.kind === 'face') return FACE_SLOTS[s].frame;
    return mat3Mul((p.kind === 'corner' ? CORNER_SLOTS : EDGE_SLOTS)[s].frame, spinZ(this.k[id]));
  }

  isSolved(): boolean {
    return PIECES.every((p) => this.slot[p.id] === p.home && this.k[p.id] === 0);
  }
  /** Gears that stand askew: a corner gear lies flush every second tooth, an edge gear every fourth. */
  askew(): number {
    let n = 0;
    for (let i = 0; i < FACE0; i++) if (this.k[i] % (i < EDGE0 ? 2 : 4)) n++;
    return n;
  }
  key(): string {
    return [...this.slot, ...this.k].join();
  }
}
