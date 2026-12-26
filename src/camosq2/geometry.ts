/**
 * The shapes of the 72 pieces in the solved puzzle: eight bricks and two rings of sixteen wedges at either end. Every one is a
 * convex prism. Numbers 0–7 are the bricks (one to a corner), then come the 32 outer wedges and the 32 inner ones, in the order of
 * the state's slots.
 */

import { type FaceId, FACE_IDS, FACE_NORMALS } from '../puzzle/pieces';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Mat3, type Vec3, dot, mat3Vec } from '../puzzle/vec';
import { HEIGHTS, HOLE_RADIUS } from './config';
import { CORNERS, type CamoState, RINGS, type Ring, SLOTS, STEP_DEGREES, WEDGES, homeFrame, homeOf } from './state';

export interface Sticker {
  readonly face: FaceId;
  /** Counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface Cell {
  readonly id: number;
  readonly name: string;
  /** 'b' for a brick. */
  readonly part: Ring | 'b';
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
}

export const PIECE_COUNT = CORNERS + 2 * WEDGES;
export const wedgePiece = (ring: Ring, wedge: number): number => CORNERS + (ring === 'o' ? 0 : WEDGES) + wedge;

const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]];

function cell(id: number, name: string, part: Ring | 'b', planes: readonly Plane[]): Cell {
  const poly = polyhedronFromPlanes(planes, 1e-12);
  if (!poly) throw new Error(`Empty piece ${name}`);
  const stickers: Sticker[] = [];
  for (const f of poly.faces) {
    const face = FACE_IDS.find((id) => dot(FACE_NORMALS[id], f.plane.n) > 1 - 1e-9);
    const far = face?.endsWith('y') ? HEIGHTS.end : 1;
    if (face && Math.abs(f.plane.d - far) < 1e-9) stickers.push({ face, polygon: f.verts.map((i) => poly.vertices[i]) });
  }
  return { id, name, part, poly, stickers };
}

/** A direction at `degrees` counter-clockwise from the corner's first wall, seen from the end it points at. */
function heading(frame: Mat3, degrees: number): Vec3 {
  const a = (degrees * Math.PI) / 180;
  return mat3Vec(frame, [Math.cos(a), Math.sin(a), 0]);
}

function buildCells(): Cell[] {
  const cells: Cell[] = [];
  const walls = (c: number): Plane[] => {
    const [x, , z] = homeOf(c);
    return [halfSpace([x, 0, 0], 1), halfSpace([0, 0, z], 1)];
  };
  const between = (c: number, low: number, high: number): Plane[] => {
    const up: Vec3 = [0, homeOf(c)[1], 0];
    return [halfSpace(up, high), halfSpace(neg(up), -low)];
  };
  const name = (c: number) => {
    const [x, y, z] = homeOf(c);
    return `${y > 0 ? 'U' : 'D'}${z > 0 ? 'F' : 'B'}${x > 0 ? 'R' : 'L'}`;
  };
  for (let c = 0; c < CORNERS; c++) {
    const [x, , z] = homeOf(c);
    cells.push(cell(c, `brick-${name(c)}`, 'b', [...walls(c), ...between(c, HEIGHTS.inner, HEIGHTS.outer), halfSpace([-x, 0, 0], 0), halfSpace([0, 0, -z], 0)]));
  }
  for (const r of RINGS) {
    for (let w = 0; w < WEDGES; w++) {
      const c = w >> 2;
      const frame = homeFrame(c);
      const from = (w % SLOTS) * STEP_DEGREES;
      const to = from + STEP_DEGREES;
      const [low, high] = r === 'o' ? [HEIGHTS.outer, HEIGHTS.end] : [0, HEIGHTS.inner];
      cells.push(
        cell(wedgePiece(r, w), `${r === 'o' ? 'outer' : 'inner'}-${name(c)}-${w % SLOTS}`, r, [
          ...walls(c),
          ...between(c, low, high),
          halfSpace(heading(frame, from - 90), 0),
          halfSpace(heading(frame, to + 90), 0),
          halfSpace(neg(heading(frame, (from + to) / 2)), -HOLE_RADIUS),
        ]),
      );
    }
  }
  return cells;
}

export const CELLS: readonly Cell[] = buildCells();

/** The turn from home to where the position has it, for every piece. All of them turn about the puzzle's middle. */
export function pieceMatrices(state: CamoState): Mat3[] {
  const out = new Array<Mat3>(PIECE_COUNT);
  for (let c = 0; c < CORNERS; c++) out[c] = state.turned[c];
  for (const r of RINGS) state.wedges[r].forEach((w, s) => (out[wedgePiece(r, w)] = state.wedgeMatrix(r, s)));
  return out;
}
