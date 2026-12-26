import type { Vec3 } from '../puzzle/vec';

/**
 * What a flat-cut octahedron is made of. The octahedron is |x| + |y| + |z| <= 1 with x = R, y = U, z = F, so
 * its corners are U D F B R L and its faces UFR, UFL ... One file per puzzle under `puzzles/`.
 */
export const OCTA_IDS = ['diansheng-dual-octahedron', 'lanlan-4x4-octahedron', 'limcube-hexagram-octahedron'] as const;
export type OctaId = (typeof OCTA_IDS)[number];

/** A plane `n . x = d` with an un-normalised normal, in the units of config.ts. */
export interface RawPlane {
  readonly n: Vec3;
  readonly d: number;
}

export interface SolidFace extends RawPlane {
  /** UFR, UFL ... by the direction the face points in. */
  readonly key: string;
  readonly color: number;
}

/** A cut that only exists inside other half-spaces `n . x > d`. */
export interface LocalCut extends RawPlane {
  readonly within: readonly RawPlane[];
}

/** One part that turns: the slab `lo < n . x < hi` (`hi` null = everything beyond `lo`). */
export interface GripSpec {
  readonly id: string;
  readonly n: Vec3;
  readonly lo: number;
  readonly hi: number | null;
  /** Steps in a full turn: 4 = 90 degrees each. */
  readonly order: number;
  /** Also stops where its cuts line up with other cuts part way (jumbling). */
  readonly jumbles: boolean;
}

export interface GripRow {
  readonly label: string;
  readonly what: string;
  readonly grips: readonly GripSpec[];
}

/** What a click on the puzzle turns. */
export interface ClickMode {
  readonly id: 'outer' | 'inner' | 'half' | 'stop';
  readonly label: string;
  readonly title: string;
  /** The grips a click may turn in this mode, where the usual choice by `id` will not do. */
  readonly offers?: readonly string[];
}

export interface OctaSpec {
  readonly id: OctaId;
  readonly name: string;
  readonly maker: string;
  readonly year: number | string;
  readonly shape: string;
  /** Real size for the header, and millimetres per unit of the planes below. */
  readonly size: string;
  readonly unitMm: number;
  /** Width of the black border around every sticker, measured on the plastic's face; from the photo fit. */
  readonly borderMm: number;
  /** Radius of the stickers' corners, from the same fit. */
  readonly cornerMm: number;
  /** Stickers on plastic smaller than `below` (square mm) are cut with a narrower border. */
  readonly small?: { readonly below: number; readonly borderMm: number; readonly cornerMm: number };
  /**
   * No stickers: plastic in the colours of the outside all the way through, a cap on every outer face and no border (render/stickerless.ts).
   * `cornerMm` rounds the caps' corners, `borderMm` is not used.
   */
  readonly stickerless?: { readonly depthMm: number; readonly bevelMm: number };
  /**
   * A dark ball at the middle, as a share of the distance to a face: a cut through the centre is otherwise
   * seen right through when looked at edge-on. A ball never comes through a turning part.
   */
  readonly coreBall?: number;
  /** Radius of the round on the solid's outer edges and points (render/rounding.ts). None: they stay sharp. */
  readonly roundMm?: number;
  readonly faces: readonly SolidFace[];
  readonly cuts: readonly RawPlane[];
  readonly localCuts: readonly LocalCut[];
  readonly rows: readonly GripRow[];
  readonly modes: readonly ClickMode[];
  /** The panel's line on notation, as HTML. */
  readonly notation: string;
  /** What a scramble is made of, for its card. */
  readonly scrambleNote: string;
  /** Random turns in a scramble, from the mixing measurements. */
  readonly turns: number;
  readonly about: string;
  readonly example: string;
}

// ---------------------------------------------------------------- directions and names

const LETTERS: ReadonlyArray<readonly [string, string, 0 | 1 | 2]> = [['U', 'D', 1], ['F', 'B', 2], ['R', 'L', 0]];

/** Name of a direction: x is R, y is U, z is F. A component below 0.7 is written small (pentagons of Gem VI). */
export function directionName(n: Vec3): string {
  let s = '';
  for (const [plus, minus, axis] of LETTERS) {
    const v = n[axis];
    if (Math.abs(v) < 1e-9) continue;
    const c = v > 0 ? plus : minus;
    s += Math.abs(v) < 0.7 ? c.toLowerCase() : c;
  }
  return s;
}

const VECTOR: Record<string, Vec3> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
export function directionOf(name: string): Vec3 {
  let v: Vec3 = [0, 0, 0];
  for (const c of name) v = [v[0] + VECTOR[c][0], v[1] + VECTOR[c][1], v[2] + VECTOR[c][2]];
  return v;
}

export const FACES = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
export const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;
export const CORNERS = ['UFR', 'UBR', 'UBL', 'UFL', 'DFR', 'DBR', 'DBL', 'DFL'] as const;
/** The four corners of one tetrahedron, and those of the other: `ANTI[i]` is opposite `TETRA[i]`. */
export const TETRA = ['UFR', 'UBL', 'DBR', 'DFL'] as const;
export const ANTI = ['DBL', 'DFR', 'UFL', 'UBR'] as const;

// ---------------------------------------------------------------- building blocks

/** Colours of the eight faces. */
export type Colours = Readonly<Record<(typeof CORNERS)[number], number>>;
/** The octahedron itself, |x| + |y| + |z| <= 1. */
export const octahedron = (colours: Colours): SolidFace[] => CORNERS.map((k) => ({ key: k, n: directionOf(k), d: 1, color: colours[k] }));
export const planes = (names: readonly string[], d: number): RawPlane[] => names.map((k) => ({ n: directionOf(k), d }));

export const caps = (names: readonly string[], lo: number, order: number, jumbles = false): GripSpec[] =>
  names.map((id) => ({ id, n: directionOf(id), lo, hi: null, order, jumbles }));
/** The next layer in behind each cap, named with a 2 in front as on big cubes. */
export const inner = (names: readonly string[], lo: number, hi: number, order: number): GripSpec[] =>
  names.map((k) => ({ id: `2${k}`, n: directionOf(k), lo, hi, order, jumbles: false }));
