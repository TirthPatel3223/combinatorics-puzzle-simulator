import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec, normalize } from '../puzzle/vec';
import { FACE_IDS, type FaceId, PATTERN, VARIANT_INFO } from './config';
import {
  CORNERS,
  type CircleName,
  type CornerName,
  FACE_NORMAL,
  ORIENTATION_TABLE,
  type TurnName,
  circleOfFaces,
  cornerOfTurn,
  faceFromNormal,
  isCircleTurn,
} from './geometry';
import type { Mixup1Model } from './pieces';

/**
 * Exact, drift-free state for the MFJS MeiLong Skewb Mixup series (I, II, III).
 */

export interface Turn {
  readonly turn: TurnName;
  readonly angle: number;
  readonly steps60: number;
}

export interface AlignedCircle {
  readonly name: CircleName;
  readonly pieces: readonly number[];
  readonly center: Vec3;
  readonly axis: Vec3;
}

export interface TurnCheck {
  readonly ok: boolean;
  readonly moving: readonly number[];
  readonly blockers: readonly number[];
  readonly reason?: string;
}

const TOL = 1e-4;
const RAD_60 = Math.PI / 3;
const T_FACTOR = PATTERN.sphereCenterFactor;
const LOCAL_POCKETS: readonly Vec3[] = [
  [0.5 * T_FACTOR, 0.5 * T_FACTOR, T_FACTOR],
  [-0.5 * T_FACTOR, 0.5 * T_FACTOR, T_FACTOR],
  [-0.5 * T_FACTOR, -0.5 * T_FACTOR, T_FACTOR],
  [0.5 * T_FACTOR, -0.5 * T_FACTOR, T_FACTOR],
];

export class Mixup1State {
  readonly orient: Int32Array;
  private readonly mats: Array<Mat3 | null>;

  constructor(
    readonly model: Mixup1Model,
    orient?: Int32Array,
  ) {
    this.orient = orient ?? new Int32Array(model.pieces.length);
    this.mats = new Array(model.pieces.length).fill(null);
  }

  static solved(model: Mixup1Model): Mixup1State {
    return new Mixup1State(model);
  }

  clone(): Mixup1State {
    return new Mixup1State(this.model, this.orient.slice());
  }

  equals(other: Mixup1State): boolean {
    return this.orient.every((g, i) => g === other.orient[i]);
  }

  matrix(i: number): Mat3 {
    let m = this.mats[i];
    if (!m) {
      m = mat3Mul(ORIENTATION_TABLE.get(this.orient[i]), this.model.pieces[i].home);
      this.mats[i] = m;
    }
    return m;
  }

  private worldPoint(i: number, p: Vec3): Vec3 {
    const m = this.matrix(i);
    return [
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
      m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
      m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
    ];
  }

  /** True when all 8 Corners & 6 Centers sit in Skewb-aligned cube frame O (orient < 24). */
  isSkewbAligned(): boolean {
    for (const id of this.model.cornerIds) {
      if (this.orient[id] >= 24) return false;
    }
    for (const id of this.model.centerIds) {
      if (this.orient[id] >= 24) return false;
    }
    return true;
  }

  /** True when Skewb-aligned AND every circle sector sits flush on a cube face (no protruding wings). */
  isCubeShape(): boolean {
    if (!this.isSkewbAligned()) return false;
    if (this.model.variant === 1) {
      for (const id of this.model.sectorIds) {
        if (this.orient[id] >= 24) return false;
      }
      return true;
    }
    for (const id of this.model.sectorIds) {
      const m = this.matrix(id);
      if (faceFromNormal([m[2], m[5], m[8]]) === null) return false;
    }
    return true;
  }

  /** Number of sectors protruding out of the cube faces (non-zero on shape-shifted V2/V3). */
  protrudingSectors(): number {
    let n = 0;
    for (const id of this.model.sectorIds) {
      const m = this.matrix(id);
      if (faceFromNormal([m[2], m[5], m[8]]) === null) n++;
    }
    return n;
  }

  isSolved(): boolean {
    if (!this.isCubeShape()) return false;
    for (const id of this.model.centerIds) {
      const m = this.matrix(id);
      const face = faceFromNormal([m[2], m[5], m[8]]);
      if (face !== this.model.pieces[id].stickers[0].color) return false;
    }
    for (const id of this.model.cornerIds) {
      if (this.orient[id] !== 0) return false;
    }
    for (const id of this.model.sectorIds) {
      const m = this.matrix(id);
      const face = faceFromNormal([m[2], m[5], m[8]]);
      if (face !== this.model.pieces[id].stickers[0].color) return false;
    }
    return true;
  }

  activeSkewedCorner(): CornerName | null {
    if (this.isSkewbAligned()) return null;
    for (const c of CORNERS) {
      let posAllSkewed = true;
      let negAllCube = true;
      let hasPos = false;
      for (const id of this.model.cornerIds) {
        const p = this.worldPoint(id, [1, 1, 1]);
        const d = dot(p, c.sign);
        if (d > 0.1) {
          hasPos = true;
          if (this.orient[id] < 24) posAllSkewed = false;
        } else if (d < -0.1) {
          if (this.orient[id] >= 24) negAllCube = false;
        }
      }
      if (hasPos && posAllSkewed && negAllCube) return c.name;
    }
    return null;
  }

  alignedCircles(): AlignedCircle[] {
    const skewedCorner = this.activeSkewedCorner();
    if (!skewedCorner) return [];
    const corner = cornerOfTurn(skewedCorner);

    let unskewRot: Mat3 | null = null;
    for (const dir of [1, -1] as const) {
      const candidate = axisAngleMat3(corner.axis, dir * RAD_60);
      for (const id of this.model.centerIds) {
        if (this.orient[id] >= 24) {
          const m = this.matrix(id);
          const un = mat3Mul(candidate, m);
          if (faceFromNormal([un[2], un[5], un[8]]) !== null) {
            unskewRot = candidate;
            break;
          }
        }
      }
      if (unskewRot) break;
    }
    if (!unskewRot) return [];

    type Pocket = { centerPos: Vec3; face: FaceId };
    const statPockets: Pocket[] = [];
    const skewPockets: Pocket[] = [];

    for (const id of this.model.centerIds) {
      const m = this.matrix(id);
      const n: Vec3 = [m[2], m[5], m[8]];
      const isSkew = this.orient[id] >= 24;
      const f = isSkew ? faceFromNormal(mat3Vec(unskewRot, n)) : faceFromNormal(n);
      if (!f) continue;
      for (const lp of LOCAL_POCKETS) {
        const wp = this.worldPoint(id, lp);
        if (Math.abs(dot(wp, corner.sign)) < 1e-3) {
          (isSkew ? skewPockets : statPockets).push({ centerPos: wp, face: f });
        }
      }
    }

    const out: AlignedCircle[] = [];
    for (const st of statPockets) {
      const match = skewPockets.find(
        (sk) =>
          Math.abs(st.centerPos[0] - sk.centerPos[0]) +
            Math.abs(st.centerPos[1] - sk.centerPos[1]) +
            Math.abs(st.centerPos[2] - sk.centerPos[2]) <
          1e-3,
      );
      if (!match) continue;
      const cname = circleOfFaces(match.face, st.face);
      if (!cname) continue;

      const pieces: number[] = [];
      for (const sid of this.model.sectorIds) {
        const sc = this.worldPoint(sid, this.model.pieces[sid].localSphereCenter!);
        if (
          Math.abs(sc[0] - st.centerPos[0]) +
            Math.abs(sc[1] - st.centerPos[1]) +
            Math.abs(sc[2] - st.centerPos[2]) <
          1e-3
        ) {
          pieces.push(sid);
        }
      }
      out.push({
        name: cname,
        pieces,
        center: st.centerPos,
        axis: normalize(st.centerPos),
      });
    }
    return out;
  }

  turnCheck(turn: TurnName, steps60?: number): TurnCheck {
    if (isCircleTurn(turn)) {
      const aligned = this.alignedCircles().find((c) => c.name === turn);
      if (!aligned) {
        return {
          ok: false,
          moving: [],
          blockers: [],
          reason: `Circle ${turn} is not aligned (skew a corner 60° first)`,
        };
      }
      return { ok: true, moving: [...aligned.pieces], blockers: [] };
    }

    const corner = cornerOfTurn(turn);
    const n = corner.sign;
    const moving: number[] = [];
    const blockers: number[] = [];

    for (let i = 0; i < this.model.pieces.length; i++) {
      const piece = this.model.pieces[i];
      let hasPos = false;
      let hasNeg = false;
      for (const s of piece.samples) {
        const d = dot(this.worldPoint(i, s), n);
        if (d > TOL) hasPos = true;
        else if (d < -TOL) hasNeg = true;
      }
      if (hasPos && hasNeg) {
        blockers.push(i);
      } else if (hasPos) {
        moving.push(i);
      }
    }

    if (blockers.length > 0) {
      return { ok: false, moving, blockers, reason: `${turn} is blocked by skewed pieces` };
    }

    if (steps60 !== undefined && Math.abs(steps60 % 2) === 1) {
      const active = this.activeSkewedCorner();
      if (active && active !== turn) {
        return {
          ok: false,
          moving,
          blockers: [],
          reason: `Finish ${active} (60°) first before skewing ${turn}`,
        };
      }
    }

    return { ok: true, moving, blockers: [] };
  }

  canTurn(turn: TurnName, steps60?: number): boolean {
    return this.turnCheck(turn, steps60).ok;
  }

  freeTurns(): TurnName[] {
    const out: TurnName[] = [];
    for (const c of CORNERS) {
      if (this.canTurn(c.name)) out.push(c.name);
    }
    for (const ac of this.alignedCircles()) {
      out.push(ac.name);
    }
    return out;
  }

  apply(t: Turn): void {
    const check = this.turnCheck(t.turn, t.steps60);
    if (!check.ok) {
      throw new Error(`Illegal turn ${t.turn}: ${check.reason ?? 'blocked'}`);
    }

    if (isCircleTurn(t.turn)) {
      const ac = this.alignedCircles().find((c) => c.name === t.turn)!;
      const deg = Math.round((t.angle * 180) / Math.PI);
      const stepDeg = VARIANT_INFO[this.model.variant].circleStepDeg;
      if (deg === 0 || Math.abs(deg) % stepDeg !== 0) {
        throw new Error(`Invalid circle angle ${deg}° for Skewb Mixup ${this.model.variant}`);
      }
      const genKey = `C:${ac.center.map((v) => Math.round(v * 1e3)).join(',')}:${deg}`;
      const rot = axisAngleMat3(ac.axis, t.angle);
      for (const i of check.moving) {
        this.orient[i] = ORIENTATION_TABLE.mulWith(genKey, rot, this.orient[i]);
        this.mats[i] = null;
      }
      return;
    }

    const steps = ((t.steps60 % 6) + 6) % 6;
    if (steps === 0) return;
    const corner = cornerOfTurn(t.turn);
    const genKey = `S:${corner.id}:${steps}`;
    const rot = axisAngleMat3(corner.axis, steps * RAD_60);
    for (const i of check.moving) {
      this.orient[i] = ORIENTATION_TABLE.mulWith(genKey, rot, this.orient[i]);
      this.mats[i] = null;
    }
  }

  displacedCount(): number {
    let n = 0;
    for (const id of this.model.centerIds) {
      const m = this.matrix(id);
      const face = faceFromNormal([m[2], m[5], m[8]]);
      if (face !== this.model.pieces[id].stickers[0].color) n++;
    }
    for (const id of this.model.cornerIds) {
      if (this.orient[id] !== 0) n++;
    }
    for (const id of this.model.sectorIds) {
      const m = this.matrix(id);
      const face = faceFromNormal([m[2], m[5], m[8]]);
      if (face !== this.model.pieces[id].stickers[0].color) n++;
    }
    return n;
  }

  unsolvedSectors(): number {
    let n = 0;
    for (const id of this.model.sectorIds) {
      const m = this.matrix(id);
      const face = faceFromNormal([m[2], m[5], m[8]]);
      if (face !== this.model.pieces[id].stickers[0].color) n++;
    }
    return n;
  }

  unsolvedHalves(): number {
    return this.unsolvedSectors();
  }

  pieceWorldStickers(i: number): Array<{ face: FaceId | null; color: FaceId }> {
    const piece = this.model.pieces[i];
    const m = this.matrix(i);
    return piece.stickers.map((s) => {
      const ln = FACE_NORMAL[s.localFace];
      const wn: Vec3 = [
        m[0] * ln[0] + m[1] * ln[1] + m[2] * ln[2],
        m[3] * ln[0] + m[4] * ln[1] + m[5] * ln[2],
        m[6] * ln[0] + m[7] * ln[1] + m[8] * ln[2],
      ];
      let face: FaceId | null = null;
      for (const f of FACE_IDS) {
        const fn = FACE_NORMAL[f];
        if (dot(fn, wn) > 0.99) {
          face = f;
          break;
        }
      }
      return { face, color: s.color };
    });
  }
}
