import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Vec } from '../puzzle/vec';
import { CUT, EXACT_TOL } from './config';
import { type CubeFace, EDGES, EDGE_AXIS, EDGE_HANDLE, type EdgeName, FACE_NORMAL, faceOf } from './geometry';
import type { DecethModel } from './pieces';

/** What turns: the cap beyond an edge's cut, or the middle slice between it and the opposite cut. */
export type Layer = 'cap' | 'slice';

/** An exact turn: grip, layer, signed angle (right-handed about the edge's axis) and its cos/sin. */
export interface Turn {
  readonly edge: EdgeName;
  readonly layer: Layer;
  readonly angle: number;
  readonly c: number;
  readonly s: number;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces that turn. */
  readonly moving: readonly number[];
  /** Pieces the cut would have to go through. */
  readonly blockers: readonly number[];
}

/** A jumble stop: an angle where the turned part lines up with another edge's cut. */
export interface Stop extends Turn {
  readonly unlocks: readonly EdgeName[];
}

/** Angle offset used to tell an isolated alignment (a stop) from a cut that is always clear. */
const STOP_PROBE = 0.004;
const TWO_PI = 2 * Math.PI;

/** Lowest and highest e·x over a set of points: where a piece lies relative to an edge's cuts. */
function heights(pts: readonly Vec3[], e: Vec3): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) {
    const h = p[0] * e[0] + p[1] * e[1] + p[2] * e[2];
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  return [lo, hi];
}

/** 1 = turns with the layer, -1 = stays, 0 = the cut would go through it. */
function side(lo: number, hi: number, layer: Layer): 1 | -1 | 0 {
  if (layer === 'cap') return lo >= CUT - EXACT_TOL ? 1 : hi <= CUT + EXACT_TOL ? -1 : 0;
  if (lo >= -CUT - EXACT_TOL && hi <= CUT + EXACT_TOL) return 1;
  return lo >= CUT - EXACT_TOL || hi <= -CUT + EXACT_TOL ? -1 : 0;
}

/**
 * State of the DeCETH: one interned orientation per piece. Every turn is a rotation about an axis
 * through the centre, so a piece's orientation also fixes where it is.
 *
 * A turn is legal when no piece, visible or hidden, crosses the cut that bounds the turning part.
 * The real puzzle has a little play and lets a few small tips give way; this never lets one piece
 * pass through another.
 */
export class DecethState {
  readonly orient: Int32Array;
  /** World vertices per piece, rebuilt after the piece turns. */
  private readonly verts: Array<Vec3[] | null>;

  constructor(
    readonly model: DecethModel,
    orient?: Int32Array,
  ) {
    this.orient = orient ?? new Int32Array(model.pieces.length).fill(OrientationTable.IDENTITY);
    this.verts = new Array(model.pieces.length).fill(null);
  }

  static solved(model: DecethModel): DecethState {
    return new DecethState(model);
  }

  clone(): DecethState {
    return new DecethState(this.model, this.orient.slice());
  }

  equals(other: DecethState): boolean {
    return this.orient.every((g, i) => g === other.orient[i]);
  }

  /** Every piece back home in its home orientation. */
  isHome(): boolean {
    return this.orient.every((g) => g === OrientationTable.IDENTITY);
  }

  matrix(i: number): Mat3 {
    return this.model.table.get(this.orient[i]);
  }

  /** The piece's vertices where they are now. */
  vertices(i: number): readonly Vec3[] {
    let v = this.verts[i];
    if (!v) {
      const m = this.matrix(i);
      v = this.model.pieces[i].poly.vertices.map((p) => mat3Vec(m, p));
      this.verts[i] = v;
    }
    return v;
  }

  turnCheck(edge: EdgeName, layer: Layer = 'cap'): TurnCheck {
    const e = EDGE_HANDLE[edge];
    const moving: number[] = [];
    const blockers: number[] = [];
    for (let i = 0; i < this.orient.length; i++) {
      const [lo, hi] = heights(this.vertices(i), e);
      const s = side(lo, hi, layer);
      if (s === 1) moving.push(i);
      else if (s === 0) blockers.push(i);
    }
    return { ok: blockers.length === 0, moving, blockers };
  }

  /** Does the piece lie in the part that this grip turns (whether or not the turn is possible)? */
  contains(i: number, edge: EdgeName, layer: Layer): boolean {
    const [lo, hi] = heights(this.vertices(i), EDGE_HANDLE[edge]);
    return side(lo, hi, layer) === 1;
  }

  /** Grips of a layer that can turn right now. */
  freeEdges(layer: Layer = 'cap'): EdgeName[] {
    return EDGES.filter((e) => this.turnCheck(e, layer).ok);
  }

  /** Are the turned pieces (rotated by `rot`) clear of an edge's cut? */
  private movingClearOf(moving: readonly (readonly Vec3[])[], rot: Mat3, e: Vec3): boolean {
    for (const pts of moving) {
      const [lo, hi] = heights(pts.map((p) => mat3Vec(rot, p)), e);
      if (lo < CUT - EXACT_TOL && hi > CUT + EXACT_TOL) return false;
    }
    return true;
  }

  /**
   * Jumble stops of a grip in a direction (+1 = clockwise seen from outside the edge, i.e. negative
   * angles; -1 = anticlockwise), nearest first. A stop is an angle where the turned part lines up
   * exactly with another edge's cut that it crosses just before and after. Empty if the grip can't
   * turn at all.
   */
  stops(edge: EdgeName, dir: 1 | -1, limit = 6, layer: Layer = 'cap'): Stop[] {
    const chk = this.turnCheck(edge, layer);
    if (!chk.ok) return [];
    const a = EDGE_AXIS[edge];
    type Cand = { angle: number; c: number; s: number; edges: Set<EdgeName> };
    const cands: Cand[] = [];
    for (const i of chk.moving) {
      const m = this.matrix(i);
      for (const local of this.model.pieces[i].cutNormals) {
        const d = mat3Vec(m, local);
        const da = dot(d, a);
        if (Math.abs(Math.abs(da) - 1) < 1e-9) continue;
        for (const f of EDGES) {
          if (f === edge) continue;
          const cf = EDGE_AXIS[f];
          if (Math.abs(dot(cf, a) - da) > 1e-9) continue;
          const t = aligningTurn(a, d, cf);
          if (!t) continue;
          let ang = t.angle;
          if (dir > 0) ang = ang < -1e-9 ? ang : ang - TWO_PI;
          else ang = ang > 1e-9 ? ang : ang + TWO_PI;
          if (Math.abs(ang) >= TWO_PI - 1e-9) continue;
          const hit = cands.find((x) => Math.abs(x.angle - ang) < 1e-9);
          if (hit) hit.edges.add(f);
          else cands.push({ angle: ang, c: t.c, s: t.s, edges: new Set([f]) });
        }
      }
    }
    cands.sort((p, q) => Math.abs(p.angle) - Math.abs(q.angle));
    const pts = chk.moving.map((i) => this.vertices(i));
    const out: Stop[] = [];
    for (const cand of cands) {
      const rot = rotation(a, cand.c, cand.s);
      const short = cand.angle + dir * STOP_PROBE;
      const past = cand.angle - dir * STOP_PROBE;
      const before = rotation(a, Math.cos(short), Math.sin(short));
      const after = rotation(a, Math.cos(past), Math.sin(past));
      const unlocks = EDGES.filter((f) => {
        if (!cand.edges.has(f)) return false;
        const e = EDGE_HANDLE[f];
        if (!this.movingClearOf(pts, rot, e)) return false;
        return !(this.movingClearOf(pts, before, e) && this.movingClearOf(pts, after, e));
      });
      if (!unlocks.length) continue;
      out.push({ edge, layer, angle: cand.angle, c: cand.c, s: cand.s, unlocks });
      if (out.length >= limit) break;
    }
    return out;
  }

  /** Apply a turn. With `check`, throws if it is blocked. Returns the pieces that moved. */
  apply(t: Turn, check = true): readonly number[] {
    const chk = this.turnCheck(t.edge, t.layer);
    if (check && !chk.ok) {
      throw new Error(`turn ${t.edge} by ${((t.angle * 180) / Math.PI).toFixed(2)}° is blocked`);
    }
    const table = this.model.table;
    const q = table.intern(rotation(EDGE_AXIS[t.edge], t.c, t.s));
    for (const i of chk.moving) {
      this.orient[i] = table.mul(q, this.orient[i]);
      this.verts[i] = null;
    }
    return chk.moving;
  }

  /** World normal of each of a piece's stickers. */
  stickerNormals(i: number): Vec3[] {
    const m = this.matrix(i);
    return this.model.pieces[i].stickers.map((s) => mat3Vec(m, FACE_NORMAL[s.face]));
  }

  /** Pieces sticking out of the cube outline. */
  protruding(eps = 1e-6): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.orient.length; i++) {
      if (this.vertices(i).some((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])) > 1 + eps)) out.push(i);
    }
    return out;
  }

  /** The puzzle is a cube: nothing sticks out and every sticker lies flat on the surface. */
  isCubeShape(): boolean {
    if (this.protruding().length) return false;
    for (let i = 0; i < this.orient.length; i++) {
      const m = this.matrix(i);
      for (const s of this.model.pieces[i].stickers) {
        const n = mat3Vec(m, FACE_NORMAL[s.face]);
        if (!faceOf(n)) return false;
        if (Math.abs(dot(mat3Vec(m, s.polygon[0]), n) - 1) > 1e-6) return false;
      }
    }
    return true;
  }

  /** Solved by colour: a cube with one colour per face (identical pieces may be swapped). */
  isColourSolved(): boolean {
    if (!this.isCubeShape()) return false;
    const faceColour = new Map<CubeFace, CubeFace>();
    for (let i = 0; i < this.orient.length; i++) {
      const stickers = this.model.pieces[i].stickers;
      const normals = this.stickerNormals(i);
      for (let k = 0; k < stickers.length; k++) {
        const f = faceOf(normals[k])!;
        const prev = faceColour.get(f);
        if (prev && prev !== stickers[k].face) return false;
        faceColour.set(f, stickers[k].face);
      }
    }
    return true;
  }
}
