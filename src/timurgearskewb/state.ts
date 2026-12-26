import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { PRONGED, PRONGED_STEP, SUN, SUN_STEP, TEETH_PER_TURN } from './config';
import { CORNERS, PRODUCT, ROTATIONS, THIRD_INDEX, opposite, same, unit } from './geometry';
import { type Move, SPIN } from './notation';
import { CENTRE0, PIECES, PRONGED_IDS } from './pieces';

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** How a move drives the gears, per whole move clockwise: teeth, counterclockwise seen from outside. */
export const PRONGED_PER_TURN = -TEETH_PER_TURN;
export const SUN_PER_TURN = TEETH_PER_TURN;

/**
 * Where every piece is and how far every gear has run on its carrier.
 *
 * The gear train: a pronged gear meshes with the three suns around it, and all suns and pronged gears are in one train. Turn
 * a half, and at the cut its suns roll on the ring of teeth of the other half (prongs, tabs and blocks: 15 in all), five
 * teeth in a third of a turn. They drive the pronged gear on the turning axis by five of its six teeth. The other half's
 * gears stay still on their carriers. Turning the opposite corner is the same motion seen from the other side, so
 * then the driven gears are those of the half that stays.
 */
export class TimurGearSkewbState {
  private constructor(
    /** Rotation of each piece from its home, an index into ROTATIONS. */
    readonly turn: Uint8Array,
    /** Teeth each gear has run on its carrier: pronged gears 0 to 5 (by piece), suns 0 to 7. */
    readonly teeth: Uint8Array,
  ) {}
  static solved(): TimurGearSkewbState {
    return new TimurGearSkewbState(new Uint8Array(PIECES.length), new Uint8Array(PIECES.length));
  }
  clone(): TimurGearSkewbState {
    return new TimurGearSkewbState(this.turn.slice(), this.teeth.slice());
  }

  /** Where a piece is now: the vertex or face normal it stands at. */
  at(id: number): Vec3 {
    return mat3Vec(ROTATIONS[this.turn[id]], PIECES[id].home);
  }
  /** Pieces in the half around a corner. */
  half(corner: number): number[] {
    return PIECES.filter((p) => dot(this.at(p.id), CORNERS[corner].vertex) > 0).map((p) => p.id);
  }
  /** Gears that run during a move: the pronged one on the axis and the suns around it, or all of them. */
  driven(m: Pick<Move, 'corner'>): number[] {
    if (m.corner === SPIN) return [...PRONGED_IDS, ...PIECES.slice(CENTRE0).map((p) => p.id)];
    const c = CORNERS[m.corner].pronged ? m.corner : opposite(m.corner);
    const v = CORNERS[c].vertex;
    return [...PRONGED_IDS.filter((id) => same(this.at(id), v)), ...PIECES.slice(CENTRE0).filter((p) => dot(this.at(p.id), v) > 0).map((p) => p.id)];
  }

  apply(m: Move): void {
    const n = m.corner === SPIN ? 1 : TEETH_PER_TURN;
    for (const id of this.driven(m)) {
      const pronged = id < CENTRE0;
      this.teeth[id] = mod(this.teeth[id] + (pronged ? -n : n) * m.dir, pronged ? PRONGED.teeth : SUN.teeth);
    }
    if (m.corner === SPIN) return;
    const g = THIRD_INDEX[m.corner][m.dir === 1 ? 0 : 1];
    for (const id of this.half(m.corner)) this.turn[id] = PRODUCT[g][this.turn[id]];
  }
  applyAll(ms: readonly Move[]): this {
    for (const m of ms) this.apply(m);
    return this;
  }

  /** Every colour together on some face, with every pronged gear home in its carrier. The suns look the same at every tooth. */
  isSolved(): boolean {
    const g = this.turn[0];
    return PIECES.every((p) =>
      p.kind === 'centre' ? same(this.at(p.id), mat3Vec(ROTATIONS[g], p.home)) : this.turn[p.id] === g && this.teeth[p.id] === 0);
  }
  /** Pronged gears that stand out of the cube: those an odd number of teeth from home. */
  raised(): number {
    return PRONGED_IDS.filter((id) => this.teeth[id] % 2).length;
  }
  /** Same key, same look: how the whole cube is held does not count, nor how far a sun has turned. */
  key(): string {
    const inv = PRODUCT[this.turn[0]].indexOf(0);
    return PIECES.map((p) => {
      const r = PRODUCT[inv][this.turn[p.id]];
      return p.kind === 'centre' ? mat3Vec(ROTATIONS[r], p.home).join('') : p.kind === 'tall' ? r : `${r}:${this.teeth[p.id]}`;
    }).join();
  }

  /**
   * Rotation of a piece's carrier from its home, `t` of the way through `m`.
   * Any real `t` works; 0 is the state itself.
   */
  carrier(id: number, m: Move | null = null, t = 0): Mat3 {
    const r = ROTATIONS[this.turn[id]];
    if (!m || m.corner === SPIN || !t || dot(this.at(id), CORNERS[m.corner].vertex) <= 0) return r;
    return mat3Mul(axisAngleMat3(CORNERS[m.corner].vertex, (-m.dir * t * 2 * Math.PI) / 3), r);
  }
  /** Rotation of a piece's gear (pronged gear or sun) from its home. */
  gear(id: number, m: Move | null = null, t = 0): Mat3 {
    const pronged = id < CENTRE0;
    let teeth: number = this.teeth[id];
    if (m && t && this.driven(m).includes(id)) teeth += (pronged ? -1 : 1) * m.dir * t * (m.corner === SPIN ? 1 : TEETH_PER_TURN);
    return mat3Mul(this.carrier(id, m, t), axisAngleMat3(unit(PIECES[id].home), teeth * (pronged ? PRONGED_STEP : SUN_STEP)));
  }
}
