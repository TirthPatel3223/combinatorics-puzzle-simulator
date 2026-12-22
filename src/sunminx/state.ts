/**
 * Where every piece is, and which faces can turn.
 *
 * A piece is its canonical shape under a rotation about the centre. Turns are multiples of 36°, and
 * about different faces they generate infinitely many rotations, so rotations are interned as they
 * appear. A layer is a ball centred on its axis: turning it cannot make anything collide, so a face
 * can turn exactly when no sticker piece is partly inside its ball. That is the same for every angle.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { STRADDLE_TOL } from './config';
import { BALL_CENTRES, BALL_RADIUS, FACES, FACE_COUNT } from './geometry';
import { PIECES, SHAPES, shapeSamples } from './pieces';

export interface Move {
  readonly face: number;
  /** Tenths of a revolution (36°), clockwise seen from outside the face: -4..5, never 0. */
  readonly k: number;
}

/** Into -4..5 (0 is no turn). */
export const normalizeTenths = (k: number): number => {
  const r = ((Math.round(k) % 10) + 10) % 10;
  return r > 5 ? r - 10 : r;
};

export const invertMove = (m: Move): Move => ({ face: m.face, k: normalizeTenths(-m.k) });

/** Right-handed angle about the face's outward normal. */
export const moveAngle = (m: Move): number => (-m.k * Math.PI) / 5;

// ---------------------------------------------------------------- interned rotations

const ROTATIONS: Mat3[] = [];
const INDEX = new Map<string, number>();
function intern(m: Mat3): number {
  const key = m.map((v) => Math.round(v * 1e6) + 0).join(',');
  let i = INDEX.get(key);
  if (i === undefined) {
    i = ROTATIONS.length;
    ROTATIONS.push(m);
    INDEX.set(key, i);
  }
  return i;
}

const TURNS: readonly (readonly Mat3[])[] = FACES.map((f) =>
  Array.from({ length: 10 }, (_, k) => axisAngleMat3(f.n, (-k * Math.PI) / 5)),
);

const composed = new Map<number, number>();
/** Rotation `r` followed by a turn of `k` tenths of face `f`. */
function turned(r: number, f: number, k: number): number {
  const key = r * 128 + f * 10 + ((k + 10) % 10);
  let out = composed.get(key);
  if (out === undefined) composed.set(key, (out = intern(mat3Mul(TURNS[f][(k + 10) % 10], ROTATIONS[r]))));
  return out;
}

// ---------------------------------------------------------------- inside, outside or across

export const OUTSIDE = 0;
export const INSIDE = 1;
export const ACROSS = 2;

const sides = new Map<number, Int8Array>();
/** Where shape `s` turned by rotation `r` sits relative to each face's ball. */
function sidesOf(s: number, r: number): Int8Array {
  const key = r * 16 + s;
  let out = sides.get(key);
  if (out) return out;
  out = new Int8Array(FACE_COUNT);
  const { points, centre, radius } = shapeSamples()[s];
  const m = ROTATIONS[r];
  const lo = BALL_RADIUS - STRADDLE_TOL;
  const hi = BALL_RADIUS + STRADDLE_TOL;
  for (let f = 0; f < FACE_COUNT; f++) {
    // the ball centre in the shape's own frame (the inverse of a rotation is its transpose)
    const c = BALL_CENTRES[f];
    const x = m[0] * c[0] + m[3] * c[1] + m[6] * c[2];
    const y = m[1] * c[0] + m[4] * c[1] + m[7] * c[2];
    const z = m[2] * c[0] + m[5] * c[1] + m[8] * c[2];
    const d = Math.hypot(centre[0] - x, centre[1] - y, centre[2] - z);
    if (d + radius <= hi) {
      out[f] = INSIDE;
      continue;
    }
    if (d - radius >= lo) continue;
    let within = false;
    let beyond = false;
    let deepest = 0;
    for (let i = 0; i < points.length && !(within && beyond); i += 3) {
      const dx = points[i] - x;
      const dy = points[i + 1] - y;
      const dz = points[i + 2] - z;
      const q = dx * dx + dy * dy + dz * dz;
      if (q < lo * lo) within = true;
      else if (q > hi * hi) beyond = true;
      deepest += q < BALL_RADIUS * BALL_RADIUS ? 1 : -1;
    }
    out[f] = within && beyond ? ACROSS : within || (!beyond && deepest > 0) ? INSIDE : OUTSIDE;
  }
  sides.set(key, out);
  return out;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces the turn carries. */
  readonly moving: readonly number[];
  /** Sticker pieces lying across the layer's boundary; any one of them blocks the turn. */
  readonly straddlers: readonly number[];
}

const HOME: readonly number[] = PIECES.map((p) => intern(p.home));
const HIDDEN: readonly boolean[] = PIECES.map((p) => SHAPES[p.shape].kind === 'hidden');

export class SunminxState {
  private constructor(private readonly rot: Int32Array) {}

  static solved(): SunminxState {
    return new SunminxState(Int32Array.from(HOME));
  }

  clone(): SunminxState {
    return new SunminxState(Int32Array.from(this.rot));
  }

  /** Rotation taking the canonical shape to where piece `id` is now. */
  orientation(id: number): Mat3 {
    return ROTATIONS[this.rot[id]];
  }

  side(id: number, face: number): number {
    return sidesOf(PIECES[id].shape, this.rot[id])[face];
  }

  checkTurn(face: number): TurnCheck {
    const moving: number[] = [];
    const straddlers: number[] = [];
    for (let id = 0; id < PIECES.length; id++) {
      const s = this.side(id, face);
      if (s === INSIDE) moving.push(id);
      else if (s === ACROSS) {
        if (!HIDDEN[id]) straddlers.push(id);
        // a hidden piece never blocks: it goes with the side most of it is on
        else if (this.mostlyInside(id, face)) moving.push(id);
      }
    }
    return { ok: straddlers.length === 0, moving, straddlers };
  }

  private mostlyInside(id: number, face: number): boolean {
    const c = mat3Vec(this.orientation(id), shapeSamples()[PIECES[id].shape].centre);
    const b = BALL_CENTRES[face];
    return Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) < BALL_RADIUS;
  }

  canTurn(face: number): boolean {
    for (let id = 0; id < PIECES.length; id++) if (!HIDDEN[id] && this.side(id, face) === ACROSS) return false;
    return true;
  }

  /** Make the turn and return the pieces it carried, or null if the face is blocked. */
  apply(m: Move): readonly number[] | null {
    const k = normalizeTenths(m.k);
    if (k === 0) return [];
    const check = this.checkTurn(m.face);
    if (!check.ok) return null;
    this.carry(m, check.moving);
    return check.moving;
  }

  /** Turn exactly these pieces: for a move already checked (by checkTurn, here or in the scramble worker). */
  carry(m: Move, moving: readonly number[]): void {
    const k = normalizeTenths(m.k);
    for (const id of moving) this.rot[id] = turned(this.rot[id], m.face, k);
  }

  /** The direction each sticker of a piece faces now. */
  stickerNormals(id: number): Vec3[] {
    const m = this.orientation(id);
    return SHAPES[PIECES[id].shape].faces.map((f) => mat3Vec(m, FACES[f].n));
  }

  /** Stickers that are not on the face of their own colour. */
  wrongStickers(): number {
    let n = 0;
    for (let id = 0; id < PIECES.length; id++) {
      const normals = this.stickerNormals(id);
      for (let i = 0; i < normals.length; i++) if (dot(normals[i], FACES[PIECES[id].colors[i]].n) < 0.999) n++;
    }
    return n;
  }

  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }

  /** Does every sticker lie on a face of the dodecahedron (nothing juts out)? */
  isDodecahedron(): boolean {
    for (let id = 0; id < PIECES.length; id++) {
      for (const n of this.stickerNormals(id)) if (!FACES.some((f) => dot(f.n, n) > 0.999)) return false;
    }
    return true;
  }

  /** Faces that can turn now. */
  freeFaces(): number[] {
    return FACES.map((_, f) => f).filter((f) => this.canTurn(f));
  }
}
