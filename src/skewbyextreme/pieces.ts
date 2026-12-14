import { OrientationTable } from '../curvy/orient';
import { generateGroup } from '../puzzle/group';
import { type Mat3, type Vec3, mat3Vec, normalize } from '../puzzle/vec';
import {
  AXIS,
  type Bound,
  CAP,
  type CubeFace,
  type EdgeName,
  FACE_NORMAL,
  type Region,
  buildRegion,
  faceOf,
  pointOnArc,
  turnOf,
} from './geometry';

/**
 * The 134 pieces (Skewby Copter Extreme): 8 corners (3 stickers); 6 centre squares; per face-corner
 * slot one small triangle and one lens (1 sticker each); per edge two tips (2 stickers) and four
 * "twin" half pieces (1 sticker, in two mirror shapes). 29 stickers per face. The cell list was
 * derived and checked against the cuts by tools/skewby-extreme/orbits.py.
 */
export type PieceKind = 'corner' | 'centre' | 'triangle' | 'lens' | 'tip' | 'twinR' | 'twinL';

export interface Shape {
  readonly kind: PieceKind;
  /** The shape in its standard position (next to the UF edge, or at the UFR corner). */
  readonly region: Region;
  readonly stickerFaces: readonly CubeFace[];
  /** Points on the outline, radially on the cube surface, for outline checks. */
  readonly hull: readonly Vec3[];
}

export interface Sticker {
  readonly face: CubeFace;
  /** Colour = the cube face it sits on when solved. */
  readonly color: CubeFace;
}

export interface ExtremePiece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly shape: number;
  /** Cube rotation taking the shape's standard position to this piece's home. */
  readonly home: Mat3;
  readonly stickers: readonly Sticker[];
}

export interface ExtremeModel {
  readonly shapes: readonly Shape[];
  readonly pieces: readonly ExtremePiece[];
  /** Interned orientations shared by every state of this model. */
  readonly table: OrientationTable;
}

const cap = (e: EdgeName, inside: boolean): Bound => ({ n: AXIS[e], c: CAP, side: inside ? 1 : -1 });
const half = (x: number, y: number, z: number): Bound => ({ n: normalize([x, y, z]), c: 0, side: 1 });

/** The bound that keeps the centre square apart from far-away cells: inside a 32° cone about a face. */
const FACE_HELPER_C = 0.85;
const face = (f: CubeFace): Bound => ({ n: FACE_NORMAL[f], c: FACE_HELPER_C, side: 1 });

function shapeDefs(): Array<{ kind: PieceKind; bounds: Bound[]; stickerFaces: CubeFace[] }> {
  // The UF edge group: inside its own cut, outside its four neighbours'.
  const lensOf = (e: EdgeName, others: EdgeName[]) => [cap(e, true), ...others.map((o) => cap(o, false))];
  const uf = lensOf('UF', ['UR', 'UL', 'FR', 'FL']);
  const fr = lensOf('FR', ['UF', 'DF', 'UR', 'DR']);
  return [
    { kind: 'corner', bounds: [cap('UF', true), cap('UR', true), cap('FR', true)], stickerFaces: ['U', 'F', 'R'] },
    // The small square at the centre of the F face: outside the four cones around the face.
    { kind: 'centre', bounds: [cap('UF', false), cap('FR', false), cap('FL', false), cap('DF', false), face('F')], stickerFaces: ['F'] },
    // The face-corner slot on F next to the UFR corner: inside the two cuts UF and FR ...
    { kind: 'triangle', bounds: [cap('UF', true), cap('FR', true), half(-1, -1, 1)], stickerFaces: ['F'] },
    // ... and the lens beyond the skewb cut, outside the UR cone.
    { kind: 'lens', bounds: [cap('UF', true), cap('UR', false), cap('FR', true), half(1, 1, -1)], stickerFaces: ['F'] },
    // The two skewb cuts through the edge midpoint separate the tips (x > |y - z|) ...
    { kind: 'tip', bounds: [...uf, half(1, -1, 1), half(1, 1, -1)], stickerFaces: ['U', 'F'] },
    // ... from the F-face middle part (z - y > |x|), which the twin cut x = 0 halves (UF edge), and
    // the same for the FR edge with the cut y = 0 (the mirror shape).
    { kind: 'twinR', bounds: [...uf, half(-1, -1, 1), half(1, 0, 0)], stickerFaces: ['F'] },
    { kind: 'twinL', bounds: [...fr, half(-1, -1, 1), half(0, 1, 0)], stickerFaces: ['F'] },
  ];
}

/** A point radially projected onto the cube surface. */
const toCube = (p: Vec3): Vec3 => {
  const m = Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  return [p[0] / m, p[1] / m, p[2] / m];
};

const R90X: Mat3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const R90Y: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
/** The 24 rotations of the cube. */
export const CUBE_ROTATIONS: readonly Mat3[] = generateGroup([R90X, R90Y]).elements;

/** Identifies the place a region occupies: its rotated bounds. */
function placeKey(bounds: readonly Bound[], g: Mat3): string {
  return bounds
    .map((b) => {
      const n = mat3Vec(g, b.n);
      return `${n.map((x) => Math.round(x * 1e4) + 0).join(',')},${Math.round(b.c * 100)},${b.side}`;
    })
    .sort()
    .join(';');
}

let cached: ExtremeModel | null = null;

export function buildModel(): ExtremeModel {
  if (cached) return cached;
  const shapes: Shape[] = shapeDefs().map((d) => {
    const region = buildRegion(d.bounds);
    const hull = [
      ...region.vertices,
      ...region.arcs.flatMap((a) => Array.from({ length: 12 }, (_, i) => pointOnArc(a, (i + 0.5) / 12))),
    ].map(toCube);
    return { kind: d.kind, region, stickerFaces: d.stickerFaces, hull };
  });
  const pieces: ExtremePiece[] = [];
  shapes.forEach((shape, si) => {
    const seen = new Set<string>();
    for (const g of CUBE_ROTATIONS) {
      const key = placeKey(shape.region.bounds, g);
      if (seen.has(key)) continue;
      seen.add(key);
      pieces.push({
        id: pieces.length,
        kind: shape.kind,
        shape: si,
        home: g,
        stickers: shape.stickerFaces.map((f) => ({ face: f, color: faceOf(mat3Vec(g, FACE_NORMAL[f]))! })),
      });
    }
  });
  cached = { shapes, pieces, table: new OrientationTable() };
  return cached;
}

/** Name of the edge or corner a home direction points at (used to describe pieces). */
export function slotName(model: ExtremeModel, id: number): string {
  const p = model.pieces[id];
  const faces = p.stickers.map((s) => s.color).join('');
  return p.kind === 'corner' || p.kind === 'tip' ? (turnOf(faces) ?? faces) : faces;
}
