import { type Vec3, add, axisAngleMat3, dot, mat3Vec, normalize } from '../puzzle/vec';
import { FIT } from './config';
import { carnation, duomo, gearPyraminx, platypus } from './curved';
import { CORNER_NAMES, FACE_NAMES, V, neg } from './directions';
import { TETRA_IDS, type TetraId } from './ids';
import { PYRA_MAKERS } from './pyraSpecs';
import type { RoundDef } from './round';

export { TETRA_IDS, type TetraId } from './ids';

/** A plane `n . x = d`; `n` is a unit vector. */
export interface RawPlane {
  readonly n: Vec3;
  readonly d: number;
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
  /** Steps in a full turn: 3 = 120 degrees each. */
  readonly order: number;
  /** Also stops where its cuts line up with other cuts part way. */
  readonly jumbles: boolean;
  /** Lee Pyraminx II: clockwise angle from lined-up cuts to the twisted halves of the solved puzzle. */
  readonly twist?: number;
}

export interface GripRow {
  readonly label: string;
  readonly what: string;
  readonly grips: readonly GripSpec[];
}

/** What a click on the puzzle turns. */
export interface ClickMode {
  readonly id: 'outer' | 'inner' | 'whole' | 'stop';
  readonly label: string;
  readonly title: string;
}

export interface Look {
  readonly body: number;
  /** All lengths here are in units of the frame, as the photo fit gives them: black around a sticker along cuts ... */
  readonly border: number;
  /** ... and along the puzzle's own rounded edges. */
  readonly rim: number;
  /** Vulcano: the pieces between two tips have a border of their own. */
  readonly edgeBorder?: number;
  /** ... and more black where a face runs into one that stands up from it. */
  readonly valley?: number;
  readonly corner: number;
  /** Rounding of the puzzle's own edges. */
  readonly edge: number;
  /** Coloured plastic, no stickers: the bodies take the colours of their faces. */
  readonly stickerless: boolean;
  /** Round cuts: rounding along the grooves, and of the edges between two cuts. */
  readonly groove?: number;
  readonly inner?: number;
  /** A slightly different shade for the cut faces of a stickered puzzle. */
  readonly cut?: number;
  /** Stickers of one colour on coloured plastic. */
  readonly tile?: number;
  /** Stickers that are only an outline, this wide. */
  readonly ring?: number;
  /** Clear plastic: how much of the light it stops. */
  readonly opacity?: number;
}

export interface TetraSpec {
  readonly id: TetraId;
  readonly name: string;
  readonly maker: string;
  readonly year: number;
  readonly shape: string;
  /** Real size for the header, and the largest distance across the (sharp) puzzle in millimetres. */
  readonly size: string;
  readonly acrossMm: number;
  readonly look: Look;
  readonly cuts: readonly RawPlane[];
  readonly localCuts: readonly LocalCut[];
  /** Regions (`n . x > d` for all) that are one piece whatever cuts run through them. */
  readonly whole: ReadonlyArray<readonly RawPlane[]>;
  /** Solids (`n . x < d` for all) whose union is the puzzle; empty = the tetrahedron itself. */
  readonly union: ReadonlyArray<readonly RawPlane[]>;
  /** Colour of a spot on the outside, by the face it points along and the corner it is nearest to. */
  readonly colour: (face: number, corner: number) => number;
  /** Every face carries three colours that meet in its middle. */
  readonly zones: boolean;
  /** Round cuts: the pieces and the surfaces between them (see round.ts). */
  readonly round?: RoundDef;
  readonly rows: readonly GripRow[];
  readonly modes: readonly ClickMode[];
  readonly notation: string;
  readonly about: string;
  /** What a scramble is made of, for its card. */
  readonly scrambleNote: string;
  readonly example: string;
}

// ---------------------------------------------------------------- directions

export { CORNER_NAMES, FACE_NAMES, FACE_NORMALS, V } from './directions';
const FOUR = [0, 1, 2, 3] as const;

const plane = (n: Vec3, d: number): RawPlane => ({ n, d });
const cap = (id: string, n: Vec3, lo: number, order = 3, jumbles = false): GripSpec => ({ id, n, lo, hi: null, order, jumbles });

const WHOLE_OR_STOP: readonly ClickMode[] = [
  { id: 'stop', label: 'Next stop', title: 'A click turns to the next place where the cuts line up' },
  { id: 'whole', label: '120°', title: 'A click turns by 120 degrees' },
];

// ---------------------------------------------------------------- Lee Pyraminx II

function lee(): TetraSpec {
  const { topDeg, lowDeg, height } = FIT.lee;
  const turned = (deg: number) => [1, 2, 3].map((k) => mat3Vec(axisAngleMat3(V[0], (deg * Math.PI) / 180), V[k]));
  const centre: Vec3 = [0, height, 0];
  const at = (n: Vec3) => plane(n, dot(n, centre));
  const side = (deg: number, s: 1 | -1): LocalCut[] => turned(deg).map((n) => ({ ...at(n), within: [s === 1 ? at(V[0]) : at(neg(V[0]))] }));
  const third = (2 * Math.PI) / 3;
  // From lined-up cuts, this far clockwise is the twist of the solved puzzle.
  const twist = ((((lowDeg - topDeg) * Math.PI) / 180) % third + third) % third;
  const colours = [0x147dcb, 0xc4242b, 0xf6e71c, 0x0a8a43];
  return {
    id: 'lee-pyraminx-2',
    name: 'Lee Pyraminx II',
    maker: 'Lee',
    year: 2025,
    shape: 'Skewb, solved half turned',
    size: '3D printed',
    acrossMm: 80,
    look: { body: 0x141416, border: 0.09, rim: 0.185, corner: 0.046, edge: 0.107, stickerless: false },
    cuts: [at(V[0])],
    localCuts: [...side(topDeg, 1), ...side(lowDeg, -1)],
    whole: [],
    union: [],
    colour: (f) => colours[f],
    zones: false,
    rows: [
      {
        label: 'Halves', what: 'half',
        grips: FOUR.map((k) => ({ ...cap(CORNER_NAMES[k], V[k], dot(V[k], centre), 3, true), twist })),
      },
    ],
    modes: WHOLE_OR_STOP,
    notation: '<code>U</code> = 120° clockwise, <code>\'</code> = anticlockwise, <code>U+</code> / <code>U-</code> = to the next stop.',
    scrambleNote: 'line up · random turns',
    about:
      'Lee\'s second Pyraminx is a Skewb inside a tetrahedron. It is solved with its two halves twisted by 30°, so at first only <b>U</b> turns: <code>U+</code> lines the cuts up and frees the other three axes. The last move of a solve is the twist back.',
    example: "U+ R L' U B",
  };
}

// ---------------------------------------------------------------- LimCube Trefoil Tetrahedron

/** Middle planes of the hidden 2x2x2, by the two corners in front of each. */
const HALVES: ReadonlyArray<readonly [string, Vec3]> = [
  ['UL', 0, 1], ['UR', 0, 2], ['UB', 0, 3], ['RB', 2, 3], ['LB', 1, 3], ['LR', 1, 2],
].map(([id, a, b]) => [id as string, normalize(add(V[a as number], V[b as number]))] as const);

type Zoned = Readonly<Record<'D' | 'R' | 'L' | 'F', Readonly<Partial<Record<'U' | 'L' | 'R' | 'B', number>>>>>;

function trefoil(version: 1 | 2 | 3): TetraSpec {
  const c = FIT.trefoil.cap;
  const green = 0x22b312, yellow = 0xf2e30a, red = 0xc2162c, pink = 0xe79fdc, blue = 0x1f3fc4, purple = 0x5a2596;
  const twelve: Zoned = {
    F: { U: green, L: red, R: blue },
    R: { U: yellow, R: purple, B: pink },
    L: { U: 0xf3f3ef, L: 0x55565b, B: 0xffa40a },
    D: { L: 0xf2571c, R: 0x0a78d8, B: 0x0c1f8c },
  };
  const faces = [0xf2df0c, 0x1d6fd6, 0xf4691b, 0x35b51c];
  const corners = [0xd0103c, 0xf7c524, 0x12936a, 0x2a5fe0];
  const colour = (f: number, k: number): number =>
    version === 1 ? twelve[FACE_NAMES[f]][CORNER_NAMES[k]]! : version === 2 ? faces[f] : corners[k];
  const scheme = { 1: 'twelve colours, three on every face', 2: 'one colour on every face', 3: 'one colour round every corner' }[version];
  return {
    id: `limcube-trefoil-${version}`,
    name: `Trefoil Tetrahedron V${version}`,
    maker: 'LimCube',
    year: 2025,
    shape: 'Pyraminx + Pyramorphix',
    size: '140 mm edge',
    acrossMm: 140,
    look: { body: 0x141416, border: 0.016, rim: 0.02, corner: 0.05, edge: 0.045, stickerless: true },
    cuts: [...HALVES.slice(0, 3).map(([, n]) => plane(n, 0)), ...V.flatMap((v) => [plane(v, c), plane(neg(v), c)])],
    localCuts: [],
    // A corner piece: the octant round its corner, as far as the other caps reach and beyond its own cap's cut.
    whole: FOUR.map((k) => [
      ...HALVES.slice(0, 3).map(([, n]) => plane(dot(n, V[k]) > 0 ? n : neg(n), 0)),
      ...FOUR.map((j) => (j === k ? plane(V[k], c) : plane(neg(V[j]), -c))),
    ]),
    union: [],
    colour,
    zones: version !== 2,
    rows: [
      { label: 'Corners', what: 'corner layer', grips: FOUR.map((k) => cap(CORNER_NAMES[k], V[k], c)) },
      { label: 'Opposite', what: 'the cap on the far side, free once a half has turned', grips: FOUR.map((k) => cap(`${CORNER_NAMES[k]}o`, neg(V[k]), c)) },
      { label: 'Halves', what: 'half, named by its two corners', grips: HALVES.map(([id, n]) => cap(id, n, 0, 4)) },
    ],
    modes: [
      { id: 'outer', label: 'Corners', title: 'A click turns a corner layer by 120 degrees' },
      { id: 'inner', label: 'Halves', title: 'A click turns half of the puzzle by 90 degrees' },
    ],
    notation: '<code>U</code> = corner by 120°, <code>UL</code> = the half with corners U and L by 90°, <code>Uo</code> = the cap opposite U, <code>\'</code> = anticlockwise.',
    scrambleNote: 'turns · algorithms · jumbling',
    about: `Two puzzles in one: the corners turn as on a Pyraminx, and the halves turn as on a Pyramorphix, which is a 2x2x2 in disguise. A quarter turn changes the shape and lets the big corner pieces block most corner layers. V${version} has ${scheme}; V1, V2 and V3 turn alike.`,
    example: "U R' UL2 L UR UL",
  };
}

// ---------------------------------------------------------------- Vulcano and Magic Volcano

function volcano(id: 'mefferts-vulcano' | 'z-magic-volcano'): TetraSpec {
  const r = FIT.volcano.recess;
  const depth = [2 / 3 + r, 1 / 3, -r];
  const meffert = id === 'mefferts-vulcano';
  const colours = meffert ? [0x2fbf3a, 0xc8f01e, 0xf4681c, 0x1450d8] : [0x1f34b4, 0xf6e81e, 0xd21f36, 0x2f9a3a];
  return {
    id,
    name: meffert ? "Meffert's Vulcano" : 'Z Magic Volcano',
    maker: meffert ? "Meffert's" : 'ZCube',
    year: 2010,
    shape: 'four fused Pyraminxes',
    size: '77 mm edge',
    acrossMm: 77,
    look: { body: 0x111113, border: 0.12, rim: 0.112, ...(meffert ? { edgeBorder: 0.074 } : { edgeBorder: 0.055, valley: 0.12 }), corner: 0.056, edge: 0.05, stickerless: false },
    cuts: V.flatMap((v) => depth.map((d) => plane(v, d))),
    localCuts: [],
    whole: [],
    union: FOUR.map((j) => FOUR.map((k) => plane(neg(V[k]), k === j ? 1 : r))),
    colour: (f) => colours[f],
    zones: false,
    rows: [
      { label: 'Tips', what: 'three tips', grips: FOUR.map((k) => cap(CORNER_NAMES[k], V[k], depth[0])) },
      { label: 'Second', what: 'second layer', grips: FOUR.map((k) => ({ ...cap(`2${CORNER_NAMES[k]}`, V[k], depth[1]), hi: depth[0] })) },
      { label: 'Third', what: 'third layer', grips: FOUR.map((k) => ({ ...cap(`3${CORNER_NAMES[k]}`, V[k], depth[2]), hi: depth[1] })) },
      { label: 'Plates', what: 'the plate opposite that corner', grips: FOUR.map((k) => cap(`4${CORNER_NAMES[k]}`, neg(V[k]), r)) },
    ],
    modes: [
      { id: 'outer', label: 'Tips, plates', title: 'A click turns tips or a plate' },
      { id: 'inner', label: 'Inner layers', title: 'A click turns one of the two inner layers' },
    ],
    notation: '<code>U</code> = the tips at U, <code>2U</code> <code>3U</code> = the layers behind them, <code>4U</code> = the plate on the far side, <code>\'</code> = anticlockwise.',
    scrambleNote: 'random turns',
    about: meffert
      ? 'Timur Evbatyrov\'s design, first called Trignis. Four Pyraminxes are pushed into each other: a six-layer Pyraminx without its edges and corners, which leaves four layers on every axis.'
      : 'ZCube\'s version of the Vulcano by Timur Evbatyrov: the same four fused Pyraminxes and the same four layers on every axis.',
    example: "U 2L' 4R 3B U'",
  };
}

// ---------------------------------------------------------------- the round cuts

const ROUND = { cuts: [], localCuts: [], whole: [], union: [], zones: false } as const;

function duomoSpec(): TetraSpec {
  const colours = [0x0d9f3f, 0x0b47b5, 0xd8202a, 0xfaf62a];
  return {
    ...ROUND,
    id: 'qiyi-duomo-cube',
    name: 'DuoMo Cube',
    maker: 'QiYi',
    year: 2018,
    shape: 'tetrahedron with round cuts',
    size: '98 mm edge',
    acrossMm: 98,
    look: { body: 0x111113, border: 0.053, rim: 0.122, corner: 0.04, edge: 0.07, groove: 0.03, inner: 0.02, stickerless: false },
    colour: (f) => colours[f],
    round: duomo(colours),
    rows: [{ label: 'Corners', what: 'corner cup', grips: FOUR.map((k) => cap(CORNER_NAMES[k], V[k], 0)) }],
    modes: [],
    notation: '<code>U</code> = the cup at corner U, 120° clockwise, <code>\'</code> = anticlockwise.',
    scrambleNote: 'random turns',
    about:
      'Designed by Justin Eplett. Each corner turns a round cup that reaches past the middle of the puzzle: the corner itself, three edges and three face centres go along. The curved triangle on a face is where three cups meet. Nothing ever blocks.',
    example: "U R' L B",
  };
}

function carnationSpec(): TetraSpec {
  const colours = [0x19b52e, 0xdb2026, 0xe9e022, 0x2f74ee];
  return {
    ...ROUND,
    id: 'diansheng-carnation-tetrahedron',
    name: 'Galaxy Carnation Tetrahedron',
    maker: 'DianSheng',
    year: 2024,
    shape: 'rounded tetrahedron with hidden cuts',
    size: '',
    acrossMm: 80,
    look: { body: 0x6f7276, border: 0, rim: 0, corner: 0, edge: 0.045, groove: 0.022, inner: 0.02, stickerless: true },
    colour: (f) => colours[f],
    round: carnation(colours),
    rows: [
      { label: 'Corners', what: 'corner cap', grips: FOUR.map((k) => cap(CORNER_NAMES[k], V[k], 0, 6)) },
      { label: 'Hidden', what: 'the star and three leaves of the face opposite that corner, free once its three corners are half way', grips: FOUR.map((k) => cap(`${CORNER_NAMES[k]}o`, neg(V[k]), 0, 6)) },
    ],
    modes: [],
    notation: '<code>U</code> = corner by 60° clockwise, <code>U2</code> = 120°, <code>Uo</code> = the hidden layer of the face opposite U, <code>\'</code> = anticlockwise.',
    scrambleNote: 'corners · hidden layers',
    about:
      'The four corners turn in steps of 60°. Turn the three corners round a face by one step each, and their leaves close up into a disc round the star: now the face itself turns, which mixes the leaves of different corners. Try <code>L R B Uo2 B\' R\' L\'</code>.',
    example: "L R B Uo2 L'",
  };
}

function platypusSpec(): TetraSpec {
  const sides = [0xf2ec12, 0x17b51c, 0x1668dc, 0xe3121c];
  const ends = [0xf1f1e8, 0x9a9ca3, 0x7a2196, 0xf97a12];
  return {
    ...ROUND,
    id: 'shengshou-q-platypus-3',
    name: 'Q-Platypus V3',
    maker: 'ShengShou',
    year: 2022,
    shape: 'four columns on a tetrahedron',
    size: 'Magic Column Cube III',
    acrossMm: 80,
    look: { body: 0xa9aaa5, border: 0, rim: 0, corner: 0, edge: 0.04, groove: 0.018, inner: 0.015, stickerless: true },
    colour: (f) => sides[f],
    round: platypus(sides, ends),
    rows: [
      { label: 'Columns', what: 'column', grips: FOUR.map((k) => cap(CORNER_NAMES[k], V[k], 0, 6)) },
      { label: 'Sides', what: 'the side between three columns, opposite the named one', grips: FOUR.map((k) => cap(`${CORNER_NAMES[k]}o`, neg(V[k]), 0)) },
    ],
    modes: [
      { id: 'inner', label: 'Sides', title: 'A click turns a side with its slices of three columns by 120 degrees' },
      { id: 'outer', label: 'Columns', title: 'A click turns a column by 60 degrees' },
    ],
    notation: '<code>U</code> = column by 60° clockwise, <code>U2</code> = 120°, <code>Uo</code> = the side opposite column U by 120°, <code>\'</code> = anticlockwise.',
    scrambleNote: 'random turns',
    about:
      'Four columns that flow into one another. A column turns by itself in steps of 60°; a side turns together with a slice of the three columns round it. After an odd turn of a column the sides take other pieces with them, and the six lines on a column\'s end always leave the same star.',
    example: "U Bo R' Lo U2",
  };
}

function gearSpec(): TetraSpec {
  const colours = [0x1552b8, 0xf3c40c, 0xd01a28, 0x0b9446];
  return {
    ...ROUND,
    id: 'heshu-gear-pyraminx',
    name: 'Gear Pyraminx',
    maker: 'HeShu',
    year: 2012,
    shape: 'Pyraminx with gears',
    size: '',
    acrossMm: 90,
    look: { body: 0xf3f3ee, cut: 0xdadad4, border: 0, rim: 0.1, corner: 0.012, edge: 0.07, groove: 0.025, inner: 0.02, stickerless: false },
    colour: (f) => colours[f],
    round: gearPyraminx(colours),
    rows: [{ label: 'Corners', what: 'corner layer with its three edge gears', grips: FOUR.map((k) => cap(CORNER_NAMES[k], V[k], 0)) }],
    modes: [],
    notation: '<code>U</code> = the layer at corner U, 120° clockwise, <code>\'</code> = anticlockwise.',
    scrambleNote: 'random turns',
    about:
      'Timur Evbatyrov\'s Pyraminx with gears: 9 teeth on a corner, 6 on an edge. While a layer turns by 120°, its three edges roll over the teeth below by 5 of 6 teeth and drive the corner on by 8 of 9, so one turn already breaks the shape up. Three turns of one corner bring the shape back, with the corner twisted and its edges flipped; 18 turns solve it again.',
    example: "U R' L B",
  };
}

const MAKERS: Readonly<Record<TetraId, () => TetraSpec>> = {
  'lee-pyraminx-2': lee,
  'limcube-trefoil-1': () => trefoil(1),
  'limcube-trefoil-2': () => trefoil(2),
  'limcube-trefoil-3': () => trefoil(3),
  'mefferts-vulcano': () => volcano('mefferts-vulcano'),
  'z-magic-volcano': () => volcano('z-magic-volcano'),
  'qiyi-duomo-cube': duomoSpec,
  'diansheng-carnation-tetrahedron': carnationSpec,
  'shengshou-q-platypus-3': platypusSpec,
  'heshu-gear-pyraminx': gearSpec,
  ...PYRA_MAKERS,
};

/** Every puzzle's description, made when first asked for: finding the pieces takes a moment. */
export const TETRA_SPECS = Object.defineProperties({}, Object.fromEntries(TETRA_IDS.map((id) => {
  let made: TetraSpec | null = null;
  return [id, { enumerable: true, get: () => (made ??= MAKERS[id]()) }];
}))) as Readonly<Record<TetraId, TetraSpec>>;

/** Corner nearest to a point of the surface. */
export function nearestCorner(p: Vec3): number {
  let best = 0;
  for (const k of FOUR) if (dot(V[k], p) > dot(V[best], p) + 1e-9) best = k;
  return best;
}
