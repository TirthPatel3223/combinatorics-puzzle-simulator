import { OrientationTable } from '../curvy/orient';
import { type Plane, signedDistance } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import type { Vec3 } from '../puzzle/vec';
import { CUBE_PLANES, type CubeFace, EDGES, EDGE_HANDLE, type EdgeName, FACE_NORMAL, capSide, cutPlane, faceOf } from './geometry';

/**
 * The 98 visible pieces (8 corners, 12 edges, 6 centres, 24 inner and 48 chiral triangles) plus the
 * 24 hidden triangles of the shell underneath: the DeCETH is built around a half-size Helicopter
 * Cube, whose face triangles can jam a jumbled puzzle although you never see them.
 */
export type PieceKind = 'corner' | 'edge' | 'centre' | 'inner' | 'chiral' | 'hidden';

export interface Sticker {
  /** Cube face the sticker is on when solved; also its colour. */
  readonly face: CubeFace;
  /** Polygon on the cube surface (home position), counter-clockwise seen from outside. */
  readonly polygon: readonly Vec3[];
}

export interface DecethPiece {
  readonly id: number;
  readonly kind: PieceKind;
  /** Home cell, cube faces and cuts included. */
  readonly poly: ConvexPolyhedron;
  readonly stickers: readonly Sticker[];
  /** Edges whose cap contains the piece when solved. */
  readonly caps: readonly EdgeName[];
  /** Directions of the cuts that bound the piece (home position), used to find jumble stops. */
  readonly cutNormals: readonly Vec3[];
}

export interface DecethModel {
  readonly pieces: readonly DecethPiece[];
  /** Interned orientations shared by every state of this model. */
  readonly table: OrientationTable;
}

interface Cell {
  readonly planes: Plane[];
  readonly poly: ConvexPolyhedron;
  readonly caps: EdgeName[];
}

const MIN_VOLUME = 1e-7;

/** Split the cube by the 12 cuts, one after the other, keeping every part with volume. */
export function cutCells(): Cell[] {
  let cells: Cell[] = [{ planes: [...CUBE_PLANES], poly: polyhedronFromPlanes(CUBE_PLANES)!, caps: [] }];
  for (const e of EDGES) {
    const next: Cell[] = [];
    for (const cell of cells) {
      const cut = cutPlane(e);
      const d = cell.poly.vertices.map((v) => signedDistance(cut, v));
      const beyond = Math.max(...d) > 1e-9;
      if (!beyond) next.push(cell);
      else if (Math.min(...d) > -1e-9) next.push({ ...cell, caps: [...cell.caps, e] });
      else {
        for (const [side, inCap] of [[cut, false], [capSide(e), true]] as const) {
          const planes = [...cell.planes, side];
          const poly = polyhedronFromPlanes(planes, MIN_VOLUME);
          if (poly) next.push({ planes, poly, caps: inCap ? [...cell.caps, e] : cell.caps });
        }
      }
    }
    cells = next;
  }
  return cells;
}

const cubeFace = (p: Plane): CubeFace | null => (Math.abs(p.d - 1) < 1e-9 ? faceOf(p.n) : null);

function kindOf(stickers: number, caps: number): PieceKind | null {
  if (stickers === 3) return 'corner';
  if (stickers === 2) return 'edge';
  if (stickers === 1) return caps === 5 ? 'inner' : 'chiral';
  // No sticker: only the face triangles of the inner Helicopter Cube (in two caps) are real pieces.
  return caps === 2 ? 'hidden' : null;
}

let cached: DecethModel | null = null;

export function buildModel(): DecethModel {
  if (cached) return cached;
  const pieces: DecethPiece[] = [];
  for (const cell of cutCells()) {
    const stickers: Sticker[] = [];
    const cutNormals: Vec3[] = [];
    for (const f of cell.poly.faces) {
      const face = cubeFace(f.plane);
      if (face) stickers.push({ face, polygon: f.verts.map((i) => cell.poly.vertices[i]) });
      else cutNormals.push(f.plane.n);
    }
    // A centre is the only one-sticker piece with a four-sided sticker.
    const kind =
      stickers.length === 1 && stickers[0].polygon.length === 4 ? 'centre' : kindOf(stickers.length, cell.caps.length);
    if (!kind) continue;
    pieces.push({ id: pieces.length, kind, poly: cell.poly, stickers, caps: cell.caps, cutNormals });
  }
  cached = { pieces, table: new OrientationTable() };
  return cached;
}

export { EDGE_HANDLE, FACE_NORMAL };
