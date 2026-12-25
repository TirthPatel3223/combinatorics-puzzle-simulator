import { type Vec3, dot, length, scale } from '../puzzle/vec';
import { FIT } from './config';

/** The ten puzzles, in DaYan's numbering. */
export const GEM_IDS = [
  'dayan-gem-1', 'dayan-gem-2', 'dayan-gem-3', 'dayan-gem-4', 'dayan-gem-5',
  'dayan-gem-6', 'dayan-gem-7', 'dayan-gem-8', 'dayan-gem-9', 'dayan-gem-10',
] as const;
export type GemId = (typeof GEM_IDS)[number];

/** A plane `n . x = d` with an un-normalised normal, in the units of config.ts. */
export interface RawPlane {
  readonly n: Vec3;
  readonly d: number;
}

export interface SolidFace extends RawPlane {
  /** U, UF, UFR ... by the direction the face points in. */
  readonly key: string;
  readonly color: number;
}

/** A cut that only exists inside other half-spaces `n . x > d` (the wheels of Gem VI). */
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
}

export interface GemSpec {
  readonly id: GemId;
  readonly numeral: string;
  readonly name: string;
  readonly year: number;
  readonly shape: string;
  /** Real size for the header, and millimetres per unit of the planes below. */
  readonly size: string;
  readonly unitMm: number;
  /** Width of the black border around every sticker, measured on the plastic's face; from the photo fit. */
  readonly borderMm: number;
  /** Radius of the stickers' corners, from the same fit. */
  readonly cornerMm: number;
  /** Gem VI: stickers on plastic smaller than `below` (square mm) are cut with a narrower border. */
  readonly small?: { readonly below: number; readonly borderMm: number; readonly cornerMm: number };
  readonly faces: readonly SolidFace[];
  readonly cuts: readonly RawPlane[];
  readonly localCuts: readonly LocalCut[];
  readonly rows: readonly GripRow[];
  readonly modes: readonly ClickMode[];
  /** Tetrahedral puzzles stand on a hexagon, with a small face on top. */
  readonly tetrahedral: boolean;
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
const ANTI = ['DBL', 'DFR', 'UFL', 'UBR'] as const;

// ---------------------------------------------------------------- building blocks

type Colours = Readonly<Record<string, number>>;
const face = (key: string, d: number, colours: Colours): SolidFace => ({ key, n: directionOf(key), d, color: colours[key] });
const truncatedOctahedron = (square: number, colours: Colours): SolidFace[] => [
  ...CORNERS.map((k) => face(k, 3, colours)),
  ...FACES.map((k) => face(k, square, colours)),
];
const planes = (names: readonly string[], d: number): RawPlane[] => names.map((k) => ({ n: directionOf(k), d }));

const caps = (names: readonly string[], lo: number, order: number, jumbles = false): GripSpec[] =>
  names.map((id) => ({ id, n: directionOf(id), lo, hi: null, order, jumbles }));
/** The next layer in behind each cap, named with a 2 in front as on big cubes. */
const inner = (names: readonly string[], lo: number, hi: number, order: number): GripSpec[] =>
  names.map((k) => ({ id: `2${k}`, n: directionOf(k), lo, hi, order, jumbles: false }));

const edgeRow = (lo: number, jumbles: boolean, label = 'Edges', what = 'edge, 180°'): GripRow => ({
  label, what, grips: caps(EDGES, lo, 2, jumbles),
});
const faceRow = (lo: number, what: string): GripRow => ({ label: 'Squares', what, grips: caps(FACES, lo, 4) });

const JUMBLE_MODES: readonly ClickMode[] = [
  { id: 'half', label: '180°', title: 'Edge turns are half turns (J)' },
  { id: 'stop', label: 'Jumble', title: 'Edge turns go to the next stop where cuts line up (J)' },
];
const LAYER_MODES = (outer: string, second: string): readonly ClickMode[] => [
  { id: 'outer', label: outer, title: `Clicks turn the ${outer.toLowerCase()} (J)` },
  { id: 'inner', label: second, title: `Clicks turn the ${second.toLowerCase()} (J)` },
];

// ---------------------------------------------------------------- sticker colours

const C = {
  white: 0xf5f5f2, black: 0x2a2b2f, grey: 0x9aa3ad, silver: 0xc3cbd3, red: 0xd0202c, maroon: 0x8f1d2c, orange: 0xf57414,
  yellow: 0xffd21f, lemon: 0xf4ee7c, green: 0x11a94f, darkGreen: 0x08733f, mint: 0x18c08a, lime: 0x7fd62a, blue: 0x1557d6,
  navy: 0x1b2f8f, sky: 0x45b8ea, pink: 0xf08cc0, magenta: 0xdf2f8f, purple: 0x7a3aa8, cream: 0xf3dcc0,
} as const;

/** Sticker colours, written by tools/gem/schemes.py. The faces no photo shows have made-up colours. */
const COLOURS: Readonly<Record<number, Colours>> = {
  // Seen on photos: F R U DFR UFL UFR.
  1: { R: C.white, F: C.orange, U: C.darkGreen, UFR: C.red, DFR: C.magenta, UFL: C.yellow, D: C.blue, B: C.lemon, L: C.maroon, DBR: C.lime, UBR: C.purple, DBL: C.sky, DFL: C.grey, UBL: C.pink },
  // Seen on photos: F R U DFR UBR UFL UFR.
  2: { U: C.darkGreen, R: C.red, F: C.white, UFR: C.blue, UBR: C.grey, DFR: C.mint, UFL: C.maroon, L: C.orange, D: C.yellow, B: C.sky, UBL: C.pink, DFL: C.purple, DBL: C.lime, DBR: C.lemon },
  // Seen on photos: B D F L R U DFL DFR UBL UBR UFL UFR.
  3: { U: C.yellow, D: C.green, L: C.white, R: C.red, F: C.orange, B: C.blue, UFL: C.red, UBL: C.green, UFR: C.white, UBR: C.orange, DFL: C.pink, DFR: C.blue, DBL: C.purple, DBR: C.yellow },
  // Seen on photos: F U DFL DFR UBL UBR UFL UFR.
  4: { U: C.orange, F: C.sky, UBL: C.red, UBR: C.grey, UFL: C.mint, UFR: C.white, DFL: C.magenta, DFR: C.orange, B: C.yellow, L: C.blue, R: C.red, D: C.white, DBL: C.purple, DBR: C.lime },
  // Seen on photos: F R U DFR UFL UFR.
  5: { F: C.orange, R: C.white, U: C.blue, DFR: C.red, UFR: C.green, UFL: C.white, D: C.yellow, L: C.red, B: C.lime, UBR: C.purple, DBR: C.pink, DBL: C.sky, UBL: C.orange, DFL: C.magenta },
  // Seen on photos: B F L R U DFl DFr DfL UBl UBr UFl UFr UbL UbR UfL UfR dBR dFL dFR uBL uBR uFL uFR.
  6: { U: C.red, L: C.yellow, F: C.blue, B: C.mint, R: C.white, UfL: C.blue, UbL: C.lime, DfL: C.sky, uFL: C.red, uBL: C.pink, dFL: C.purple, UFr: C.silver, UFl: C.yellow, UBl: C.cream, UBr: C.white, uBR: C.red, dBR: C.purple, UfR: C.sky, UbR: C.mint, uFR: C.pink, dFR: C.orange, DFr: C.white, DFl: C.cream, D: C.orange, dBL: C.orange, DbL: C.mint, DBl: C.yellow, DBr: C.blue, DbR: C.lime, DfR: C.silver },
  // Seen on photos: F R U FL FR UF UL UR.
  7: { U: C.blue, F: C.red, R: C.lemon, UF: C.white, UR: C.orange, FR: C.lime, FL: C.grey, UL: C.purple, B: C.orange, D: C.green, L: C.white, DF: C.yellow, BR: C.pink, UB: C.darkGreen, DB: C.maroon, DR: C.navy, DL: C.magenta, BL: C.cream },
  // Seen on photos: UBL UBR UFL UFR.
  8: { UFR: C.yellow, UBL: C.red, UFL: C.green, UBR: C.sky, DBR: C.green, DFL: C.sky, DBL: C.yellow, DFR: C.red },
  // Seen on photos: F L R U DBR DFL DFR UBL UBR UFL UFR.
  9: { F: C.orange, U: C.blue, L: C.yellow, UFL: C.white, DFL: C.silver, UBL: C.pink, UFR: C.darkGreen, R: C.white, UBR: C.magenta, DBR: C.yellow, DFR: C.red, B: C.red, D: C.green, DBL: C.purple },
  // Seen on photos: F U DFL DFR UFL UFR.
  10: { F: C.blue, U: C.yellow, UFL: C.white, DFL: C.green, UFR: C.orange, DFR: C.pink, L: C.red, D: C.orange, R: C.green, B: C.white, UBL: C.purple, DBL: C.sky, UBR: C.maroon, DBR: C.grey },
};

// ---------------------------------------------------------------- Gem VI

function gem6(): Pick<GemSpec, 'faces' | 'cuts' | 'localCuts' | 'rows'> {
  const { octagon, wheel: p, layer: r, tilt } = FIT.gem6;
  const pentagons: Vec3[] = [];
  for (let small = 0; small < 3; small++) {
    for (let s = 0; s < 8; s++) {
      const v = [1, 1, 1].map((_, i) => (s >> i & 1 ? -1 : 1) * (i === small ? tilt : 1));
      pentagons.push(v as unknown as Vec3);
    }
  }
  // Every wheel x > p turns by 45 degrees, so it also carries its neighbours' cuts turned by 45 degrees.
  const localCuts: LocalCut[] = [];
  const within = (k: string): RawPlane[] => [{ n: directionOf(k), d: p }];
  for (const k of FACES) {
    const axis = directionOf(k);
    const sides = FACES.map(directionOf).filter((m) => dot(m, axis) === 0);
    const seen = new Set<string>();
    for (const a of sides) {
      for (const b of sides) {
        if (dot(a, b) !== 0) continue;
        const n: Vec3 = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
        if (seen.has(n.join())) continue;
        seen.add(n.join());
        localCuts.push({ n, d: r * Math.SQRT2, within: within(k) }, { n, d: p * Math.SQRT2, within: within(k) });
      }
    }
  }
  return {
    faces: [
      ...FACES.map((k) => face(k, octagon, COLOURS[6])),
      ...pentagons.map((n) => ({ key: directionName(n), n, d: 2 * p + tilt * r, color: COLOURS[6][directionName(n)] })),
    ],
    cuts: [...planes(FACES, r), ...planes(FACES, p)],
    localCuts,
    rows: [
      { label: 'Wheels', what: 'wheel, 45° a step', grips: caps(FACES, p, 8) },
      { label: 'Layers', what: 'deep layer with its wheel, 90° a step', grips: FACES.map((k) => ({ id: `${k}w`, n: directionOf(k), lo: r, hi: null, order: 4, jumbles: false })) },
      { label: 'Slices', what: 'middle slice, 90° a step', grips: (['M', 'E', 'S'] as const).map((id, i) => ({ id, n: directionOf('LDF'[i]), lo: -r, hi: r, order: 4, jumbles: false })) },
    ],
  };
}

// ---------------------------------------------------------------- the ten

const TRUNC_OCT = 'Truncated octahedron';
const { gem2, gem5, gem7, gem9 } = FIT;

export const GEM_SPECS: Readonly<Record<GemId, GemSpec>> = {
  'dayan-gem-1': {
    id: 'dayan-gem-1', numeral: 'I', name: 'DaYan Gem Cube I', year: 2011, shape: TRUNC_OCT, size: '30 mm edge', unitMm: 30 / Math.SQRT2, borderMm: 1.95, cornerMm: 1.1,
    faces: truncatedOctahedron(2, COLOURS[1]), cuts: planes(EDGES, 2), localCuts: [], rows: [edgeRow(2, true)], modes: JUMBLE_MODES, tetrahedral: false,
    about: 'Twelve axes through the edges between two hexagons. A half turn keeps the shape; stopping where the cuts of two edges line up (70.5° or 109.5° from solved) jumbles it, as on a Helicopter Cube.',
    example: 'UL- FR- UF FR+ UL+',
  },
  'dayan-gem-2': {
    id: 'dayan-gem-2', numeral: 'II', name: 'DaYan Gem Cube II', year: 2011, shape: TRUNC_OCT, size: '75 mm', unitMm: 75 / (2 * gem2.square), borderMm: 1.4, cornerMm: 0.9,
    faces: truncatedOctahedron(gem2.square, COLOURS[2]), cuts: [...planes(EDGES, 2), ...planes(FACES, 1)], localCuts: [],
    rows: [faceRow(1, 'square face, 90° a step'), edgeRow(2, true)], modes: JUMBLE_MODES, tetrahedral: false,
    about: 'The square faces turn by 90° and the edges by 180°. The edges also jumble: they stop where their cuts line up with those of another edge.',
    example: 'U UF R UL- FR- UF FR+ UL+',
  },
  'dayan-gem-3': {
    id: 'dayan-gem-3', numeral: 'III', name: 'DaYan Gem Cube III', year: 2011, shape: TRUNC_OCT, size: '32 mm edge', unitMm: 32 / Math.SQRT2, borderMm: 1.85, cornerMm: 0.9,
    faces: truncatedOctahedron(2, COLOURS[3]), cuts: [...planes(CORNERS, 2), ...planes(FACES, 1.5)], localCuts: [],
    rows: [
      faceRow(1.5, 'square face, 90° a step'),
      { label: 'Hexagons', what: 'hexagon, 120° a step', grips: caps(CORNERS, 2, 3) },
    ], modes: [], tetrahedral: false,
    about: 'Fourteen axes: every hexagon turns by 120° and every square by 90°. Nothing jumbles, so the shape never changes. Concept by Scott Bedard.',
    example: "U UFR R' UFL2",
  },
  'dayan-gem-4': {
    id: 'dayan-gem-4', numeral: 'IV', name: 'DaYan Gem Cube IV', year: 2011, shape: TRUNC_OCT, size: '32 mm edge', unitMm: 32 / Math.SQRT2, borderMm: 1.8, cornerMm: 0.95,
    faces: truncatedOctahedron(2, COLOURS[4]), cuts: [...planes(CORNERS, 2), ...planes(TETRA, 0)], localCuts: [],
    rows: [
      { label: 'Hexagons', what: 'hexagon, 120° a step', grips: caps(CORNERS, 2, 3) },
      { label: 'Inner', what: 'layer behind the hexagon, 120° a step', grips: inner(CORNERS, 0, 2, 3) },
    ], modes: LAYER_MODES('Hexagons', 'Inner layers'), tetrahedral: false,
    about: 'Four axes with four layers each: three parallel cuts, the middle one through the centre. Only the hexagons turn, by 120°; the squares cannot. A hexagon together with the layer behind it is the half turn of a Skewb.',
    example: "UFR 2UFR UBL' 2DFL",
  },
  'dayan-gem-5': {
    id: 'dayan-gem-5', numeral: 'V', name: 'DaYan Gem Cube V', year: 2013, shape: TRUNC_OCT, size: '75 mm', unitMm: 75 / (2 * gem5.square), borderMm: 1.95, cornerMm: 1.05,
    faces: truncatedOctahedron(gem5.square, COLOURS[5]), cuts: [...planes(TETRA, gem5.near), ...planes(ANTI, gem5.far)], localCuts: [],
    rows: [
      { label: 'Shallow', what: 'shallow hexagon, 120° a step', grips: caps(TETRA, gem5.near, 3) },
      { label: 'Deep', what: 'deep hexagon, 120° a step', grips: caps(ANTI, gem5.far, 3) },
      { label: 'Middle', what: 'middle layer, 120° a step', grips: inner(TETRA, -gem5.far, gem5.near, 3) },
    ], modes: LAYER_MODES('Hexagons', 'Middle layers'), tetrahedral: false,
    about: 'Four axes with two cuts each, neither through the centre. Four hexagons have a shallow cut behind them and the four opposite ones a deep cut, so the two kinds carry different stickers. All turns are 120°.',
    example: "UFR DBL' 2UBL UFL",
  },
  'dayan-gem-6': {
    id: 'dayan-gem-6', numeral: 'VI', name: 'DaYan Gem Cube VI', year: 2014, shape: 'Truncated deltoidal solid', size: '78 mm', unitMm: 78 / (2 * FIT.gem6.octagon), borderMm: 1.3, cornerMm: 0.5, small: { below: 45, borderMm: 0.9, cornerMm: 0.5 },
    ...gem6(), modes: LAYER_MODES('Wheels', 'Layers'), tetrahedral: false,
    about: 'A 3×3×3 whose six faces also carry shallow wheels. A wheel stops every 45°, and its pieces fit in all eight positions, so the deep layers can turn after any of them. The shape never changes.',
    example: "U Rw F3 Uw' M",
  },
  'dayan-gem-7': {
    id: 'dayan-gem-7', numeral: 'VII', name: 'DaYan Gem Cube VII', year: 2014, shape: 'Chamfered cube', size: '92 mm across', unitMm: 92 / (2 * Math.sqrt(3)), borderMm: 1.35, cornerMm: 0.7,
    faces: [...EDGES.map((k) => face(k, 2, COLOURS[7])), ...FACES.map((k) => face(k, gem7.square, COLOURS[7]))],
    cuts: [...planes(EDGES, gem7.edgeCut), ...planes(FACES, gem7.faceCut)], localCuts: [],
    rows: [faceRow(gem7.faceCut, 'square face, 90° a step'), edgeRow(gem7.edgeCut, true, 'Hexagons', 'hexagon, 180°')],
    modes: JUMBLE_MODES, tetrahedral: false,
    about: 'The twelve hexagons turn by 180° and the six squares by 90°. The hexagons jumble against each other: they stop where their cuts line up with those of another hexagon.',
    example: 'U UF R UL- FR- UF FR+ UL+',
  },
  'dayan-gem-8': {
    id: 'dayan-gem-8', numeral: 'VIII', name: 'DaYan Gem Cube VIII', year: 2014, shape: 'Truncated tetrahedron', size: '66 mm', unitMm: 66 / (8 / Math.sqrt(3)), borderMm: 1.85, cornerMm: 1.3,
    faces: [...TETRA.map((k) => face(k, 3, COLOURS[8])), ...ANTI.map((k) => face(k, 5, COLOURS[8]))],
    cuts: [...planes(TETRA, 1), ...planes(ANTI, 3)], localCuts: [],
    rows: [
      { label: 'Hexagons', what: 'hexagon, 120° a step', grips: caps(TETRA, 1, 3) },
      { label: 'Tips', what: 'triangle, 120° a step', grips: caps(ANTI, 3, 3) },
      { label: 'Middle', what: 'middle layer, 120° a step', grips: inner(TETRA, -3, 1, 3) },
    ], modes: LAYER_MODES('Outer layers', 'Middle layers'), tetrahedral: true,
    about: 'Four axes with three layers each: a hexagon, the triangle opposite it and the layer between them. All turns are 120° and the shape never changes.',
    example: "UFR DBL' 2UBL DFL",
  },
  'dayan-gem-9': {
    id: 'dayan-gem-9', numeral: '9', name: 'DaYan Gem 9 Cube', year: 2023, shape: TRUNC_OCT, size: '90 mm between faces', unitMm: 90 / (2 * gem9.square), borderMm: 1.0, cornerMm: 0.9,
    faces: truncatedOctahedron(gem9.square, COLOURS[9]), cuts: planes(EDGES, gem9.edgeCut), localCuts: [],
    rows: [
      edgeRow(gem9.edgeCut, false),
      { label: 'Middle', what: 'slice between two opposite edges, 180°', grips: inner(EDGES.slice(0, 6), -gem9.edgeCut, gem9.edgeCut, 2) },
    ], modes: LAYER_MODES('Edges', 'Middle slices'), tetrahedral: false,
    about: 'Six axes through opposite edges, with two deep cuts each: a Little Chop with an extra slice through the middle. Every turn is 180°.',
    example: 'UF 2UR FR DL 2UF',
  },
  'dayan-gem-10': {
    id: 'dayan-gem-10', numeral: '10', name: 'DaYan Gem 10 Cube', year: 2022, shape: TRUNC_OCT, size: '30 mm edge', unitMm: 30 / Math.SQRT2, borderMm: 2.0, cornerMm: 1.05,
    faces: truncatedOctahedron(2, COLOURS[10]), cuts: [...planes(EDGES, 2), ...planes(FACES, 1)], localCuts: [],
    rows: [faceRow(1, 'square face, 90° a step'), edgeRow(2, true)], modes: JUMBLE_MODES, tetrahedral: false,
    about: 'Looks like the Gem I, but the square faces turn as well, by 90°, through cuts that only show once something is moved. The edges turn by 180° and jumble; the squares do not jumble.',
    example: 'U UF R UL- FR- UF FR+ UL+',
  },
};

export function unit(n: Vec3): Vec3 {
  return scale(n, 1 / length(n));
}
