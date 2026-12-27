import { type Vec3, normalize } from '../../puzzle/vec';
import type { Gear3ShapeId } from '../catalog';
import type { ShellFace } from './shellSolid';

/**
 * The seven LanLan gear shapes: the same Gear Cube mechanism in seven shells. All numbers were fitted to 25 shop
 * photographs (`tools/gear-lanlan/`, see docs/lanlan-gear-shapes.md); the unit is the distance from the centre to the
 * main faces. One set of outlines serves all seven, as on the real puzzles.
 */
export const LANLAN = {
  /** Model units per unit of the fit: 1.1 = 33 mm at 30 mm per model unit (the seven measure 32 to 34 mm). */
  scale: 1.1,
  /** Sharpness of the plastic creases. */
  sharp: 70,
  /** Radii of the matte core, the edge base's dish and the floor of the bodies, as shares of the smallest shell radius. */
  core: 0.74,
  dish: { r0: 0.75, r1: 0.79, reach: 0.404 },
  floor: 0.81,
  /** The black bodies are the outlines moved inwards by this angle, so that the gear train turns freely. */
  trim: 0.018,
  bodyRound: 0.013,
  sticker: { lift: 0.007, round: 0.006 },
  /** Gear, in polar form about its hub: tooth tip and root (radius, half-angle, rounding), bulge of the tip. */
  gear: { tipR: 0.3267, tipA: 0.2192, tr: 0.038, rootR: 0.2219, rootA: 0.3026, rr: 0.0042, tb: 0.0365 },
  /** Corner plate: middle tooth (t, b), valley c, horn (d, e), notch between two horns (v), bulge of the valley. */
  corner: {
    tx: 0.0557, ty: 0.3972, tr: 0.028, bx: 0.086, by: 0.2855, br: 0.0069, cx: 0.2436, cy: 0.2837, cr: 0.0175,
    dx: 0.2026, dy: 0.3775, dr: 0.0238, ex: 0.3952, ey: 0.3801, er: 0.0199, v: 0.4497, vr: 0.0116, sb: 0.0155,
  },
  /** Centre block: half-size, corner radius, bow of the sides. */
  block: { h: 0.2375, r: 0.0327, b: -0.0071 },
  /** C-shaped bracket of an edge base: long side (a) hollowed round the gear, legs (b, c), slot (d). */
  base: {
    ax: 0.2555, ay: 0.2438, ar: 0.0271, bx: 0.6003, by: 0.2674, br: 0.0358, cx: 0.605, cy: 0.0733, cr: 0.0788,
    dx: 0.4319, dy: 0.0485, dr: 0.004, ab: 0.2536,
  },
};

export interface LanlanFace extends ShellFace {
  readonly color: string;
}

export interface LanlanShape {
  readonly faces: readonly LanlanFace[];
  /** Black border of a sticker along the cuts and along the creases of the shell, and the rounding of its corners. */
  readonly rim: number;
  readonly crease: number;
  readonly round: number;
  /** Corner plates carry no sticker where they lie on faces with an axis-aligned normal. */
  readonly bareHorns?: true;
}

const C = {
  white: '#f3f4f5', yellow: '#f3dc14', grey: '#a6abb1', blue: '#1b63d6', sky: '#2f9ae6', deep: '#1b45c4', green: '#1c9b4b',
  lime: '#98d455', red: '#d21f30', orange: '#f1702a', purple: '#66359c', lavender: '#a488cb', pink: '#f0559f', tan: '#b3905f', gold: '#b49a50',
};

const face = (n: Vec3, d: number, color: string): LanlanFace => ({ n: normalize(n), d, color });
const sq = (c: number, u: string, dn: string, f: string, b: string, r: string, l: string): LanlanFace[] => [
  face([0, 1, 0], c, u), face([0, -1, 0], c, dn), face([0, 0, 1], c, f), face([0, 0, -1], c, b), face([1, 0, 0], c, r), face([-1, 0, 0], c, l),
];
/** The eight faces across the cube corners: UFR, UBL, DFL, DBR, then UFL, UBR, DFR, DBL. */
const oct = (c: readonly string[]): LanlanFace[] =>
  ([[1, 1, 1], [-1, 1, -1], [-1, -1, 1], [1, -1, -1], [-1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, -1, -1]] as Vec3[]).map((n, i) => face(n, 1, c[i]));

/** Colours are listed as seen on the photos; opposite faces of the octahedra: white-yellow, blue-red, green-orange, grey-purple. */
const octahedron: LanlanShape = {
  faces: oct([C.white, C.red, C.grey, C.orange, C.green, C.purple, C.blue, C.yellow]),
  rim: 0.0397,
  crease: 0.0407,
  round: 0.012,
};

const rhombic: LanlanShape = {
  faces: [
    face([0, 1, 1], 1, C.sky), face([1, 0, 1], 1, C.grey), face([0, -1, 1], 1, C.lime), face([-1, 0, 1], 1, C.yellow),
    face([-1, 1, 0], 1, C.pink), face([1, 1, 0], 1, C.purple), face([1, -1, 0], 1, C.red), face([-1, -1, 0], 1, C.lavender),
    face([0, 1, -1], 1, C.green), face([1, 0, -1], 1, C.orange), face([0, -1, -1], 1, C.deep), face([-1, 0, -1], 1, C.white),
  ],
  rim: 0.0361,
  crease: 0.0355,
  round: 0.0126,
};

/** Sold as "hexadecahedron"; it is a truncated octahedron with 8 coloured hexagons and 6 tan squares. */
const hexadecahedron: LanlanShape = {
  faces: [...oct([C.grey, C.red, C.orange, C.white, C.yellow, C.green, C.blue, C.purple]), ...sq(1.0299, C.tan, C.tan, C.tan, C.tan, C.tan, C.tan)],
  rim: 0.0455,
  crease: 0.0473,
  round: 0.012,
};

/** Sold as "tetrakaidecahedron"; it is a cuboctahedron with 8 golden triangles and 6 coloured squares. */
const cuboctahedron: LanlanShape = {
  faces: [...oct(new Array<string>(8).fill(C.gold)), ...sq(0.8581, C.white, C.yellow, C.orange, C.red, C.green, C.blue)],
  rim: 0.036,
  crease: 0.0276,
  round: 0.012,
  bareHorns: true,
};

/** The axis of the prism and of the dipyramid runs through the corners UFR and DBL. */
const prism: LanlanShape = {
  faces: [
    face([-1, 0, 1], 1, C.green), face([0, -1, 1], 1, C.purple), face([1, -1, 0], 1, C.orange),
    face([1, 0, -1], 1, C.blue), face([0, 1, -1], 1, C.grey), face([-1, 1, 0], 1, C.red),
    face([1, 1, 1], 1.0365, C.white), face([-1, -1, -1], 1.0365, C.yellow),
  ],
  rim: 0.0373,
  crease: 0.041,
  round: 0.012,
};

/**
 * A face of the dipyramid: leans 54.74° away from the axis, toward the cube direction `v`. The photos give 55.2°; with
 * the exact angle every second face is square to a turning axis, so its centre block looks the same after any turn.
 */
const lean = (v: Vec3, color: string): LanlanFace => {
  const a = 1 / Math.sqrt(3);
  const up = (v[0] + v[1] + v[2]) * a;
  const side = normalize(v.map((x) => x - up * a) as unknown as Vec3);
  const t = Math.acos(a);
  return face(side.map((x) => x * Math.sin(t) + Math.sign(up) * a * Math.cos(t)) as unknown as Vec3, 1, color);
};
const dipyramid: LanlanShape = {
  faces: [
    lean([1, 0, 0], C.purple), lean([-1, 1, 1], C.yellow), lean([0, 0, 1], C.green), lean([1, -1, 1], C.deep), lean([0, 1, 0], C.orange), lean([1, 1, -1], C.red),
    lean([-1, 0, 0], C.lavender), lean([1, -1, -1], C.white), lean([0, 0, -1], C.lime), lean([-1, 1, -1], C.sky), lean([0, -1, 0], C.grey), lean([-1, -1, 1], C.pink),
  ],
  rim: 0.0406,
  crease: 0.0287,
  round: 0.0104,
};

const big = { k: 0.5107, q: 0.0419 };
const strip = (n: Vec3, along: Vec3, color: string): LanlanFace => ({ n, d: 1.0318, color, dome: { k: 0.0696, kw: 0.3585, q: 0.0158, along: normalize(along) } });
/** Four domed faces and six curved strips; the tips sit on UFR, UBL, DFL and DBR. */
const tetraPyramid: LanlanShape = {
  faces: [
    { ...face([-1, 1, 1], 1, C.yellow), dome: big }, { ...face([1, 1, -1], 1, C.blue), dome: big },
    { ...face([1, -1, 1], 1, C.red), dome: big }, { ...face([-1, -1, -1], 1, C.lavender), dome: big },
    strip([1, 0, 0], [0, 1, 1], C.white), strip([-1, 0, 0], [0, 1, -1], C.grey), strip([0, 1, 0], [1, 0, 1], '#5cc67a'),
    strip([0, -1, 0], [-1, 0, 1], C.lime), strip([0, 0, 1], [1, 1, 0], C.orange), strip([0, 0, -1], [-1, 1, 0], '#f79ac6'),
  ],
  rim: 0.0437,
  crease: 0.0345,
  round: 0.008,
};

export const LANLAN_SHAPES: Partial<Record<Gear3ShapeId, LanlanShape>> = {
  octahedron,
  'rhombic-dodecahedron': rhombic,
  hexadecahedron,
  cuboctahedron,
  'hexagonal-prism': prism,
  'hexagonal-dipyramid': dipyramid,
  'tetra-pyramid': tetraPyramid,
};
