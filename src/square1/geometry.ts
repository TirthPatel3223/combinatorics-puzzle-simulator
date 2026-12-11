/**
 * The shapes of the 18 pieces and where a position puts them.
 *
 * Looking down on the cube (right is +x, back is -z), angles go counter-clockwise from the right. Piece
 * boundaries lie at 15° either side of each face's middle, which makes a corner 60° and an edge 30°.
 * The slice runs along the 75°/255° boundary: from front-left to back-right.
 */

import { type FaceId, cubeFaceOf } from '../puzzle/pieces';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Mat3, type Vec3, IDENTITY3, axisAngleMat3, mat3Mul } from '../puzzle/vec';
import { MIDDLE_HALF } from './config';
import { type Layer, PIECES, type Square1State, TOP } from './state';

const DEG = Math.PI / 180;

/** The slice's normal, pointing into the half that flips. A slash is a half turn about it. */
export const SLICE_AXIS: Vec3 = [Math.cos(15 * DEG), 0, Math.sin(15 * DEG)];

/** Piece numbers of the two halves of the middle layer, after the 16 of the state. */
export const MIDDLE_LEFT = 16;
export const MIDDLE_RIGHT = 17;
export const PIECE_COUNT = 18;

export interface Sticker {
  readonly face: FaceId;
  /** Counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Cell {
  readonly id: number;
  readonly name: string;
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
}

const side = (normal: Vec3, d: number): Plane => halfSpace(normal, d);

const WALLS: readonly Plane[] = [
  side([1, 0, 0], 1),
  side([-1, 0, 0], 1),
  side([0, 0, 1], 1),
  side([0, 0, -1], 1),
];

/** The horizontal direction at `a` degrees on the top view, as a model vector. */
const heading = (a: number): Vec3 => [Math.cos(a * DEG), 0, -Math.sin(a * DEG)];

/** The prism between two rays from the vertical axis, `from` to `to` counter-clockwise. */
function sector(from: number, to: number, low: number, high: number): Plane[] {
  return [...WALLS, side([0, 1, 0], high), side([0, -1, 0], -low), side(heading(from - 90), 0), side(heading(to + 90), 0)];
}

/** The angles a piece covers in the solved puzzle. */
export function homeSector(id: number): { from: number; to: number } {
  const p = PIECES[id];
  const width = p.corner ? 60 : 30;
  if (p.layer === TOP) {
    const to = 75 - 30 * p.slot;
    return { from: to - width, to };
  }
  const from = -105 + 30 * p.slot;
  return { from, to: from + width };
}

function cell(id: number, name: string, planes: readonly Plane[]): Cell {
  const poly = polyhedronFromPlanes(planes, 1e-12);
  if (!poly) throw new Error(`Empty piece ${name}`);
  const stickers: Sticker[] = [];
  for (const f of poly.faces) {
    const face = cubeFaceOf(f.plane);
    if (face) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
  }
  return { id, name, poly, stickers };
}

function middle(id: number, name: string, outward: number): Cell {
  const n: Vec3 = [outward * SLICE_AXIS[0], 0, outward * SLICE_AXIS[2]];
  return cell(id, name, [...WALLS, side([0, 1, 0], MIDDLE_HALF), side([0, -1, 0], MIDDLE_HALF), side(n, 0)]);
}

export const CELLS: readonly Cell[] = [
  ...PIECES.map((p, id) => {
    const { from, to } = homeSector(id);
    const [low, high] = p.layer === TOP ? [MIDDLE_HALF, 1] : [-1, -MIDDLE_HALF];
    return cell(id, p.name, sector(from, to, low, high));
  }),
  middle(MIDDLE_LEFT, 'middle-left', 1),
  middle(MIDDLE_RIGHT, 'middle-right', -1),
];

const turnY = (degrees: number): Mat3 => axisAngleMat3([0, 1, 0], degrees * DEG);
export const SLASH_MATRIX: Mat3 = axisAngleMat3(SLICE_AXIS, Math.PI);
/** Degrees about +y that one 30° step of a layer makes: clockwise seen from that layer's face. */
export const STEP_ANGLE: Readonly<Record<Layer, number>> = { 0: -30, 1: 30 };

/** The rigid motion that takes a piece from its home to where the position has it. */
export function pieceMatrix(state: Square1State, id: number): Mat3 {
  if (id === MIDDLE_LEFT) return IDENTITY3;
  if (id === MIDDLE_RIGHT) return state.flipped ? SLASH_MATRIX : IDENTITY3;
  const p = PIECES[id];
  const at = state.where(id);
  // A piece in the other layer has been flipped over once (an odd number of times), slot for slot,
  // and then carried round that layer.
  const about = turnY(STEP_ANGLE[at.layer] * (at.slot - p.slot));
  return at.layer === p.layer ? about : mat3Mul(about, SLASH_MATRIX);
}
