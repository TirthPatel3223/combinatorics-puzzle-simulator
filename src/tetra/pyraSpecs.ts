import type { Vec3 } from '../puzzle/vec';
import { CORNER_NAMES, FACE_NORMALS, V } from './directions';
import type { PyraId } from './ids';
import {
  EDGES, MADNESS, STAR_AXES, bead, boomerang, clover, coin, cornerTwist, duoMinx, gemini, geminiAxes, layered, madness, maple, mutabilis, mutabilisAxes, obstructed, star, timeWheel, tori,
  triangleMinx, tricky, wheel, windmill,
} from './pyra';
import { PYRA } from './pyraConfig';
import type { RoundDef } from './round';
import type { ClickMode, GripRow, GripSpec, Look, TetraSpec } from './specs';

/** What the Pyraminx family is called, looks like and how it turns; geometry in pyra.ts, numbers in pyraConfig.ts. */

const FOUR = [0, 1, 2, 3] as const;
const grip = (id: string, n: Vec3, order = 3, hi: number | null = null): GripSpec => ({ id, n, lo: 0, hi, order, jumbles: false });

const corners = (what: string): GripRow => ({ label: 'Corners', what, grips: FOUR.map((k) => grip(CORNER_NAMES[k], V[k])) });
const discs = (what: string): GripRow => ({ label: 'Discs', what, grips: FOUR.map((k) => grip(`${CORNER_NAMES[k]}o`, FACE_NORMALS[k])) });

/** Bare plastic with rounded edges, and black plastic with stickers. */
const BARE: Look = { body: 0x1b1c1e, border: 0, rim: 0, corner: 0, edge: 0.09, groove: 0.025, inner: 0.02, stickerless: true };
const BLACK: Look = { body: 0x111113, border: 0.05, rim: 0.12, corner: 0.05, edge: 0.07, groove: 0.03, inner: 0.02, stickerless: false };

type Rest = Pick<TetraSpec, 'id' | 'name' | 'maker' | 'year' | 'shape' | 'size' | 'acrossMm' | 'look' | 'rows' | 'about' | 'example'> &
  Partial<Pick<TetraSpec, 'modes' | 'notation' | 'scrambleNote'>>;

const TURN = "<code>'</code> = anticlockwise.";
const CORNER_NOTATION = `<code>U</code> <code>L</code> <code>R</code> <code>B</code> = a corner, 120° clockwise, ${TURN}`;

function round(colours: readonly number[], def: RoundDef, rest: Rest): TetraSpec {
  return {
    cuts: [], localCuts: [], whole: [], union: [], zones: false, modes: [], notation: CORNER_NOTATION, scrambleNote: 'random turns',
    colour: (f) => colours[f],
    round: def,
    ...rest,
  };
}

// ---------------------------------------------------------------- MoYu's teaching pyramids

/** Colours of the faces D, R, L, F. */
const MACARON = [0xf3b3aa, 0xf8e5b2, 0x8fc3dc, 0x86d9bf];

/** Where the cuts run almost level with the face, only a fine rounding leaves enough plastic. */
const FINE: Partial<Look> = { groove: 0.01, inner: 0.01 };
function moyu(id: PyraId, name: string, make: (colours: readonly number[]) => RoundDef, carries: string, about: string, look: Partial<Look> = {}, example = "U R' L B"): TetraSpec {
  return round(MACARON, make(MACARON), {
    id, name, maker: 'MoYu', year: 2020, shape: 'corner-turning tetrahedron', size: '92 mm edge', acrossMm: 92, look: { ...BARE, ...look }, rows: [corners(carries)], about, example,
  });
}

const DISC_MODES: readonly ClickMode[] = [
  { id: 'outer', label: 'Corners', title: 'A click turns a corner by 120 degrees' },
  { id: 'inner', label: 'Discs', title: 'A click turns the disc of a face by 120 degrees' },
];
const DISC_NOTATION = `<code>U</code> = corner by 120° clockwise, <code>Uo</code> = the disc of the face opposite U, ${TURN}`;

// ---------------------------------------------------------------- many layers

function layers(id: PyraId, count: number, colours: readonly number[], fit: { ball: number; heights: readonly number[]; slopes: readonly number[] }, rest: Omit<Rest, 'id' | 'rows' | 'example' | 'shape'>): TetraSpec {
  const name = (k: number, i: number) => `${i ? i + 1 : ''}${CORNER_NAMES[k]}`;
  return round(colours, layered(colours, fit), {
    id,
    shape: `${count} layers on four axes`,
    rows: Array.from({ length: count }, (_, i): GripRow => ({
      label: i === 0 ? 'Tips' : i === count - 1 ? 'Faces' : `Layer ${i + 1}`,
      what: i === 0 ? 'tip' : i === count - 1 ? 'the face opposite that corner' : `layer ${i + 1}, counted from the corner`,
      grips: FOUR.map((k) => (i === count - 1 ? grip(name(k, i), FACE_NORMALS[k]) : grip(name(k, i), V[k], 3, i > 0 ? 1 : null))),
    })),
    modes: [
      { id: 'outer', label: 'Tips, faces', title: 'A click turns a tip or a whole face' },
      { id: 'inner', label: 'Inner layers', title: 'A click turns one of the layers in between' },
    ],
    notation: `<code>U</code> = the tip, <code>2U</code> to <code>${count - 1}U</code> = the layers behind it, <code>${count}U</code> = the face opposite U, ${TURN}`,
    example: `2U 3L' ${count}R ${count - 1}B' U`,
    ...rest,
  });
}

// ---------------------------------------------------------------- the Pyraminx in other clothes

const TIPS: GripRow = { label: 'Tips', what: 'tip', grips: FOUR.map((k) => grip(CORNER_NAMES[k].toLowerCase(), V[k])) };
const PYRAMINX_ROWS = [corners('tip and the layer behind it'), TIPS];
const PYRAMINX_MODES: readonly ClickMode[] = [
  { id: 'outer', label: 'Corners', title: 'A click turns a corner: the tip and the layer behind it' },
  { id: 'inner', label: 'Tips', title: 'A click turns a tip alone' },
];
const PYRAMINX_NOTATION = `<code>U</code> <code>L</code> <code>R</code> <code>B</code> = tip and second layer, 120° clockwise, <code>u</code> = the tip alone, ${TURN}`;
const faceTurns = (names: readonly (readonly [string, Vec3])[], order: number, jumbles = false): GripSpec[] => names.map(([id, n]) => ({ ...grip(id, n, order), jumbles }));

const MEFFERT = [0x1c50c8, 0xc8242c, 0x119a48, 0xf6dd12];

export const PYRA_MAKERS: Readonly<Record<PyraId, () => TetraSpec>> = {
  'moyu-pyraminx-duo': () => {
    const colours = [0x1f5fc4, 0xc9303c, 0x139a52, 0xf8d90c];
    return round(colours, duoMinx(colours), {
      id: 'moyu-pyraminx-duo', name: 'Pyraminx Duo', maker: "MoYu / Meffert's", year: 2015, shape: 'corners and centres only', size: '98 mm edge', acrossMm: 98,
      look: { ...BLACK, border: 0.075, rim: 0.14, corner: 0.03 }, rows: [corners('corner with the three triangles round it')],
      about: 'Rob Stegmann\'s idea, built by Oskar van Deventer: only four corners and four triangles. A turn of a corner takes the three triangles beside it along, so a scrambled Duo is never more than four turns from solved, if the way the triangles point does not matter.',
      example: "U L R'",
    });
  },
  'moyu-corner-twist-pyraminx': () => moyu('moyu-corner-twist-pyraminx', 'Corner Twist Pyraminx', cornerTwist, 'corner', 'The simplest Pyraminx there is: four corners and nothing else. Every corner turns on its own, so a scramble is undone by turning each corner until the colours agree.', FINE),
  'moyu-bead-pyraminx': () => moyu('moyu-bead-pyraminx', 'Bead Pyraminx', bead, 'corner with the three beads round it', 'Four corners and a round bead in the middle of every face. A corner takes the three beads beside it along, exactly like a Pyraminx Duo.'),
  'moyu-boomerang-pyraminx': () => moyu('moyu-boomerang-pyraminx', 'Boomerang Pyraminx', boomerang, 'three edges at a corner', 'It looks as if its edges should turn, but it turns round its corners: each turn carries the three edges that meet there. A Pyraminx with nothing but edges.', FINE),
  'moyu-windmill-pyraminx': () => moyu('moyu-windmill-pyraminx', 'Windmill Pyraminx', windmill, 'three edges and three triangles at a corner', 'Six edges and a triangle on every face. A turn round a corner carries its three edges and the three triangles beside it: a Halpern-Meier tetrahedron without its corners.'),
  'moyu-triangle-pyraminx': () => moyu('moyu-triangle-pyraminx', 'Triangle Pyraminx', triangleMinx, 'corner with three edges and three triangles', 'Corners, edges and a triangle on every face: the edges move as on a Pyraminx, the triangles as on a Pyraminx Duo.'),
  'moyu-maple-leaf-pyraminx': () => moyu('moyu-maple-leaf-pyraminx', 'Maple Leaf Pyraminx', maple, 'three-leaved corner with three edges', 'A Pyraminx without tips in curved clothes: every corner is a piece with three leaves, and the six edges fill the space between them.'),
  'yj-petal-pyraminx': () => {
    const colours = [0xd3202a, 0x1257b4, 0x1c9e34, 0xf7ea0c];
    return round(colours, wheel(colours, PYRA.petal), {
      id: 'yj-petal-pyraminx', name: 'Petal Pyraminx', maker: 'YJ', year: 2019, shape: 'Pyraminx with discs', size: '98 mm edge', acrossMm: 98, look: { ...BARE, edge: 0.06 },
      rows: [corners('corner with edges and petals'), discs('the disc on the face opposite that corner')], modes: DISC_MODES, notation: DISC_NOTATION,
      about: 'A Pyraminx without tips whose cuts are arcs, with a free disc on every face. Each disc holds six petals: three belong with the corners, three with the edges. Turning a disc by 120° swaps petals between the layers.',
      example: "U Lo R' Bo' L",
    });
  },
  'calvins-crazy-pyraminx': () => {
    const colours = [0xc0252c, 0x1f8fe0, 0x128a48, 0xf8e30c];
    return round(colours, wheel(colours, PYRA.petal), {
      id: 'calvins-crazy-pyraminx', name: 'Crazy Pyraminx', maker: "Calvin's Puzzle", year: 2024, shape: 'Pyraminx with discs', size: '98 mm edge', acrossMm: 98, look: { ...BLACK, border: 0.07, rim: 0.07, edge: 0.05 },
      rows: [corners('corner with edges and petals'), discs('the disc on the face opposite that corner')], modes: DISC_MODES, notation: DISC_NOTATION,
      about: 'The Petal Pyraminx in black with stickers: a Pyraminx without tips whose cuts are arcs, and in the middle of every face a circle of six petals that also turns on its own by 120°. A corner takes three petals of every circle beside it along.',
      example: "U Lo R' Bo' L",
    });
  },
  'calvins-time-wheel-pyraminx': () => {
    const colours = [0x1b6fd0, 0x18c23c, 0xf2e018, 0xd8242c];
    return round(colours, timeWheel(colours), {
      id: 'calvins-time-wheel-pyraminx', name: 'Time Wheel Pyraminx', maker: "Calvin's Puzzle", year: 2022, shape: 'Pyraminx with numbered discs', size: '98 mm edge', acrossMm: 98, look: { ...BLACK, tile: 0x17181a, border: 0.085, rim: 0.12, edge: 0.06 },
      rows: [corners('corner with edges and sectors'), discs('the disc on the face opposite that corner')], modes: DISC_MODES, notation: DISC_NOTATION,
      about: 'Every face carries a wheel with the numbers 1 to 6. Corners and wheels turn by 120°. It is solved only when the colours match and the numbers of every wheel run in order.',
      example: "U Lo R' Bo' L",
    });
  },
  'qiyi-coin-pyraminx': () => {
    const colours = [0x2166c8, 0xd2222c, 0x1fa53c, 0xf4ee10];
    return round(colours, coin(colours), {
      id: 'qiyi-coin-pyraminx', name: 'Coin Pyraminx', maker: 'QiYi', year: 2019, shape: 'corners and coins', size: '98 mm edge', acrossMm: 98, look: { ...BLACK, border: 0.065, rim: 0.135, corner: 0.025 },
      rows: [corners('corner with the three leaves beside it'), discs('the coin on the face opposite that corner')], modes: DISC_MODES, notation: DISC_NOTATION,
      about: 'A round coin fills the middle of every face: three leaves and a hollow-sided triangle. The coins turn by 120°, and a corner takes the leaf next to it on each of its three faces along.',
      example: "U Lo R' Bo L",
    });
  },
  'qiyi-clover-pyraminx': () => {
    const colours = [0x1c9a3a, 0x1c62c4, 0xd2222c, 0xf4ee10];
    return round(colours, clover(colours), {
      id: 'qiyi-clover-pyraminx', name: 'Clover Pyraminx', maker: 'QiYi', year: 2019, shape: '3x3x3 with round cuts', size: '98 mm edge', acrossMm: 98, look: { ...BLACK, border: 0.06, rim: 0.13, corner: 0.025 },
      rows: [{ label: 'Edges', what: 'edge between those two corners, 90 degrees', grips: EDGES.map(([id, n]) => grip(id, n, 4)) }],
      notation: `<code>UL</code> = the edge between corners U and L, 90° clockwise, <code>UL2</code> = half a turn, ${TURN}`,
      about: 'It turns about its edges. Half turns keep the shape, quarter turns break it up: inside it is a 3x3x3 with round cuts, and every edge is one of the cube\'s six faces.',
      example: "UL2 LR UR' UB2",
    });
  },
  'mefferts-professor-pyraminx': () => layers('mefferts-professor-pyraminx', 5, MEFFERT, PYRA.professor, {
    name: 'Professor Pyraminx', maker: "Meffert's", year: 2011, size: '93 mm edge', acrossMm: 93, look: { ...BLACK, border: 0.052, rim: 0.06, edge: 0.05 },
    about: 'Timur Evbatyrov\'s five-layer Pyraminx. Its faces are puffed up, or the middle edges would be cut off when a layer turns.',
  }),
  'yuxin-5x5-pyraminx': () => layers('yuxin-5x5-pyraminx', 5, [0x25c02c, 0xf0641e, 0x1a56c8, 0xfbf000], PYRA.yuxin5, {
    name: '5x5 Pyraminx', maker: 'YuXin', year: 2020, size: '', acrossMm: 100, look: { ...BLACK, border: 0.034, rim: 0.034, corner: 0.02, edge: 0.024, groove: 0.016 },
    about: 'YuXin\'s five-layer Pyraminx with large tiles. All five layers turn on each of the four axes.',
  }),
  'shengshou-6x6-pyraminx': () => layers('shengshou-6x6-pyraminx', 6, [0x35c81e, 0x1f62f0, 0xffd400, 0xf4313e], PYRA.shengshou6, {
    name: '6x6 Pyraminx', maker: 'ShengShou', year: 2025, size: '', acrossMm: 110, look: { ...BARE, edge: 0.03, groove: 0.018, inner: 0.012 },
    about: 'ShengShou\'s six-layer Pyraminx in bare coloured plastic. All six layers turn on each of the four axes.',
  }),
  'timur-royal-pyraminx': () => layers('timur-royal-pyraminx', 6, [0x1c50c8, 0x119a48, 0xb8202a, 0xf6dd12], PYRA.royal, {
    name: 'Royal Pyraminx', maker: "Calvin's Puzzle", year: 2015, size: '', acrossMm: 110, look: { ...BLACK, border: 0.037, rim: 0.04, corner: 0.035, edge: 0.045 },
    about: 'Timur Evbatyrov\'s six-layer Pyraminx, the big brother of his Master and Professor Pyraminx.',
  }),
  'qj-jing-pyraminx': () => {
    const colours = [0x1c50c8, 0xc8242c, 0x119a48, 0xf6dd12];
    return round(colours, layered(colours, { ball: PYRA.jing.ball, heights: [PYRA.jing.cut] }), {
      id: 'qj-jing-pyraminx', name: 'Jing Pyraminx', maker: 'QJ', year: 2010, shape: 'puffed-up Halpern-Meier tetrahedron', size: '', acrossMm: 80, look: { ...BLACK, border: 0.06, rim: 0.08, edge: 0.07 },
      rows: [corners('corner with three edges and three centres')],
      about: 'Adam G. Cowan\'s puffed-up Halpern-Meier tetrahedron, named after Jing Meffert. One cut on each axis: a corner turns with its three edges and the three centres beside it. Inside it is a Skewb.',
      example: "U R' L B",
    });
  },
  'mefferts-flat-jing-pyraminx': () => {
    const colours = [0x1c50c8, 0xc8242c, 0x00865a, 0xf8d800];
    return round(colours, layered(colours, { heights: [PYRA.flatJing.cut], core: 0.35 }), {
      id: 'mefferts-flat-jing-pyraminx', name: "Flat Jing's Pyraminx", maker: "Meffert's", year: 2011, shape: 'Halpern-Meier tetrahedron', size: '', acrossMm: 90, look: { ...BLACK, border: 0.07, rim: 0.12 },
      rows: [corners('corner with three edges and three centres')],
      about: 'The Halpern-Meier tetrahedron with flat faces: four corners, six edges and a triangle on every face. One cut on each axis goes close to the middle, so a turn moves half of the puzzle.',
      example: "U R' L B",
    });
  },
  'shengshou-void-pyraminx': () => {
    const colours = [0x1a6fd8, 0xc81e28, 0x18d020, 0xf07010];
    return round(colours, layered(colours, { heights: [PYRA.void.cut], core: 0.75, hollow: true }), {
      id: 'shengshou-void-pyraminx', name: 'Void Pyraminx', maker: 'ShengShou', year: 2021, shape: 'Halpern-Meier tetrahedron without centres', size: '', acrossMm: 80, look: { ...BLACK, border: 0.065, rim: 0.115 },
      rows: [corners('corner with three edges')],
      about: 'A Halpern-Meier tetrahedron with nothing in the middle of its faces: you can look right through it. What the missing triangles would show still counts, so a solve can end with edges that seem impossible.',
      example: "U R' L B",
    });
  },
  'qiyi-tori-pyraminx': () => {
    const colours = [0x169a2c, 0xe01414, 0x1c3fd0, 0xf0ea10];
    return round(colours, tori(colours), {
      id: 'qiyi-tori-pyraminx', name: 'Tori Pyraminx', maker: 'QiYi', year: 2025, shape: 'round tetrahedron with holes', size: '', acrossMm: 75, look: { ...BARE, body: 0x202124, edge: 0.03, groove: 0.018, inner: 0.02 },
      rows: [corners('three strips and three plates at a corner')],
      about: 'Four plates with a hole through each and six thin strips along the edges. It turns round its corners: every turn carries the three strips and the three plates that meet there.',
      example: "U R' L B",
    });
  },
  'kanyon-fot-face-obstructed-tetrahedron': () => {
    const colours = [0x2e9e46, 0xe0303c, 0x2f86d8, 0xe6da0c];
    return round(colours, obstructed(colours), {
      id: 'kanyon-fot-face-obstructed-tetrahedron', name: 'Face Obstructed Tetrahedron', maker: 'Kanyon', year: 2024, shape: 'face-turning tetrahedron with fixed circles', size: '', acrossMm: 90, look: { ...BARE, edge: 0.05 },
      rows: [{ label: 'Faces', what: 'the face without the circle in its middle', grips: ['D', 'R', 'L', 'F'].map((id, k) => grip(id, FACE_NORMALS[k])) }],
      notation: `<code>D</code> <code>R</code> <code>L</code> <code>F</code> = bottom, right, left and front face, 120° clockwise, ${TURN} The circle of the turning face stays where it is.`,
      about: 'When a face turns, the circle in its middle stays put. Two of the six edges are grown together with the piece of circle beside them: a face cannot turn while such a piece lies on it. In the solved puzzle both sit on the front face, so F is stuck at the start.',
      example: "L D' R F",
    });
  },
  'mefferts-tetraminx-mod': () => {
    const colours = [0x1050d0, 0x0f8f68, 0xf0c800, 0xf01818];
    return round(colours, layered(colours, { heights: [PYRA.pyraminx.heights[1]], capped: PYRA.pyraminx.heights[0], caps: [0x1c86e0, 0xe02020, 0x0aa04c, 0xf0c800] }), {
      id: 'mefferts-tetraminx-mod', name: 'Tetraminx (Mod)', maker: "Meffert's", year: 2017, shape: 'Pyraminx without tips', size: '', acrossMm: 98, look: { ...BLACK, border: 0.04, rim: 0.09, edge: 0.08 },
      rows: [corners('corner')],
      about: 'A Pyraminx whose tips are cut off and covered with a thick tile. The tips never mattered for the solve, so this is the real puzzle: four corners that only twist, and six edges.',
      example: "U L' R B'",
    });
  },
  'qiyi-dna-pyraminx': () => {
    const colours = [0xe01818, 0x62d80c, 0xf6e60a, 0x08b4d2];
    return round(colours, layered(colours, { heights: [PYRA.pyraminx.heights[1]], wall: PYRA.dna.wall, lattice: true, core: 0.55 }), {
      id: 'qiyi-dna-pyraminx', name: 'DNA Pyraminx', maker: 'QiYi', year: 2019, shape: 'lattice Pyraminx', size: '98 mm edge', acrossMm: 98, look: { ...BARE, edge: 0.05, groove: 0.03, inner: 0.02 },
      rows: [corners('corner with three edges')],
      about: 'A Pyraminx made of bars. Tip and corner are one piece here, so there are no tips to turn: four corners and six edges.',
      example: "U L' R B'",
    });
  },
  'qiyi-dimension-pyraminx': () => {
    const colours = [0x1c74f0, 0x70e018, 0xf4e010, 0xee1238];
    return round(colours, layered(colours, { heights: PYRA.pyraminx.heights, wca: true, core: 0.35 }), {
      id: 'qiyi-dimension-pyraminx', name: 'Dimension Pyraminx', maker: 'QiYi', year: 2019, shape: 'clear Pyraminx', size: '98 mm edge', acrossMm: 98, look: { ...BLACK, body: 0x2c2620, border: 0.155, rim: 0.21, corner: 0.01, ring: 0.115, opacity: 0.8 },
      rows: PYRAMINX_ROWS, modes: PYRAMINX_MODES, notation: PYRAMINX_NOTATION,
      about: 'An ordinary Pyraminx in smoky clear plastic, with the outline of a triangle for every tile.',
      example: "U L' R B' u l'",
    });
  },
  'qiyi-volcano-pyraminx': () => {
    const [lava, rock, sea] = [0xd8202c, 0xf2ee14, 0x12908c];
    const colours = [sea, rock, rock, rock];
    const look = { ...BLACK, border: 0.085, rim: 0.14 };
    return round(colours, layered(colours, {
      heights: PYRA.pyraminx.heights, wca: true, core: 0.35,
      colourAt: (p) => (-p[1] > Math.max(...[1, 2, 3].map((k) => -(p[0] * V[k][0] + p[1] * V[k][1] + p[2] * V[k][2]))) ? sea : p[1] > PYRA.pyraminx.heights[1] ? lava : rock),
    }), {
      id: 'qiyi-volcano-pyraminx', name: 'Volcano Pyraminx', maker: 'QiYi', year: 2024, shape: 'Pyraminx coloured as a mountain', size: '', acrossMm: 98, look,
      rows: PYRAMINX_ROWS, modes: PYRAMINX_MODES, notation: PYRAMINX_NOTATION,
      about: 'A Pyraminx for beginners, coloured like a volcano: red lava on top, the mountain below it. All three sides look the same, so it is solved layer by layer and not face by face.',
      example: "U L' R B' u l'",
    });
  },
  'zepuzzles-tricky-pyraminx': () => {
    const colours = [0x10a83c, 0x1a7ad0, 0xe0202c, 0xf8d010];
    return round(colours, tricky(colours), {
      id: 'zepuzzles-tricky-pyraminx', name: 'Tricky Pyraminx', maker: 'ZePuzzles', year: 2024, shape: '3x3x3 dressed as a Pyraminx', size: '110 mm edge', acrossMm: 110, look: { ...BLACK, border: 0.055, rim: 0.1 },
      rows: [{ label: 'Edges', what: 'edge between those two corners, 90 degrees', grips: faceTurns(EDGES, 4) }],
      notation: `<code>UL</code> = the edge between corners U and L, 90° clockwise, <code>UL2</code> = half a turn, ${TURN}`,
      about: 'It looks like a Pyraminx, but no corner turns. Every edge is a face of a hidden 3x3x3: half turns keep the shape, quarter turns throw it out of shape.',
      example: "UL2 LR UR' UB2",
    });
  },
  'lefun-gemini-pyraminx': () => {
    const black = 0x1a1b1d;
    const colours = [black, black, black, black];
    return round(colours, gemini(colours), {
      id: 'lefun-gemini-pyraminx', name: 'Gemini Pyraminx', maker: 'LeFun', year: 2020, shape: '1x3x3 in a tetrahedron', size: '101 mm edge', acrossMm: 101, look: { ...BLACK, body: 0x1c8cc8, border: 0.055, rim: 0.085, corner: 0.02, edge: 0.06 },
      rows: [{ label: 'Sides', what: 'side, half a turn', grips: faceTurns(geminiAxes(), 2) }],
      notation: '<code>U</code> <code>D</code> <code>L</code> <code>R</code> = one side of the hidden 1x3x3, half a turn',
      about: 'A 1x3x3 floppy cube, tilted inside a tetrahedron. It has four moves, all of them half turns, and one colour: you solve it by its shape alone.',
      example: 'U R D L',
    });
  },
  'lee-3-axis-mutabilis-pyraminx': () => {
    const colours = [0xe02028, 0x10904c, 0xf4dc10, 0x1a90e0];
    return round(colours, mutabilis(colours), {
      id: 'lee-3-axis-mutabilis-pyraminx', name: '3-Axis Mutabilis Pyraminx', maker: 'Lee', year: 2024, shape: "Rubik's Cheese in a tetrahedron", size: '', acrossMm: 100, look: { ...BLACK, border: 0.075, rim: 0.13 },
      rows: [{ label: 'Halves', what: 'half of the puzzle, flipped over', grips: faceTurns(mutabilisAxes(), 2) }],
      notation: '<code>M1</code> to <code>M6</code> = one half of the puzzle, turned over by 180°; opposite halves are three numbers apart',
      about: "A Rubik's Cheese carved into a tetrahedron. Three cuts cross in one line and make six wedges; every move flips three neighbouring wedges over and breaks the shape.",
      example: 'M1 M3 M5 M2',
    });
  },
  'lanlan-star-pyraminx': () => {
    const colours = [0x1a50c8, 0xc8202c, 0x109048, 0xf4d008];
    return round(colours, star(colours), {
      id: 'lanlan-star-pyraminx', name: 'Star Pyraminx', maker: 'LanLan', year: 2021, shape: 'twelve axes, all jumbling', size: '', acrossMm: 90, look: { ...BLACK, border: 0.097, rim: 0.14, corner: 0.02 },
      rows: FOUR.map((k) => ({ label: `Corner ${CORNER_NAMES[k]}`, what: `corner ${CORNER_NAMES[k]} with the middle of the edge towards the second letter`, grips: faceTurns(STAR_AXES.filter(([id]) => id[0] === CORNER_NAMES[k]), 2, true) })),
      modes: [{ id: 'stop', label: 'Next stop', title: 'A click turns to the next place where other cuts line up' }, { id: 'whole', label: 'Half turns', title: 'A click turns by 180 degrees' }],
      notation: '<code>UL</code> = corner U with the edge towards L, half a turn; <code>UL+</code> <code>UL-</code> = to the next stop, clockwise or anticlockwise, <code>UL+2</code> = to the second one',
      scrambleNote: 'random turns and stops part way',
      about: 'Every corner turns together with each of the three edges beside it: twelve overlapping parts. None of their cuts ever line up as on a cube, so every single move jumbles.',
      example: 'UL+2 LB+2 UL-4 RU-2',
    });
  },
  'mf8-oskar-more-madness-pyraminx': () => {
    const colours = [0xe2e3e4, 0x10d010, 0xf09018, 0xe01c24, 0x1a50d0, 0xf4e010];
    return round(colours, madness(colours), {
      id: 'mf8-oskar-more-madness-pyraminx', name: 'More Madness Pyraminx', maker: 'MF8 / Oskar', year: 2020, shape: 'face-turning triangular dipyramid', size: '130 mm edge', acrossMm: 130, look: { ...BLACK, border: 0.055, rim: 0.085, edge: 0.08 },
      rows: [
        { label: 'Upper faces', what: 'face with everything down to its cut', grips: faceTurns(MADNESS.faces.slice(0, 3), 2, true) },
        { label: 'Lower faces', what: 'face with everything down to its cut', grips: faceTurns(MADNESS.faces.slice(3), 2, true) },
      ],
      modes: [{ id: 'stop', label: 'Next stop', title: 'A click turns to the next place where other cuts line up' }, { id: 'whole', label: 'Half turns', title: 'A click turns by 180 degrees' }],
      notation: '<code>UR</code> <code>UL</code> <code>UB</code> = right, left and back face above, <code>DR</code> <code>DL</code> <code>DB</code> = below, half a turn; <code>UR+</code> <code>UR-</code> = to the next stop, <code>UR+2</code> = to the second one',
      scrambleNote: 'random turns and stops part way',
      about: 'Two flat pyramids on one triangle, with six faces that turn. The cuts divide every edge in sevenths. No turn keeps the shape, and after a few of them most faces are blocked by pieces across their cuts.',
      example: 'UR+2 DL+ UR- DL+',
    });
  },
};
