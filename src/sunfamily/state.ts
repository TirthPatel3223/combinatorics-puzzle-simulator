/**
 * Where every piece is, and which faces can turn.
 *
 * A piece's place is a face whose layer holds it, and the exact rotation of its shape in the chart of
 * that face (geometry.ts). The same place can be written in the chart of every face that holds the
 * piece; the lowest face number is used. A turn by k tenths is exactly k slots in the turning face's
 * chart, so ten 36° turns are the identity and no misfit ever piles up, however long the sequence.
 *
 * Whether a piece is inside a layer, outside it or across its boundary is decided in the chart with
 * the Sunminx's own balls and tolerance: a face is blocked here exactly when the same pieces would
 * block it on the Sunminx. (The real puzzle's joints take up the difference of at most 1.5°.)
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3ToQuat, mat3Transpose, mat3Vec } from '../puzzle/vec';
import { STRADDLE_TOL } from '../sunminx/config';
import { BALL_RADIUS, FACES as SUN_FACES } from '../sunminx/geometry';
import { type Geometry, createGeometry, slotBall, slotNormal, slotTurn } from './geometry';
import { SHAPES, type SunPiece, createPieces, shapeKind, shapeSamples } from './pieces';
import type { SunSpec } from './spec';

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

export const OUTSIDE = 0;
export const INSIDE = 1;
export const ACROSS = 2;

/** A rigid placement: world = m · canonical + t. */
export interface Pose {
  readonly m: Mat3;
  readonly t: Vec3;
}

export interface TurnCheck {
  readonly ok: boolean;
  /** Pieces the turn carries. */
  readonly moving: readonly number[];
  /** Sticker pieces lying across the layer's boundary; any one of them blocks the turn. */
  readonly straddlers: readonly number[];
}

/** One place a shape can be in. */
interface Node {
  readonly shape: number;
  readonly face: number;
  /** Interned rotation in the chart of `face`. */
  readonly rot: number;
  /** For every face of the puzzle. */
  readonly sides: Int8Array;
  readonly next: Int32Array;
  pose: Pose | null;
}

const rotKey = (m: Mat3): string => m.map((v) => Math.round(v * 1e5) + 0).join(',');

/** A turned shape against the ball of a slot (or of the chart's own face, slot -1). */
function sideOf(shape: number, m: Mat3, slot: number): number {
  const { points, centre, radius } = shapeSamples()[shape];
  const ball = slot < 0 ? ([0, Math.hypot(...slotBall(0)), 0] as Vec3) : slotBall(slot);
  const [x, y, z] = mat3Vec(mat3Transpose(m), ball);
  const d = Math.hypot(centre[0] - x, centre[1] - y, centre[2] - z);
  // hidden pieces never block: they go with the side their middle is on
  if (shapeKind(shape) === 'hidden') return d < BALL_RADIUS ? INSIDE : OUTSIDE;
  const lo = BALL_RADIUS - STRADDLE_TOL;
  const hi = BALL_RADIUS + STRADDLE_TOL;
  if (d + radius <= hi) return INSIDE;
  if (d - radius >= lo) return OUTSIDE;
  let within = false;
  let beyond = false;
  let inner = 0;
  for (let i = 0; i < points.length && !(within && beyond); i += 3) {
    const q = Math.hypot(points[i] - x, points[i + 1] - y, points[i + 2] - z);
    if (q < lo) within = true;
    else if (q > hi) beyond = true;
    inner += q < BALL_RADIUS ? 1 : -1;
  }
  return within && beyond ? ACROSS : within || (!beyond && inner > 0) ? INSIDE : OUTSIDE;
}

export interface Model {
  readonly spec: SunSpec;
  readonly geometry: Geometry;
  readonly pieces: readonly SunPiece[];
  readonly pieceCount: number;
  readonly stickerCount: number;
  readonly home: Int32Array;
  node(i: number): Node;
  /** Node after turning by k tenths of a face that holds the piece. */
  turned(node: number, face: number, k: number): number;
  /** Real placement of a node. */
  pose(node: number): Pose;
  /** Colours a piece of this shape must have in this place when solved, or null off the solid's shape. */
  solvedColors(node: number): readonly number[] | null;
  /** The rotation in the chart of a face that holds the piece. */
  rotationIn(node: number, face: number): Mat3;
  /** Pieces that touch at home, by kind of pair. */
  readonly nodeCount: number;
}

export function createModel(spec: SunSpec): Model {
  const geometry = createGeometry(spec);
  const { faces } = geometry;
  const pieces = createPieces(geometry);

  const rotations: Mat3[] = [];
  const rotIndex = new Map<string, number>();
  const intern = (m: Mat3): number => {
    const key = rotKey(m);
    let i = rotIndex.get(key);
    if (i === undefined) {
      rotIndex.set(key, (i = rotations.length));
      rotations.push(m);
    }
    return i;
  };

  /** Sides per shape and rotation: the chart's slots, whichever face it belongs to. */
  const slotSides = new Map<number, Int8Array>();
  const sideInSlot = (shape: number, rot: number, slot: number): number => {
    const key = rot * 16 + shape;
    let row = slotSides.get(key);
    if (!row) slotSides.set(key, (row = new Int8Array(10).fill(-1)));
    if (row[slot] < 0) row[slot] = sideOf(shape, rotations[rot], slot);
    return row[slot];
  };

  const nodes: Node[] = [];
  const nodeIndex = new Map<string, number>();
  const nodeAt = (shape: number, face: number, rot: number): number => {
    const key = `${shape}|${face}|${rot}`;
    let i = nodeIndex.get(key);
    if (i !== undefined) return i;
    const first = faces[face].neighbours.filter((n) => n.face < face && sideInSlot(shape, rot, n.slot) === INSIDE);
    if (first.length) {
      const lowest = first.reduce((a, b) => (b.face < a.face ? b : a)).face;
      i = nodeAt(shape, lowest, intern(mat3Mul(geometry.crossing(face, lowest), rotations[rot])));
    } else {
      const sides = new Int8Array(faces.length);
      sides[face] = INSIDE;
      for (const n of faces[face].neighbours) sides[n.face] = sideInSlot(shape, rot, n.slot);
      i = nodes.length;
      nodes.push({ shape, face, rot, sides, next: new Int32Array(faces.length * 10).fill(-1), pose: null });
    }
    nodeIndex.set(key, i);
    return i;
  };

  const rotationIn = (node: number, face: number): Mat3 => {
    const n = nodes[node];
    return n.face === face ? rotations[n.rot] : mat3Mul(geometry.crossing(n.face, face), rotations[n.rot]);
  };

  const turned = (node: number, face: number, k: number): number => {
    const n = nodes[node];
    const kk = ((k % 10) + 10) % 10;
    if (kk === 0) return node;
    const slot = face * 10 + kk;
    // clockwise seen from outside is towards lower slots
    if (n.next[slot] < 0) n.next[slot] = nodeAt(n.shape, face, intern(mat3Mul(slotTurn(-kk), rotationIn(node, face))));
    return n.next[slot];
  };

  const home = Int32Array.from(pieces, (p) => nodeAt(p.shape, p.face, intern(p.home)));

  /**
   * The charts of the faces that hold a piece put it in slightly different real places. It is drawn
   * at their average; a piece with a sticker flush with some of those faces listens to these alone.
   */
  const pose = (node: number): Pose => {
    const n = nodes[node];
    if (n.pose) return n.pose;
    const holding = faces.map((_, f) => f).filter((f) => n.sides[f] === INSIDE);
    const views = holding.map((f) => ({ f, m: rotationIn(node, f) }));
    const flush = views.filter((v) => SHAPES[n.shape].faces.some((s) => mat3Vec(v.m, SUN_FACES[s].n)[1] > 0.9999));
    const used = flush.length ? flush : views;
    const c = shapeSamples()[n.shape].centre;
    const q = [0, 0, 0, 0];
    const at = [0, 0, 0];
    let first: readonly number[] | null = null;
    for (const v of used) {
      const m = mat3Mul(faces[v.f].frame, v.m);
      const p = mat3ToQuat(m);
      first ??= p;
      const sign = p[0] * first[0] + p[1] * first[1] + p[2] * first[2] + p[3] * first[3] < 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) q[i] += sign * p[i];
      const w = mat3Vec(m, c);
      for (let i = 0; i < 3; i++) at[i] += (w[i] + faces[v.f].shift[i]) / used.length;
    }
    const m = quatMat(q);
    const mc = mat3Vec(m, c);
    n.pose = { m, t: [at[0] - mc[0], at[1] - mc[1], at[2] - mc[2]] };
    return n.pose;
  };

  // Every place an edge or corner has at home, in each of the ways it can sit there.
  const solved = new Map<number, readonly number[]>();
  pieces.forEach((p, id) => {
    const kind = shapeKind(p.shape);
    solved.set(home[id], p.colors);
    if (kind !== 'edge' && kind !== 'corner') return;
    const own = SHAPES[p.shape].faces;
    const order = own.length;
    const sum = own.reduce<Vec3>((s, f) => [s[0] + SUN_FACES[f].n[0], s[1] + SUN_FACES[f].n[1], s[2] + SUN_FACES[f].n[2]], [0, 0, 0]);
    const l = Math.hypot(...sum);
    for (let k = 1; k < order; k++) {
      const sym = axisAngleMat3([sum[0] / l, sum[1] / l, sum[2] / l], (2 * Math.PI * k) / order);
      // sticker i now lies where sticker to[i] was
      const to = own.map((f) => own.findIndex((h) => dot(mat3Vec(sym, SUN_FACES[f].n), SUN_FACES[h].n) > 0.999));
      solved.set(nodeAt(p.shape, p.face, intern(mat3Mul(p.home, sym))), to.map((i) => p.colors[i]));
    }
  });

  return {
    spec,
    geometry,
    pieces,
    pieceCount: pieces.filter((p) => shapeKind(p.shape) !== 'hidden').length,
    stickerCount: pieces.reduce((s, p) => s + p.colors.length, 0),
    home,
    node: (i) => nodes[i],
    turned,
    pose,
    solvedColors: (i) => solved.get(i) ?? null,
    rotationIn,
    get nodeCount() {
      return nodes.length;
    },
  };
}

/** Rotation matrix of a quaternion (any length) in the order mat3ToQuat gives. */
function quatMat(q: readonly number[]): Mat3 {
  const l = Math.hypot(...q);
  const [x, y, z, w] = q.map((v) => v / l);
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}

export class SunState {
  private constructor(
    readonly model: Model,
    private readonly at: Int32Array,
  ) {}

  static solved(model: Model): SunState {
    return new SunState(model, Int32Array.from(model.home));
  }

  clone(): SunState {
    return new SunState(this.model, Int32Array.from(this.at));
  }

  /** The place of a piece: equal numbers are the same place and orientation. */
  place(id: number): number {
    return this.at[id];
  }

  pose(id: number): Pose {
    return this.model.pose(this.at[id]);
  }

  side(id: number, face: number): number {
    return this.model.node(this.at[id]).sides[face];
  }

  checkTurn(face: number): TurnCheck {
    const moving: number[] = [];
    const straddlers: number[] = [];
    for (let id = 0; id < this.at.length; id++) {
      const s = this.side(id, face);
      if (s === INSIDE) moving.push(id);
      else if (s === ACROSS) straddlers.push(id);
    }
    return { ok: straddlers.length === 0, moving, straddlers };
  }

  canTurn(face: number): boolean {
    for (let id = 0; id < this.at.length; id++) if (this.side(id, face) === ACROSS) return false;
    return true;
  }

  freeFaces(): number[] {
    return this.model.geometry.faces.map((_, f) => f).filter((f) => this.canTurn(f));
  }

  /** Make the turn and return the pieces it carried, or null if the face is blocked. */
  apply(m: Move): readonly number[] | null {
    if (normalizeTenths(m.k) === 0) return [];
    const check = this.checkTurn(m.face);
    if (!check.ok) return null;
    this.carry(m, check.moving);
    return check.moving;
  }

  /** Turn exactly these pieces: for a move already checked (by checkTurn, here or in the scramble worker). */
  carry(m: Move, moving: readonly number[]): void {
    for (const id of moving) this.at[id] = this.model.turned(this.at[id], m.face, m.k);
  }

  /** Is each sticker of a piece where its colour belongs? */
  stickersRight(id: number): boolean[] {
    const { colors } = this.model.pieces[id];
    if (!colors.length) return [];
    const node = this.at[id];
    const want = this.model.solvedColors(node);
    if (want) return colors.map((c, i) => c === want[i]);
    // elsewhere a sticker is right only if it is flush with the face of its colour
    const n = this.model.node(node);
    const m = this.model.rotationIn(node, n.face);
    return colors.map((c, i) => {
      const v = mat3Vec(m, SUN_FACES[SHAPES[n.shape].faces[i]].n);
      if (c === n.face) return v[1] > 0.9999;
      const slot = this.model.geometry.slotOf(n.face, c);
      return slot >= 0 && dot(v, slotNormal(slot)) > 0.9999;
    });
  }

  /** Stickers that are not where their colour belongs. */
  wrongStickers(): number {
    let n = 0;
    for (let id = 0; id < this.at.length; id++) for (const ok of this.stickersRight(id)) if (!ok) n++;
    return n;
  }

  isSolved(): boolean {
    return this.wrongStickers() === 0;
  }

  /** Is every edge and corner in a place such a piece has on the solved puzzle (nothing juts out)? */
  inShape(): boolean {
    return this.model.pieces.every((p, id) => {
      const kind = shapeKind(p.shape);
      return (kind !== 'edge' && kind !== 'corner') || this.model.solvedColors(this.at[id]) !== null;
    });
  }
}
