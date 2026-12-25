import type { Mat3, Vec3 } from '../puzzle/vec';
import type { Face, Solid } from './cells';
import { FIT } from './config';
import { type Axis, CUBE_EDGES, CUBE_FACES, CUBE_GROUP, DODECA_CORNERS, DODECA_EDGES, DODECA_FACES, DODECA_GROUP, alongEdges, roundFaces } from './frames';
import type { DodecaId } from './ids';
import type { Region } from './region';

export { DODECA_IDS, type DodecaId } from './ids';

/** One axis that turns. */
export interface GripSpec {
  readonly id: string;
  readonly n: Vec3;
  /** Steps in a full turn; 1 = the axis has no turns of its own, it only stops where cuts line up. */
  readonly order: number;
  /** What it takes along, for the puzzle and for the one inside it, by the names of cuts; the cut of its own name if left out. */
  readonly takes?: ReadonlyArray<{ readonly within?: readonly string[]; readonly without?: readonly string[] } | null>;
  /** Free only when the pieces happen to line up. */
  readonly rare?: boolean;
  /** Heading of its buttons in the panel, when there are several kinds. */
  readonly group?: string;
}
export interface CapSpec {
  readonly id: string;
  readonly n: Vec3;
  readonly cut: Region;
  readonly body?: number;
}
export interface Look {
  readonly body: number;
  /** Coloured plastic without stickers. */
  readonly bare?: boolean;
  /** All lengths here are in units of the frame, as the photo fit gives them: black around a sticker along cuts and along the puzzle's edges. */
  readonly border: number;
  readonly rim: number;
  /** Rounding of the sticker's corners. */
  readonly corner: number;
  /** Rounding of the plastic along the cuts and along the puzzle's edges. */
  readonly groove: number;
  readonly edge: number;
}
export interface DodecaSpec {
  readonly id: DodecaId;
  readonly name: string;
  readonly maker: string;
  readonly year: number;
  readonly shape: string;
  readonly size?: string;
  /** `sizeMm` on the real puzzle is `unit` in the frame. */
  readonly sizeMm: number;
  readonly unit: number;
  readonly solid: Solid;
  /** A second puzzle inside a hollow one. */
  readonly inner?: Solid;
  /** All cuts, where there are more kinds than one per axis; those that no turn names only divide pieces. */
  readonly caps?: readonly CapSpec[];
  /** Cuts that leave a cell whole, given the cuts it lies in: what the maker did not divide. */
  readonly ignore?: (inside: ReadonlySet<string>) => (cut: string) => boolean;
  /** Pieces the puzzle does without. */
  readonly omit?: (inside: ReadonlySet<string>, body: number) => boolean;
  /** Lines printed on a sticker, from its middle to these points, for the piece in these cuts. */
  readonly lines?: (inside: ReadonlySet<string>) => readonly Vec3[];
  /** Every face stops this many steps either side of its solved place. */
  readonly limit?: number;
  readonly scramble?: { readonly turns: number; readonly algorithms: number; readonly jumble: number };
  /** Colour areas: the faces, or on a ball the directions they lie round; a colour for each. */
  readonly zones: readonly Face[];
  readonly colours: readonly number[];
  readonly group: readonly Mat3[];
  readonly grips: readonly GripSpec[];
  /** What the first axis cuts off; the others the same round their own. `n` is ignored. */
  readonly cut: Region;
  readonly jumbles: boolean;
  /** Spacing of the points that find the pieces, where 0.03 is too coarse. */
  readonly grid?: number;
  readonly look: Look;
  /** Round black buttons on the axes (Helicopter Ball): radius and how far they stand out. */
  readonly knobs?: { readonly r: number; readonly out: number; readonly count: number };
  readonly axisWord: string;
  readonly turnWord: string;
  readonly about: string;
  readonly example: string;
}

const Z: Vec3 = [0, 0, 1];
const EDGE = 0.89806;
const CORNER = 1.258409;
/** A ball that crosses the axis at height `d`, its middle outside; `bend` = 1 / radius. */
const ball = (d: number, bend: number): Region => ({ type: 'ball', n: Z, c: d + 1 / bend, r: 1 / bend });
const flat = (d: number): Region => ({ type: 'half', n: Z, d });
const cone = (angle: number, t: number): Region => ({ type: 'cone', n: Z, angle, t });

const FACES = DODECA_FACES.map((f) => ({ n: f.n, d: 1 }));
const DODECA = { shape: 'dodecahedron', solid: { faces: FACES } as Solid, zones: FACES, group: DODECA_GROUP, unit: EDGE, sizeMm: 35 } as const;

/** Faces in the order U F R BR BL L D DR DBR B DBL DL. The usual twelve colours of mf8's sticker sets. */
const CLASSIC = [0xf4f4f1, 0x0f9a4a, 0xd01c2c, 0x1a4fc4, 0xffd21f, 0x7436b0, 0x8d9096, 0xf6eaa6, 0xf07cba, 0x86d92f, 0xff7a1a, 0x4db9ee];
/** Colours read off the store's photo of the puzzle, the rest filled up from the usual twelve. */
const ANDROMEDA = [0xf5f5f3, 0x0b3f98, 0xf2bd00, 0x12954a, 0xe9812a, 0xf07a72, 0x8d9096, 0x6a2fa0, 0xef8fc0, 0xb3142a, 0x86d92f, 0x5cc2f0];
const YUXIN = [0xf7f5ef, 0xf2dc00, 0x5a1f86, 0x12a03c, 0xe4202c, 0x0d2f9e, 0x9a9c9e, 0xff7a1a, 0x5cc8f0, 0xf489bd, 0x9be11e, 0xf3e6b0];
const MEILONG = [0x1f9fe0, 0xf6f1e8, 0xf01828, 0xf589b8, 0xff7a1a, 0xffd200, 0x9a9c9e, 0x4fe02a, 0xf0e6a6, 0x1f3fa8, 0x118a3e, 0x55237c];

const BLACK = 0x121214;
const stickered = (border: number, rim: number, more: Partial<Look> = {}): Look => ({ body: BLACK, border, rim, corner: 0.03, groove: 0.022, edge: 0.028, ...more });
const bare = (more: Partial<Look> = {}): Look => ({ body: 0x1a1a1c, bare: true, border: 0, rim: 0, corner: 0, groove: 0.012, edge: 0.02, ...more });
const turning = (axes: readonly Axis[], order: number): GripSpec[] => axes.map((a) => ({ ...a, order }));

const FACE_TURN = { axisWord: 'Faces', turnWord: '72°', example: "F R2 U' DL" };
const CORNER_TURN = { axisWord: 'Corners', turnWord: '120°', example: "UFR UFL' DRDBRB" };
const EDGE_TURN = { axisWord: 'Edges', turnWord: '180° and jumbling stops', example: 'UF UR+ FR- UF' };

const evgeniyLine = (): [number, number][] => {
  const { h, r, q, z } = FIT.evgeniy;
  const from = Math.asin((z - h) / r);
  const n = 40;
  return [[0, h], ...Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = from + ((Math.PI - 2 * from) * i) / n;
    return [q - r * Math.cos(a), z - r * Math.sin(a)];
  }), [2.2, h]];
};

const list: DodecaSpec[] = [
  {
    ...DODECA, ...FACE_TURN, id: 'pyraminx-crystal', name: 'Pyraminx Crystal', maker: 'QJ', year: 2008,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: flat(FIT.crystal), jumbles: false, look: stickered(0.032, 0.05, { corner: 0.045 }),
    about: 'A dodecahedron with twelve turning faces whose cuts run through the middles of the neighbouring faces: 20 corners and 30 edges, and no centres. Aleh Hladzilin, 1987; mass-produced since 2008.',
  },
  {
    ...DODECA, ...CORNER_TURN, id: 'mf8-starminx-1', name: 'Starminx I', maker: 'mf8', year: 2008,
    colours: CLASSIC, grips: turning(DODECA_CORNERS, 3), cut: flat(FIT.star1), jumbles: false, look: stickered(0.044, 0.045, { corner: 0.035 }),
    about: 'The Dino Dodecahedron: the 20 corners turn, each cut runs through the diagonals of three faces. 20 corners and 30 edges move; the twelve pentagons in the middle of the stars never do.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-starminx-2', name: 'Starminx II', maker: 'mf8', year: 2009,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: flat(FIT.star2), jumbles: false, look: stickered(0.037, 0.036, { corner: 0.03 }),
    about: 'The same stars as the Starminx I, but the faces turn, and deep: every cut runs through the diagonals of the five faces around it. 12 centres, 30 edges and 60 points.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-curvy-starminx', name: 'Curvy Starminx', maker: 'mf8', year: 2012,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: ball(FIT.curvyStar.d, FIT.curvyStar.bend), jumbles: false, look: stickered(0.036, 0.034, { corner: 0.03 }),
    about: 'A Starminx II with cuts bent into balls, which sets 20 small corners free: 12 centres, 30 edges, 60 points and 20 corners. The faces turn.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'evgeniy-curvy-megaminx', name: 'Evgeniy Curvy Megaminx', maker: "Calvin's Puzzle", year: 2016,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: { type: 'lathe', n: Z, profile: evgeniyLine() }, jumbles: false, look: stickered(0.03, 0.032, { corner: 0.02 }),
    about: "Evgeniy Grigoriev's round-cornered Megaminx. It turns and solves like a Megaminx, but a ridge along every cut rounds the corners off and hollows out the edges and the centres.",
  },
  {
    ...DODECA, ...CORNER_TURN, id: 'meilong-rediminx', name: 'MeiLong Rediminx', maker: 'MFJS', year: 2019,
    colours: MEILONG, grips: turning(DODECA_CORNERS, 3), cut: ball(FIT.rediminx.d, FIT.rediminx.bend), jumbles: false, look: bare(),
    about: "Justin Costa's mix of a Redi Cube and a Megaminx: the 20 corners turn and carry three edges each. 20 corners and 30 edges; the little stars in the middle of the faces stay put.",
  },
  {
    ...DODECA, ...CORNER_TURN, id: 'mf8-bauhinia-rex-dodecahedron', name: 'Bauhinia Rex Dodecahedron', maker: 'mf8', year: 2011, sizeMm: 44, size: 'edge 44 mm',
    colours: CLASSIC, grips: turning(DODECA_CORNERS, 3), cut: { type: 'ball', n: Z, c: CORNER, r: EDGE }, jumbles: false, look: stickered(0.03, 0.045, { corner: 0.03 }),
    about: 'Every cut is a ball round a corner that runs through the three corners next to it. The 20 corners turn: 30 edges, 60 petals, 60 small triangles and 12 centres.',
  },
  {
    ...CORNER_TURN, id: 'mf8-bauhinia-ball', name: 'Bauhinia Ball', maker: 'mf8', year: 2022, shape: 'ball', size: '75 mm', sizeMm: 75, unit: 2, solid: { faces: [], ball: 1 }, zones: FACES, group: DODECA_GROUP,
    colours: CLASSIC, grips: turning(DODECA_CORNERS, 3), cut: flat(FIT.bauhiniaBall), jumbles: false, grid: 0.022, look: stickered(0.03, 0.03, { body: 0xe4e0d6, corner: 0.025, groove: 0.02 }),
    about: 'The Bauhinia cuts on a ball: 20 axes under the corners of a dodecahedron, flat cuts. The twelve colours lie round the middles of its faces.',
  },
  {
    ...DODECA, ...EDGE_TURN, id: 'mf8-helicopter-dodecahedron', name: 'Helicopter Dodecahedron', maker: 'mf8', year: 2010, size: 'edge 35 mm',
    colours: CLASSIC, grips: turning(DODECA_EDGES, 2), cut: ball(FIT.helicopter.d, FIT.helicopter.bend), jumbles: true, look: stickered(0.029, 0.034, { corner: 0.028 }),
    about: 'The 30 edges turn by half a turn, and also stop part way where the curved cuts of two edges line up; from there the puzzle loses its shape. 20 corners, 30 edges and 60 petals; the centres stay put.',
  },
  {
    ...EDGE_TURN, id: 'mf8-helicopter-ball', name: 'Helicopter Ball', maker: 'mf8', year: 2023, shape: 'ball', size: '53 mm', sizeMm: 53, unit: 2, solid: { faces: [], ball: 1 }, zones: CUBE_FACES.map((f) => ({ n: f.n, d: 1 })), group: CUBE_GROUP,
    colours: [0xf4f4f1, 0xffd21f, 0xe03020, 0xff7a1a, 0x1fae45, 0x1a5fd0], grips: turning(CUBE_EDGES, 2), cut: flat(0.6), jumbles: true, look: stickered(0.03, 0, { corner: 0.02, groove: 0.03 }), knobs: { r: 0.112, out: 0.09, count: 8 },
    about: 'A Helicopter Cube as a ball, with a button on every corner to hold it by. It jumbles like the cube, but a ball has no shape to lose.',
  },
  {
    ...DODECA, ...EDGE_TURN, id: 'yuxin-petal-dodecahedron', name: 'Petal Dodecahedron', maker: 'YuXin', year: 2024, size: '92 mm',
    colours: YUXIN, grips: turning(DODECA_EDGES, 2), cut: cone(FIT.petal.angle, FIT.petal.tip), jumbles: true, look: bare(),
    about: "Eitan Cher's Flower Dodecahedron, mass-produced by YuXin: a Helicopter Dodecahedron with narrower cones. The 30 edges turn by half a turn or stop part way, and then the puzzle loses its shape.",
  },
  {
    ...DODECA, id: 'verypuzzle-clover-dodecahedron', name: 'Clover Dodecahedron', maker: 'VeryPuzzle', year: 2017, size: '110 mm', sizeMm: 43,
    axisWord: 'Circles', turnWord: 'jumbling stops', example: 'UFa+ UFa- URb+',
    colours: CLASSIC, grips: turning(alongEdges(FIT.clover.lean), 1), cut: cone(FIT.clover.angle, FIT.clover.tip), jumbles: true, look: stickered(0.025, 0.024, { corner: 0.012, groove: 0.018 }),
    about: 'Two circles turn on every edge, 60 in all. They have no turns that keep the shape: each one goes on until its cuts line up with those of its neighbours, so every move jumbles. The twelve ten-sided centres stay put.',
  },
  {
    ...DODECA, id: 'andromeda-dodecahedron', name: 'Andromeda Dodecahedron', maker: 'GalaxyPuzzle', year: 2025, size: '130 mm', sizeMm: 52,
    axisWord: 'Circles', turnWord: 'jumbling stops', example: 'Ua+ Fb- Ua-',
    colours: ANDROMEDA, grips: turning(roundFaces(FIT.andromeda.polar, FIT.andromeda.turn), 1), cut: cone(FIT.andromeda.angle, FIT.andromeda.tip), jumbles: true, look: stickered(0.0155, 0.017, { corner: 0.015, groove: 0.012, edge: 0.016 }),
    about: "David Pitcher's Andromeda on a dodecahedron: 60 axes, five around every face, at the corners of a snub dodecahedron. Nothing turns by a fixed angle; every move goes on until cuts line up again, and it always jumbles.",
  },
];
export const DODECA_SPECS = Object.fromEntries(list.map((s) => [s.id, s])) as Readonly<Record<DodecaId, DodecaSpec>>;
