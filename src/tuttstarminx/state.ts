import { OrientationTable, aligningTurn, rotation } from '../curvy/orient';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { CUT } from './config';
import { FACE_NORMALS, GROUP, HEXAGONS, TURN_COUNT, faceOf } from './geometry';
import { COLOURED, PIECES, PIECE_COUNT, SHAPES } from './pieces';

/** An exact turn: a part (0-19) and its signed right-handed angle about the hexagon's outward axis. */
export interface Turn {
  readonly part: number;
  readonly angle: number;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces beyond the cut. */
  readonly moving: readonly number[];
  /** Pieces lying across the cut. */
  readonly blockers: readonly number[];
}

/** An angle at which the turning part lines up with the cut of an overlapping part. */
export interface Stop extends Turn {
  /** Parts whose cut the turned pieces no longer cross there. */
  readonly aligns: readonly number[];
}

/** A piece crosses a cut only if it reaches further than this past it. Aligned cuts give about 1e-12. */
const TOL = 1e-7;
/** Angle offset that tells an isolated alignment (a stop) from a cut that is clear all the way. */
const PROBE = 0.003;
const TWO_PI = 2 * Math.PI;
const THIRD = TWO_PI / 3;

const VERTS: readonly Float64Array[] = SHAPES.map((s) => Float64Array.from(s.poly.vertices.flat()));

/** Which side of the cut below hexagon axis `n` a shape in place `m` lies: 1 beyond it, -1 below, 0 across. */
function sideOf(shape: number, m: Mat3, n: Vec3): -1 | 0 | 1 {
  // The axis in the shape's own frame.
  const x = m[0] * n[0] + m[3] * n[1] + m[6] * n[2];
  const y = m[1] * n[0] + m[4] * n[1] + m[7] * n[2];
  const z = m[2] * n[0] + m[5] * n[1] + m[8] * n[2];
  const v = VERTS[shape];
  let above = false;
  let below = false;
  for (let i = 0; i < v.length; i += 3) {
    const d = v[i] * x + v[i + 1] * y + v[i + 2] * z - CUT;
    if (d > TOL) above = true;
    else if (d < -TOL) below = true;
    if (above && below) return 0;
  }
  return above ? 1 : -1;
}

/**
 * Places of the pieces and what is known about them, shared by all states. A place is the rotation of a
 * piece's shape about the centre. All turns are about axes through the centre, so that says where it is.
 */
class Places {
  readonly table = new OrientationTable();
  readonly home: Int32Array;
  /** sides[shape][place]: the side of each of the 20 cuts. */
  private readonly sides: Int8Array[][] = SHAPES.map(() => []);
  /** Places that are rotations of the solid: the piece fills a piece's place of the solved shape. */
  private readonly regular: Set<number>;

  constructor() {
    const ids = new Map(GROUP.map((g) => [g, this.table.intern(g)]));
    this.home = Int32Array.from(PIECES, (p) => ids.get(p.home)!);
    this.regular = new Set(ids.values());
  }

  sidesOf(shape: number, place: number): Int8Array {
    let s = this.sides[shape][place];
    if (!s) {
      const m = this.table.get(place);
      s = Int8Array.from(HEXAGONS, (n) => sideOf(shape, m, n));
      this.sides[shape][place] = s;
    }
    return s;
  }

  isRegular = (place: number): boolean => this.regular.has(place);
}

const PLACES = new Places();

/**
 * State of the puzzle: the place of every piece, as an interned rotation, so nothing drifts however
 * long the play.
 *
 * A cut is a plane, so when no piece lies across it, everything beyond it is on one side of the plane
 * and everything else on the other: the part turns freely and can stop anywhere. After a third of a turn
 * every cut is in line again; after a jumbling turn (44.5° or 75.5°) three of the overlapping parts are.
 */
export class StarminxState {
  private constructor(readonly place: Int32Array) {}

  static solved(): StarminxState {
    return new StarminxState(PLACES.home.slice());
  }

  clone(): StarminxState {
    return new StarminxState(this.place.slice());
  }

  equals(other: StarminxState): boolean {
    return this.place.every((g, i) => g === other.place[i]);
  }

  isHome(): boolean {
    return this.place.every((g, i) => g === PLACES.home[i]);
  }

  /** World rotation of a piece's shape. */
  matrix(i: number): Mat3 {
    return PLACES.table.get(this.place[i]);
  }

  /** The parts whose side of the cut the piece is on now. */
  turnCaps(i: number): number[] {
    const s = PLACES.sidesOf(PIECES[i].shape, this.place[i]);
    return Array.from({ length: TURN_COUNT }, (_, h) => h).filter((h) => s[h] === 1);
  }

  turnCheck(part: number): TurnCheck {
    const moving: number[] = [];
    const blockers: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) {
      const s = PLACES.sidesOf(PIECES[i].shape, this.place[i])[part];
      if (s === 1) moving.push(i);
      else if (s === 0) blockers.push(i);
    }
    return { ok: blockers.length === 0, moving, blockers };
  }

  canTurn(part: number): boolean {
    for (let i = 0; i < PIECE_COUNT; i++) if (PLACES.sidesOf(PIECES[i].shape, this.place[i])[part] === 0) return false;
    return true;
  }

  /** The parts that can turn now. */
  freeParts(): number[] {
    const out: number[] = [];
    for (let h = 0; h < TURN_COUNT; h++) if (this.canTurn(h)) out.push(h);
    return out;
  }

  /**
   * Stops of a part in a direction (+1 = clockwise from outside, so negative angles), nearest first: the
   * thirds of a turn, and every angle where the turned pieces line up with the cut of an overlapping part
   * and do not just before or after. Empty when the part is blocked.
   */
  stops(part: number, dir: 1 | -1): Stop[] {
    const check = this.turnCheck(part);
    if (!check.ok) return [];
    const a = HEXAGONS[part];
    const normals = new Map<string, Vec3>();
    for (const i of check.moving) {
      const m = this.matrix(i);
      for (const c of SHAPES[PIECES[i].shape].cuts) {
        const n = mat3Vec(m, c);
        const key = `${Math.round(n[0] * 1e6)},${Math.round(n[1] * 1e6)},${Math.round(n[2] * 1e6)}`;
        if (!normals.has(key)) normals.set(key, n);
      }
    }
    const found: { angle: number; targets: Set<number> }[] = [{ angle: -dir * THIRD, targets: new Set() }, { angle: -dir * 2 * THIRD, targets: new Set() }];
    for (const n of normals.values()) {
      const na = dot(n, a);
      if (na > 1 - 1e-9) continue;
      for (let b = 0; b < TURN_COUNT; b++) {
        if (b === part || Math.abs(dot(HEXAGONS[b], a) - na) > 1e-8) continue;
        const t = aligningTurn(a, n, HEXAGONS[b]);
        if (!t) continue;
        let angle = t.angle;
        if (dir > 0) angle = angle < -1e-7 ? angle : angle - TWO_PI;
        else angle = angle > 1e-7 ? angle : angle + TWO_PI;
        if (Math.abs(angle) >= TWO_PI - 1e-6) continue;
        let hit = found.find((f) => Math.abs(f.angle - angle) < 1e-7);
        if (!hit) found.push((hit = { angle, targets: new Set() }));
        hit.targets.add(b);
      }
    }
    const clear = (angle: number, target: number): boolean => {
      const q = rotation(a, Math.cos(angle), Math.sin(angle));
      return check.moving.every((i) => sideOf(PIECES[i].shape, mat3Mul(q, this.matrix(i)), HEXAGONS[target]) !== 0);
    };
    const out: Stop[] = [];
    for (const { angle, targets } of found.sort((p, q) => Math.abs(p.angle) - Math.abs(q.angle))) {
      const aligns = [...targets].filter((t) => clear(angle, t) && !(clear(angle + PROBE, t) && clear(angle - PROBE, t))).sort((p, q) => p - q);
      const third = Math.abs((Math.abs(angle) / THIRD) % 1) < 1e-9 || Math.abs(((Math.abs(angle) / THIRD) % 1) - 1) < 1e-9;
      if (aligns.length || third) out.push({ part, angle, aligns });
    }
    return out;
  }

  /** Apply a turn. Throws if it is blocked. Returns the pieces that moved. */
  apply(t: Turn): readonly number[] {
    const check = this.turnCheck(t.part);
    if (!check.ok) throw new Error('blocked');
    const q = PLACES.table.intern(rotation(HEXAGONS[t.part], Math.cos(t.angle), Math.sin(t.angle)));
    for (const i of check.moving) this.place[i] = PLACES.table.mul(q, this.place[i]);
    return check.moving;
  }

  /** Coloured pieces that do not fill a place of the solved shape. */
  displaced(): number[] {
    return COLOURED.filter((i) => !PLACES.isRegular(this.place[i]));
  }

  /** Is the puzzle a truncated icosahedron again (whatever the colours)? */
  isInShape(): boolean {
    return COLOURED.every((i) => PLACES.isRegular(this.place[i]));
  }

  /** Face each sticker of a piece in shape is on now. */
  facesOf(i: number): number[] {
    const m = this.matrix(i);
    return SHAPES[PIECES[i].shape].stickers.map((s) => faceOf(mat3Vec(m, s.normal)));
  }

  /** One colour on every face, however the puzzle is held. */
  isSolved(): boolean {
    return this.isInShape() && this.wrongStickers() === 0;
  }

  /** Stickers off their face (in shape), with the puzzle held whichever of its 60 ways makes that fewest. */
  wrongStickers(): number {
    const F = FACE_NORMALS.length;
    const seen = new Int32Array(F * F);
    let total = 0;
    for (const i of COLOURED) {
      if (!PLACES.isRegular(this.place[i])) {
        total += PIECES[i].faces.length;
        continue;
      }
      this.facesOf(i).forEach((at, k) => {
        seen[at * F + PIECES[i].faces[k]]++;
        total++;
      });
    }
    let best = 0;
    for (const map of FACE_MAP) {
      let right = 0;
      for (let f = 0; f < F; f++) right += seen[map[f] * F + f];
      best = Math.max(best, right);
    }
    return total - best;
  }
}

/** FACE_MAP[g][f]: the face that rotation g carries face f to. */
const FACE_MAP: readonly (readonly number[])[] = GROUP.map((g) => FACE_NORMALS.map((n) => faceOf(mat3Vec(g, n))));
