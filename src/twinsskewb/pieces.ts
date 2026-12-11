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
  xAxis,
} from './geometry';

/**
 * The 152 pieces: 8 corners; on each face-corner slot an outer petal, an inner petal (the two
 * halves of a Curvy Copter Plus petal, split by a skewb cut) and a small triangle; on each edge
 * two tips (2 stickers) and four "twin" half pieces (1 sticker, in two mirror shapes).
 */
export type PieceKind = 'corner' | 'outer' | 'inner' | 'triangle' | 'tip' | 'twinR' | 'twinL';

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

export interface TwinsPiece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly shape: number;
  /** Cube rotation taking the shape's standard position to this piece's home. */
  readonly home: Mat3;
  readonly stickers: readonly Sticker[];
}

export interface TwinsModel {
  readonly shapes: readonly Shape[];
  readonly pieces: readonly TwinsPiece[];
  /** Interned orientations shared by every state of this model. */
  readonly table: OrientationTable;
}

const cap = (e: EdgeName, inside: boolean): Bound => ({ n: AXIS[e], c: CAP, side: inside ? 1 : -1 });
const half = (x: number, y: number, z: number): Bound => ({ n: normalize([x, y, z]), c: 0, side: 1 });

const X_F_UFR = xAxis(FACE_NORMAL.F, [1, 1, 1]);

function shapeDefs(): Array<{ kind: PieceKind; bounds: Bound[]; stickerFaces: CubeFace[] }> {
  // The face-corner slot on F next to the UFR corner: inside the two F edge cuts, outside UR's.
  const slot = [cap('UF', true), cap('FR', true), cap('UR', false)];
  const xOut: Bound = { n: X_F_UFR, c: CAP, side: -1 };
  const xIn: Bound = { n: X_F_UFR, c: CAP, side: 1 };
  // The UF edge group: inside its own cut, outside its four neighbours'.
  const lens = [cap('UF', true), cap('UR', false), cap('UL', false), cap('FR', false), cap('FL', false)];
  return [
    { kind: 'corner', bounds: [cap('UF', true), cap('UR', true), cap('FR', true)], stickerFaces: ['U', 'F', 'R'] },
    { kind: 'outer', bounds: [...slot, xOut, half(1, 1, -1)], stickerFaces: ['F'] },
    { kind: 'inner', bounds: [...slot, xOut, half(-1, -1, 1)], stickerFaces: ['F'] },
    { kind: 'triangle', bounds: [...slot, xIn], stickerFaces: ['F'] },
    // The two skewb cuts through the edge midpoint separate the tips (x > |y - z|) ...
    { kind: 'tip', bounds: [...lens, half(1, -1, 1), half(1, 1, -1)], stickerFaces: ['U', 'F'] },
    // ... from the F-face middle part (z - y > |x|), which the Twins cut x = 0 halves.
    { kind: 'twinR', bounds: [...lens, half(-1, -1, 1), half(1, 0, 0)], stickerFaces: ['F'] },
    { kind: 'twinL', bounds: [...lens, half(1, -1, 1), half(-1, 0, 0)], stickerFaces: ['F'] },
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

let cached: TwinsModel | null = null;

export function buildModel(): TwinsModel {
  if (cached) return cached;
  const shapes: Shape[] = shapeDefs().map((d) => {
    const region = buildRegion(d.bounds);
    const hull = [
      ...region.vertices,
      ...region.arcs.flatMap((a) => Array.from({ length: 12 }, (_, i) => pointOnArc(a, (i + 0.5) / 12))),
    ].map(toCube);
    return { kind: d.kind, region, stickerFaces: d.stickerFaces, hull };
  });
  const pieces: TwinsPiece[] = [];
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
export function slotName(model: TwinsModel, id: number): string {
  const p = model.pieces[id];
  const faces = p.stickers.map((s) => s.color).join('');
  return p.kind === 'corner' || p.kind === 'tip' ? (turnOf(faces) ?? faces) : faces;
}
