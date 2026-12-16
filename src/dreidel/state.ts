import { OrientationTable, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { COLLISION_DEPTH, STRADDLE_TOL } from './config';
import {
  ALL_TURNS,
  CORNERS,
  FACE_NORMAL,
  LAYERS,
  type CornerDef,
  axisOf,
  cellDepth,
  cornerByName,
  coneG,
  faceOf,
  isLayerTurn,
} from './geometry';
import type { DreidelModel } from './pieces';

/** An exact turn: signed angle (right-handed about the turn's axis) with its cosine and sine. */
export interface Turn {
  readonly turn: string;
  readonly angle: number;
  readonly c: number;
  readonly s: number;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces that turn. */
  readonly moving: readonly number[];
  /** Pieces lying across the cut (only when blocked). */
  readonly blockers: readonly number[];
}

const isCubic = (m: Mat3): boolean => m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6);

/**
 * State of the Dreidel: one interned orientation per piece. World transform of piece i =
 * orientation[i] . home. Every turn is a rotation about an axis through the centre that keeps its
 * own region (a slab for a layer turn, the cone for a corner turn) onto itself, so a turn is legal
 * exactly when every piece lies wholly inside the region or wholly outside it. Moving pieces then
 * stay inside and the others outside: nothing can collide.
 */
export class DreidelState {
  readonly orient: Int32Array;
  private readonly mats: Array<Mat3 | null>;
  private readonly worlds: Array<Float64Array | null>;
  private freeCache: string[] | null = null;

  constructor(
    readonly model: DreidelModel,
    orient?: Int32Array,
  ) {
    const n = model.pieces.length;
    this.orient = orient ?? new Int32Array(n).fill(OrientationTable.IDENTITY);
    this.mats = new Array(n).fill(null);
    this.worlds = new Array(n).fill(null);
  }

  static solved(model: DreidelModel): DreidelState {
    return new DreidelState(model);
  }

  clone(): DreidelState {
    return new DreidelState(this.model, this.orient.slice());
  }

  equals(other: DreidelState): boolean {
    return this.orient.every((g, i) => g === other.orient[i]);
  }

  isHome(): boolean {
    return this.orient.every((g) => g === OrientationTable.IDENTITY);
  }

  /** World transform of a piece (orientation . home). */
  matrix(i: number): Mat3 {
    let m = this.mats[i];
    if (!m) {
      m = mat3Mul(this.model.table.get(this.orient[i]), this.model.pieces[i].home);
      this.mats[i] = m;
    }
    return m;
  }

  /** The sample points of piece i in the world, flat xyz. */
  worldSamples(i: number): Float64Array {
    let w = this.worlds[i];
    if (!w) {
      const m = this.matrix(i);
      const src = this.model.shapes[this.model.pieces[i].shape].samples;
      w = new Float64Array(src.length);
      for (let k = 0; k < src.length; k += 3) {
        const x = src[k];
        const y = src[k + 1];
        const z = src[k + 2];
        w[k] = m[0] * x + m[1] * y + m[2] * z;
        w[k + 1] = m[3] * x + m[4] * y + m[5] * z;
        w[k + 2] = m[6] * x + m[7] * y + m[8] * z;
      }
      this.worlds[i] = w;
    }
    return w;
  }

  /** 1 inside the layer slab, -1 wholly outside it, 0 across a boundary. */
  private layerSide(i: number, coord: number, lo: number, hi: number): -1 | 0 | 1 {
    const w = this.worldSamples(i);
    let mn = Infinity;
    let mx = -Infinity;
    for (let k = coord; k < w.length; k += 3) {
      if (w[k] < mn) mn = w[k];
      if (w[k] > mx) mx = w[k];
    }
    if (mn >= lo - STRADDLE_TOL && mx <= hi + STRADDLE_TOL) return 1;
    if (mx <= lo + STRADDLE_TOL || mn >= hi - STRADDLE_TOL) return -1;
    return 0;
  }

  /** 1 inside the corner's cone, -1 wholly outside, 0 across it. */
  private coneSide(i: number, c: CornerDef): -1 | 0 | 1 {
    const w = this.worldSamples(i);
    let inside = 0;
    let outside = 0;
    const n = w.length / 3;
    for (let k = 0; k < w.length; k += 3) {
      const g = coneG(c, [w[k], w[k + 1], w[k + 2]]);
      if (g <= STRADDLE_TOL) inside++;
      if (g >= -STRADDLE_TOL) outside++;
    }
    if (inside === n) return 1;
    if (outside === n) return -1;
    return 0;
  }

  /** Side of piece i for a turn: 1 turns with it, -1 stays, 0 blocks it. */
  side(i: number, turn: string): -1 | 0 | 1 {
    if (i === this.model.coreId) return -1;
    if (isLayerTurn(turn)) {
      const l = LAYERS[turn];
      return this.layerSide(i, l.coord, l.lo, l.hi);
    }
    return this.coneSide(i, cornerByName(turn)!);
  }

  turnCheck(turn: string): TurnCheck {
    const moving: number[] = [];
    const blockers: number[] = [];
    for (let i = 0; i < this.model.pieces.length; i++) {
      const s = this.side(i, turn);
      if (s === 1) moving.push(i);
      else if (s === 0) blockers.push(i);
    }
    return { ok: blockers.length === 0, moving, blockers };
  }

  canTurn(turn: string): boolean {
    for (let i = 0; i < this.model.pieces.length; i++) if (this.side(i, turn) === 0) return false;
    return true;
  }

  /** The turns that are possible right now. */
  freeTurns(): string[] {
    if (!this.freeCache) this.freeCache = ALL_TURNS.filter((t) => this.canTurn(t));
    return this.freeCache;
  }

  /** Apply a turn. Throws if it is blocked. Returns the pieces that moved. */
  apply(t: Turn): readonly number[] {
    const check = this.turnCheck(t.turn);
    if (!check.ok) throw new Error(`turn ${t.turn} is blocked`);
    const table = this.model.table;
    const q = table.intern(rotation(axisOf(t.turn), t.c, t.s));
    for (const i of check.moving) {
      this.orient[i] = table.mul(q, this.orient[i]);
      this.mats[i] = null;
      this.worlds[i] = null;
    }
    this.freeCache = null;
    return check.moving;
  }

  /**
   * Pairs of pieces that overlap: a sample point of one lies deeper than COLLISION_DEPTH inside the
   * other (the actual solid, the cell cut by the cube, placed by the current transform).
   */
  overlaps(): Array<[number, number]> {
    const pieces = this.model.pieces;
    const n = pieces.length;
    const centres: Vec3[] = [];
    for (let i = 0; i < n; i++) centres.push(mat3Vec(this.matrix(i), this.model.shapes[pieces[i].shape].centre));
    const out: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      const si = this.model.shapes[pieces[i].shape];
      for (let j = i + 1; j < n; j++) {
        const sj = this.model.shapes[pieces[j].shape];
        const d = Math.hypot(centres[i][0] - centres[j][0], centres[i][1] - centres[j][1], centres[i][2] - centres[j][2]);
        if (d > si.radius + sj.radius) continue;
        if (this.samplesInside(i, j) || this.samplesInside(j, i)) out.push([i, j]);
      }
    }
    return out;
  }

  /** Does any sample of piece a lie deep inside piece b? */
  private samplesInside(a: number, b: number): boolean {
    const w = this.worldSamples(a);
    const inv = mat3Transpose(this.matrix(b));
    const cons = this.model.shapes[this.model.pieces[b].shape].constraints;
    for (let k = 0; k < w.length; k += 3) {
      const q = mat3Vec(inv, [w[k], w[k + 1], w[k + 2]]);
      if (cellDepth(cons, q) > COLLISION_DEPTH) return true;
    }
    return false;
  }

  /** World normal of each of a piece's stickers. */
  stickerNormals(i: number): Vec3[] {
    const m = this.matrix(i);
    const shape = this.model.shapes[this.model.pieces[i].shape];
    return shape.stickerFaces.map((f) => mat3Vec(m, FACE_NORMAL[f]));
  }

  /** Pieces whose transform is not a cube rotation: they sit askew (a turned corner unit). */
  askew(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.model.pieces.length; i++) if (!isCubic(this.matrix(i))) out.push(i);
    return out;
  }

  isCubeShape(): boolean {
    return this.askew().length === 0;
  }

  /**
   * Solved by colour: a cube with one colour per face. Pieces of one shape in cube shape are
   * interchangeable only if their stickers agree, so this checks every sticker.
   */
  isSolved(): boolean {
    if (!this.isCubeShape()) return false;
    for (let i = 0; i < this.model.pieces.length; i++) {
      const p = this.model.pieces[i];
      const normals = this.stickerNormals(i);
      for (let k = 0; k < p.stickers.length; k++) {
        if (faceOf(normals[k]) !== p.stickers[k].color) return false;
      }
    }
    return true;
  }

  /** Pieces not on their home cell (seed point mapped by the current transform). */
  displaced(): number {
    let n = 0;
    for (let i = 0; i < this.model.pieces.length; i++) if (this.orient[i] !== OrientationTable.IDENTITY) n++;
    return n;
  }
}

/** The turns of the puzzle with the corners listed (for UIs). */
export const CORNER_TURNS: readonly string[] = CORNERS.map((c) => c.turn);
