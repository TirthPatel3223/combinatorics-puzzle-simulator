/** The puzzles built on this engine. Cut depths, borders and sizes are fitted to photos; docs/icosahedra.md says how. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';
import { type Axis, E, F, V, discs } from './frame';
import { BIRD, CLAWS, EYE } from './lovebird';
import { type Solid, type Surface, solidOf } from './solid';
import type { Family, Look, PuzzleSpec } from './spec';

const plane = (h: number): Surface => ({ kind: 'plane', h });
const ball = (c: number, r: number): Surface => ({ kind: 'ball', c, r });
const cone = (w: number, t: number): Surface => ({ kind: 'cone', w, t });
/** Where corners, faces and edges turn on one puzzle, the names of the latter two need a mark: `hUF` a hexagon, `sUF` a square. */
const marked = (mark: string, axes: readonly Axis[]): readonly Axis[] => axes.map((x) => ({ name: mark + x.name, a: x.a }));

export const ICOSAHEDRON: Solid = solidOf(F.map((f) => ({ n: f.a, d: 1 })));

/** Twenty colours in the order of the faces of `F`: neighbours differ clearly, as far as twenty can. */
export const TWENTY: readonly number[] = [
  0xb59be0, 0x6b7a2a, 0xf07818, 0xf4f4f2, 0xd9232e, 0x5cc9a7, 0x8c1c3c, 0x1560c8, 0x0e6b5c, 0x8bc53f, 0x7b4a22, 0xf5c400, 0x9aa0a6, 0xe5538f, 0x7a3fb0, 0xf49ac1, 0x2b2f7f, 0x1f8a3b, 0xd2ab72, 0x35b5d8,
];

/** Twelve colours in the order of the corners. */
export const TWELVE: readonly number[] = [
  0xf5c400, 0xf4f4f2, 0x7a3fb0, 0xd9232e, 0x9aa0a6, 0x1560c8, 0xf49ac1, 0x8c5a2b, 0x35b5d8, 0x8bc53f, 0xf07818, 0x1f8a3b,
];
/** The twenty faces' colours, then twelve for the corners' faces. */
export const THIRTY_TWO: readonly number[] = [...TWENTY, 0x5d6b7a, 0x4a90e2, 0xffe08a, 0xa5d6a7, 0xff8a65, 0x6d4c9f, 0xdedede, 0x00a693, 0xb03a5b, 0xffb3c6, 0x3d5a40, 0x8d6e63];

const SQUARE_TONES = [0xf4f4f2, 0x9aa0a6, 0xf5c400, 0x5cc9a7, 0xf49ac1, 0x4a90e2];
/** The thirty squares between them: greys and washed-out tones, apart from the big faces round them. */
const SQUARES: readonly number[] = Array.from({ length: 30 }, (_, i) => SQUARE_TONES[i % SQUARE_TONES.length]);

const OPPOSITE = F.map((f) => F.findIndex((g) => dot(f.a, g.a) < -0.999));

const look = (mm: number, border: number, more: Partial<Look> = {}): Look => ({
  mm, border, corner: 0.018, plastic: 0x15161a, lift: 0.006, ridge: 0.022, ...more,
});

const corners = (cuts: readonly Surface[], more: Partial<Family> = {}): Family => ({ label: 'corner', plural: 'corners', axes: V, cuts, order: 5, ...more });
const faces = (cuts: readonly Surface[], more: Partial<Family> = {}): Family => ({ label: 'face', plural: 'faces', axes: F, cuts, order: 3, ...more });
export const edges = (cuts: readonly Surface[], more: Partial<Family> = {}): Family => ({ label: 'edge', plural: 'edges', axes: E, cuts, order: 2, ...more });

/** Edge of the icosahedron whose faces are at distance 1. */
const EDGE = (12 / Math.sqrt(3)) / ((3 + Math.sqrt(5)) / 2) / 2;

/** Corner cuts of the Dogic: the small one at the middles of the edges, the deep one along the edges of the five faces. */
const R = ICOSAHEDRON.radius;
const DOGIC = [plane((R * (1 + 1 / Math.sqrt(5))) / 2), plane(R / Math.sqrt(5))];
const DOGIC_LAYERS = ['Tip', 'Five faces'];

/** The regular football: its pentagons lie this much further out than its hexagons. */
const PENTAGON = 1.02653;
const TRUNCATED: Solid = solidOf([...F.map((f) => ({ n: f.a, d: 1 })), ...V.map((v) => ({ n: v.a, d: PENTAGON }))]);

/** The Speed Tuttminx's faces are hollow: balls of these radii through their corners (photo). */
const dishOf = (d: number, rim: number, r: number) => ({ c: d + Math.sqrt(r * r - rim * rim), r });
const FOOTBALL_EDGE = length(sub(TRUNCATED.faces[0].corners[0], TRUNCATED.faces[0].corners[1]));
const HOLLOW: Solid = solidOf([
  ...F.map((f) => ({ n: f.a, d: 1, dish: dishOf(1, FOOTBALL_EDGE, 1.196) })),
  ...V.map((v) => ({ n: v.a, d: PENTAGON, dish: dishOf(PENTAGON, FOOTBALL_EDGE / 2 / Math.sin(Math.PI / 5), 0.738) })),
]);

/** Faces of the rhombic triacontahedron at distance 1; its corners lie on the 12 and the 20 axes. */
const TRIACONTAHEDRON: Solid = solidOf(E.map((e) => ({ n: e.a, d: 1 })));

/** The Triacontahedron Plus: a cone round the short way of a face through its two five-fold corners (photos: 1.08 to 1.10). */
const TRI = 1.09;
const TRI_TIP = 1 - Math.tan(Math.atan(2 / (1 + Math.sqrt(5)))) / Math.tan(TRI);


/** Colour by corner: every sticker has the colour of the corner it is nearest to. */
const byCorner = (_: number, at: Vec3): number => V.reduce((best, v, i) => (dot(v.a, at) > dot(V[best].a, at) ? i : best), 0);

/** Two discs to an edge at this angle from its corners lie on the corners of the regular football, equally far from their three neighbours (photos: 0.3514 to 0.3523). */
const FOOTBALL = (() => {
  const half = Math.atan(2 / (1 + Math.sqrt(5)));
  return Math.atan2(Math.sin(half), Math.cos(half) + Math.sin(Math.PI / 5));
})();

/** The AJ Clover's cut: a ball through the face's own corners and the middles of its three neighbours. */
const CLOVER: Surface = (() => {
  const c = (R * R - 1) / (2 * (1 - Math.sqrt(5) / 3));
  return { kind: 'ball', c, r: Math.sqrt(R * R - 2 * c + c * c) };
})();

/** The Hexecontaminx's corners: the twenty where six faces meet at distance 1, the twelve where five meet a little nearer (photo: 0.983). */
const APEX = 0.983;
const SIXTY = V.flatMap((v) =>
  F.flatMap((f, i) =>
    F.slice(i + 1).flatMap((g) => {
      if (dot(f.a, v.a) < 0.7 || dot(g.a, v.a) < 0.7 || dot(f.a, g.a) < 0.7) return [];
      const top = scale(v.a, APEX);
      const n = normalize(cross(sub(f.a, top), sub(g.a, top)));
      const d = dot(n, f.a);
      // Its colour is that of the corner beyond its long side, so that the five faces round a corner all differ.
      const beyond = V.findIndex((w) => w !== v && dot(w.a, f.a) > 0.7 && dot(w.a, g.a) > 0.7);
      return [{ n: d > 0 ? n : scale(n, -1), d: Math.abs(d), beyond }];
    }),
  ),
);
const HEXECONTAHEDRON: Solid = solidOf(SIXTY);

/** The truncated icosidodecahedron with its hexagons at distance 1: its corners are equally far from the three mirrors round them. */
const [DECAGON, SQUARE, TID_RADIUS] = (() => {
  const [v, e] = [V[0].a, E.find((x) => dot(x.a, V[0].a) > 0.8)!.a];
  const near = F.find((x) => dot(x.a, v) > 0.7 && dot(x.a, e) > 0.9)!.a;
  const mirrors = [cross(v, e), cross(e, near), cross(near, v)].map((m) => normalize(scale(m, Math.sign(dot(m, add(v, add(e, near)))))));
  // The point at distance 1 from all three.
  const [a, b, c] = mirrors;
  const det = dot(a, cross(b, c));
  const q = scale(add(cross(b, c), add(cross(c, a), cross(a, b))), 1 / det);
  const h = dot(q, near);
  return [dot(q, v) / h, dot(q, e) / h, length(q) / h];
})();
const TID: Solid = solidOf([...F.map((f) => ({ n: f.a, d: 1 })), ...V.map((v) => ({ n: v.a, d: DECAGON })), ...E.map((e) => ({ n: e.a, d: SQUARE }))]);
/** A cone that meets the ball round that solid at `at` from its axis, opening at w. */
const coneAt = (at: number, w: number): Surface => cone(w, TID_RADIUS * (Math.cos(at) - Math.sin(at) / Math.tan(w)));
/** 62 colours: the hexagons', the decagons' and the squares'. */
const SIXTY_TWO: readonly number[] = [...THIRTY_TWO, ...E.map((_, i) => SQUARES[i])];
const tidFamilies = (hexagon: Surface, decagon: Surface, square: Surface): readonly Family[] => [
  { ...corners([decagon]), label: 'decagon', plural: 'decagons' },
  { ...faces([hexagon]), axes: marked('h', F), label: 'hexagon', plural: 'hexagons' },
  { ...edges([square]), axes: marked('s', E), label: 'square', plural: 'squares' },
];

/** Parts two pairs that only the extra cut parts, and ends in shape (tools/icosa/search.gen.ts). */
const PARTING = ['UF2- UR2+ UF4+ UL2- UF UL2+ UF4- UR2- UF2+'];

export const SPECS: readonly PuzzleSpec[] = [
  {
    id: 'mf8-icosaminx',
    name: 'MF8 Icosaminx',
    meta: 'MF8 · 2024 · 100 mm',
    kind: 'Corner-turning icosahedron',
    about: 'A Megaminx in the shape of an icosahedron: the twelve faces of the Megaminx are the corners here. It turns and solves like one, and the triangles in the middle of the faces are the corner pieces.',
    solid: ICOSAHEDRON,
    families: [corners([plane(0.6882)])],
    jumbles: false,
    core: 0.9,
    colors: TWENTY,
    look: look(50, 0.034),
    scramble: { mix: 60 },
  },
  {
    id: 'mf8-icosamate',
    name: 'MF8 Icosamate',
    meta: 'Jason Smith · MF8 2020 · 67 mm edge',
    kind: 'Corner-turning icosahedron',
    about: 'A Pentultimate in the shape of an icosahedron: every cut goes through the middle, so each turn moves half of the puzzle. The twelve corners are the Pentultimate\'s centres, the twenty triangles its corners.',
    solid: ICOSAHEDRON,
    families: [corners([plane(0)])],
    jumbles: false,
    core: 0.9,
    colors: TWENTY,
    look: look(67 / EDGE, 0.034),
    scramble: { mix: 40 },
  },
  {
    id: 'mf8-regular-astrominx',
    name: 'MF8 Regular Astrominx',
    meta: 'Keisuke Maruyama · MF8 2021',
    kind: 'Corner-turning icosahedron',
    about: 'A Starminx in the shape of an icosahedron, with its cuts placed so that every face falls into nine equal triangles.',
    solid: ICOSAHEDRON,
    // The lines cut every edge in thirds.
    families: [corners([plane(R / Math.sqrt(5) / 3)])],
    jumbles: false,
    core: 0.9,
    colors: TWENTY,
    look: look(50, 0.032),
    scramble: { mix: 60 },
  },
  ...(
    [
      ['evgeniy-icosahedron-standard', 'Evgeniy Icosahedron Standard', 'ten colours, the same one on opposite faces'],
      ['evgeniy-icosahedron-dogix', 'Evgeniy Icosahedron Dogix', 'twelve colours, one round each corner'],
      ['evgeniy-icosahedron-carousel', 'Evgeniy Icosahedron Carousel', 'twenty colours, one on each face'],
    ] as const
  ).map(([id, name, colours], k): PuzzleSpec => ({
    id,
    name,
    meta: 'Evgeniy Grigoriev · 2021 · 100 mm',
    kind: 'Corner-turning icosahedron',
    about: `The Dogic, made again: a corner turns with its five tips alone, or with all five faces round it. This version has ${colours}.`,
    solid: ICOSAHEDRON,
    families: [corners(DOGIC, { inner: 'deep', layerNames: DOGIC_LAYERS })],
    jumbles: false,
    core: 0.9,
    colors: k === 1 ? TWELVE : TWENTY,
    colorOf: k === 0 ? (f) => Math.min(f, OPPOSITE[f]) : k === 1 ? byCorner : undefined,
    look: look(50, 0.042),
    scramble: { mix: 80 },
  })),
  {
    id: 'yuxin-20-axis-soccer-cube',
    name: 'YuXin 20-Axis Soccer Cube',
    meta: 'YuXin · 2025 · 90 mm',
    kind: 'Face-turning football',
    about: 'A football whose twenty hexagons turn. The cuts lie close to the hexagons, so the twelve pentagons come apart into stars.',
    solid: TRUNCATED,
    families: [faces([plane(0.882)])],
    jumbles: false,
    core: 0.95,
    colors: THIRTY_TWO,
    look: look(45, 0.027),
    scramble: { mix: 60 },
  },
  {
    id: 'mf8-eitans-star',
    name: "MF8 Eitan's Star",
    meta: 'Eitan Cher · MF8 2013 · 67 mm edge',
    kind: 'Face-turning icosahedron',
    about: 'A deep-cut icosahedron whose twenty faces turn. Besides thirds of a turn, a face can stop where the cuts of its neighbours line up, and the puzzle changes shape.',
    solid: ICOSAHEDRON,
    families: [faces([plane((Math.sqrt(5) - 1) / 2)])],
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(67 / EDGE, 0.024),
    scramble: { mix: 60, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'mf8-radiolarian',
    name: 'MF8 Radiolarian',
    meta: 'Jason Smith · MF8 2015 · 68 mm edge',
    kind: 'Face-turning icosahedron',
    about: 'Named after the skeletons of plankton. Its twenty faces turn, and every cut goes through the middles of the neighbouring faces.',
    solid: ICOSAHEDRON,
    families: [faces([plane(Math.sqrt(5) / 3)])],
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(68 / EDGE, 0.021),
    scramble: { mix: 60, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'mf8-oskars-icosaix',
    name: "MF8 Oskar's Icosaix",
    meta: 'Oskar van Deventer · MF8 2015 · 46 mm edge',
    kind: 'Face-turning icosahedron',
    about: 'Every face shows nine equal triangles. Its twenty faces turn, cut as deep as the Radiolarian; the corner pieces reach out over the sixty small pieces that make it jumble.',
    solid: ICOSAHEDRON,
    families: [faces([plane(Math.sqrt(5) / 3)])],
    // The corner pieces reach out to a third of every edge, over sixty small pieces that never show.
    overhang: { plane: R * (1 - (1 - 1 / Math.sqrt(5)) / 3), from: 0.94 },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(46 / EDGE, 0.03),
    scramble: { mix: 60, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'yuxin-petal-icosahedron',
    name: 'YuXin Petal Icosahedron',
    meta: 'Kevin Uhrik · YuXin 2025 · 67 mm edge',
    kind: 'Edge-turning icosahedron',
    about: 'Kevin Uhrik\'s Leaf Icosahedron. Its thirty edges turn on curved cuts that draw three petals on every face. Between half turns an edge can also stop where the cuts of its neighbours line up, and then the petals mix with the rest.',
    solid: ICOSAHEDRON,
    families: [edges([cone(0.9067, 0.5708)])],
    knob: { r: 0.03, at: R - 0.045 },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(67 / EDGE, 0.024),
    scramble: { mix: 80, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'yuxin-petal-icosahedron-ultimate',
    name: 'YuXin Petal Icosahedron Ultimate',
    meta: 'Kevin Uhrik · YuXin 2025 · 108 mm edge',
    kind: 'Edge-turning icosahedron',
    about: 'The Petal Icosahedron with every petal cut again where a jumbled neighbour would block it. An edge that stops part of the way no longer stands in the way of others.',
    solid: ICOSAHEDRON,
    families: [edges([cone(0.909, 0.5814)])],
    splits: [{ family: 0, layer: 0, angles: [Math.atan(2), -Math.atan(2)], shared: true }],
    knob: { r: 0.026, at: R - 0.03 },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(108 / EDGE, 0.018),
    scramble: { mix: 40, algorithms: PARTING, rounds: 30, parts: [1, 3], jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'shengshou-3-layer-helicopter-icosahedron',
    name: 'ShengShou 3-Layer Helicopter Icosahedron',
    meta: 'ShengShou · 52 mm edge',
    kind: 'Edge-turning icosahedron',
    about: 'The Helicopter Cube\'s idea on an icosahedron: all thirty edges turn, on curved cuts. A small ball sits on every corner. The real one is coloured plastic without stickers.',
    solid: ICOSAHEDRON,
    families: [edges([cone(0.8088, 0.4697)])],
    knob: { r: 0.06, at: R - 0.045, color: 0xa9d62f },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(52 / EDGE, 0.02),
    scramble: { mix: 80, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'shengshou-5-layer-helicopter-icosahedron',
    name: 'ShengShou 5-Layer Helicopter Icosahedron',
    meta: 'ShengShou · 52 mm edge',
    kind: 'Edge-turning icosahedron',
    about: 'The Helicopter Icosahedron with its petals cut again, so that an edge which stops part of the way no longer blocks its neighbours. The balls on the corners are white here and green on the 3-layer one.',
    solid: ICOSAHEDRON,
    families: [edges([cone(0.8424, 0.5009)])],
    splits: [{ family: 0, layer: 0, angles: [Math.atan(2), -Math.atan(2)], shared: true }],
    knob: { r: 0.06, at: R - 0.045, color: 0xf2f2ee },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(52 / EDGE, 0.02),
    scramble: { mix: 40, algorithms: PARTING, rounds: 30, parts: [1, 2], jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'aj-clover-icosahedron-12-color',
    name: 'AJ Clover Icosahedron',
    meta: 'A J Lu · 2022 · 62 mm edge',
    kind: 'Face-turning icosahedron',
    about: 'A J Lu\'s icosahedron with one ball-shaped cut round each face. The ball goes through the face\'s own corners and the middles of the neighbouring faces, which leaves three leaves on every face. Twelve colours, one round each corner.',
    solid: ICOSAHEDRON,
    families: [faces([CLOVER])],
    jumbles: true,
    core: 0.9,
    colors: TWELVE,
    colorOf: byCorner,
    look: look(62 / EDGE, 0.022),
    scramble: { mix: 60, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'xj-curvy-face-turning-rhombic-triacontahedron-plus',
    name: 'XJ Curvy Rhombic Triacontahedron Plus',
    meta: 'Kairis Wu · XJ 2026',
    kind: 'Face-turning rhombic triacontahedron',
    about: 'Thirty rhombic faces, each turning on a cone-shaped cut through its two sharp corners. The pieces are cut again where jumbling needs it, which is what the Plus in the name stands for.',
    solid: TRIACONTAHEDRON,
    families: [{ ...edges([cone(TRI, TRI_TIP)]), label: 'face', plural: 'faces' }],
    splits: [{ family: 0, layer: 0, angles: [Math.atan(2), -Math.atan(2)], cos: Math.cos(Math.PI / 5), shared: true }],
    jumbles: true,
    core: 0.9,
    colors: THIRTY_TWO,
    look: look(45, 0.02),
    scramble: { mix: 40, algorithms: ['UF3- UR3+ UF6+ UL3- UF UL3+ UF6- UR3- UF3+'], rounds: 30, parts: [1, 3], jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'verypuzzle-clover-icosahedron-d1',
    name: 'VeryPuzzle Clover Icosahedron D1',
    meta: 'Leslie Le · VeryPuzzle 2017 · 67 mm edge',
    kind: 'Disc- and corner-turning icosahedron',
    about: 'Two overlapping discs lie on every edge, sixty in all, and the twelve corners turn as well. The discs only turn between their stops, never by a fixed fraction, so every disc move is a jumbling move.',
    solid: ICOSAHEDRON,
    families: [
      { label: 'disc', plural: 'discs', axes: discs(FOOTBALL), cuts: [cone(0.2035, -0.2615)], order: 1 },
      corners([cone(0.26, 0)]),
    ],
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(67 / EDGE, 0.02),
    scramble: {
      mix: 36,
      algorithms: ['UR2+ UF- UL2- UF2- UL2+ UF2- UR2-', 'UF- UL2- UF2- UL2+ FU2- UF2- FU2+', 'UR- UF- UL+ UF3- UR+ UF- UL-', 'UR- UF2- FU2+ UF- FU2- UF2- UR+'],
      rounds: 30,
      jumble: 60,
      jumbleMin: 40,
      minFree: 3,
    },
    grid: 60,
  },
  {
    id: 'verypuzzle-classical-tuttminx',
    name: 'VeryPuzzle Classical Tuttminx',
    meta: 'Lee Tutt · VeryPuzzle · 23 mm edge',
    kind: 'Face-turning football',
    about: 'Lee Tutt\'s football: all twelve pentagons and twenty hexagons turn. A pentagon stops every 72 degrees, a hexagon every 120, because next to a hexagon pentagons and hexagons take turns.',
    solid: TRUNCATED,
    families: [{ ...corners([plane(0.9125)]), label: 'pentagon', plural: 'pentagons' }, { ...faces([plane(0.8742)]), axes: marked('h', F), label: 'hexagon', plural: 'hexagons' }],
    jumbles: false,
    core: 0.95,
    colors: THIRTY_TWO,
    look: look(23 / 0.4406, 0.02),
    scramble: { mix: 150 },
  },
  {
    id: 'verypuzzle-speed-tuttminx',
    name: 'VeryPuzzle Speed Tuttminx',
    meta: 'VeryPuzzle · 28 mm edge',
    kind: 'Face-turning football with hollow faces',
    about: 'A Tuttminx whose faces are hollowed out like shallow bowls, with curved cuts so that turns need not be lined up exactly.',
    solid: HOLLOW,
    families: [
      { ...corners([cone(0.3856, -0.2281)]), label: 'pentagon', plural: 'pentagons' },
      { ...faces([cone(0.4361, -0.207)]), axes: marked('h', F), label: 'hexagon', plural: 'hexagons' },
    ],
    jumbles: false,
    core: 0.87,
    colors: THIRTY_TWO,
    look: look(28 / 0.4406, 0.022),
    scramble: { mix: 150 },
  },
  {
    id: 'verypuzzle-wandering-tuttminx',
    name: 'VeryPuzzle Wandering Tuttminx',
    meta: 'VeryPuzzle',
    kind: 'Face-turning football with gears',
    about: 'A Tuttminx with a flower-shaped gear on every face and a peg on every corner. Turning a face carries its flower along and rolls the flowers round it one petal for every corner that passes. A flower also turns alone, as gF or ghUF.',
    solid: TRUNCATED,
    // Read off photo 7315-02 laid flat: 0.2 from a hexagon's middle, crossing the edges 0.05 beside theirs.
    families: [
      { ...corners([cone(1.291, 0.787)]), label: 'pentagon', plural: 'pentagons' },
      { ...faces([cone(1.232, 0.697)]), axes: marked('h', F), label: 'hexagon', plural: 'hexagons' },
    ],
    flowers: {
      sizes: [
        { hub: 0.05, knob: 0.048, height: 0.14, petal: 0.024, tip: 0.205, black: 0.212, pointed: false, label: 0.06 },
        { hub: 0.105, knob: 0.108, height: 0.165, petal: 0.034, tip: 0.24, black: 0.28, pointed: true, label: 0.072 },
      ],
      cap: { r: 0.089, stem: 0.043, height: 0.125, pins: 0.085 },
    },
    jumbles: false,
    core: 0.93,
    colors: THIRTY_TWO,
    look: look(50, 0.017),
    scramble: { mix: 220 },
  },
  {
    id: 'verypuzzle-lovebird',
    name: 'VeryPuzzle Lovebird',
    meta: 'VeryPuzzle · 60 corners',
    kind: 'Face-turning football, corners only',
    about: 'The Tuttminx with nothing but its sixty corners. On the hexagons they are shaped like birds in pairs, on the pentagons like claws. Only the corners have to be solved.',
    solid: TRUNCATED,
    // Balls through the gaps between the birds of photo 5649-01 (tools/icosa/lovebird_trace.py).
    families: [
      { ...corners([ball(0.9751, 0.5547)]), label: 'pentagon', plural: 'pentagons' },
      { ...faces([ball(0.8566, 0.6098)]), axes: marked('h', F), label: 'hexagon', plural: 'hexagons' },
    ],
    traced: { bird: BIRD, eye: EYE, claws: CLAWS, slit: { inner: 0.055, wide: 0.031 } },
    jumbles: false,
    core: 0.86,
    colors: THIRTY_TWO,
    look: look(50, 0.018),
    scramble: { mix: 150 },
  },
  {
    id: 'verypuzzle-void-tuttminx',
    name: 'VeryPuzzle Void Tuttminx',
    meta: 'Lee Tutt · VeryPuzzle 2015 · 150 mm',
    kind: 'Face-turning football without face centres',
    about: 'Lee Tutt\'s Tuttminx without the middles of its faces, so that one looks right through it. The turning parts slide on a round shell inside.',
    solid: TRUNCATED,
    families: [
      { ...corners([cone(0.6807, 0.3823)]), label: 'pentagon', plural: 'pentagons' },
      { ...faces([cone(0.347, -0.5019)]), axes: marked('h', F), label: 'hexagon', plural: 'hexagons' },
    ],
    open: { families: [0, 1], inner: 0.85 },
    jumbles: false,
    core: 0.9,
    colors: THIRTY_TWO,
    look: look(75 / 1.09, 0.013),
    scramble: { mix: 150 },
  },
  {
    id: 'verypuzzle-truncated-icosidodecahedron',
    name: 'VeryPuzzle Truncated Icosidodecahedron',
    meta: 'VeryPuzzle 2018 · 200 mm',
    kind: 'Face-turning truncated icosidodecahedron',
    about: 'Twelve decagons, twenty hexagons and thirty squares, and every one of the 62 faces turns: decagons by fifths, hexagons by thirds, squares by halves. The stars on the decagons are for gripping.',
    solid: TID,
    families: tidFamilies(coneAt(0.3192, 0.473), coneAt(0.502, 0.67), coneAt(0.261, 0.26)),
    // Read off the photo: tips at 0.53 of the way to the hexagons, hollows at 0.4.
    grip: { family: 0, tip: 0.25, notch: 0.16, height: 0.085, corner: 0.02 },
    jumbles: false,
    core: 0.93,
    colors: SIXTY_TWO,
    look: look(100 / TID_RADIUS, 0.01, { corner: 0.01, lift: 0.004, ridge: 0.012 }),
    scramble: { mix: 260 },
    grid: 30,
  },
  {
    id: 'verypuzzle-void-truncated-icosidodecahedron',
    name: 'VeryPuzzle Void Truncated Icosidodecahedron',
    meta: 'VeryPuzzle · 200 mm',
    kind: 'Face-turning truncated icosidodecahedron without face centres',
    about: 'The Truncated Icosidodecahedron without the middles of its decagons and hexagons. All 62 faces still turn.',
    solid: TID,
    families: tidFamilies(coneAt(0.3399, 0.3143), coneAt(0.5321, 0.5001), coneAt(0.2613, 0.2234)),
    open: { families: [0, 1], inner: 0.85, plain: [2] },
    jumbles: false,
    core: 0.9,
    colors: SIXTY_TWO,
    look: look(100 / TID_RADIUS, 0.01, { corner: 0.01, lift: 0.004, ridge: 0.012 }),
    scramble: { mix: 260 },
    grid: 30,
  },
  {
    id: 'zepuzzles-hexecontaminx',
    name: 'ZePuzzles Hexecontaminx',
    meta: 'Jacob Keener · ZePuzzles',
    kind: 'Corner-turning pentakis dodecahedron',
    about: 'Sixty triangles, five round each of twelve corners and six round each of twenty. All 32 corners turn, on curved cuts: the twelve by fifths, the twenty by thirds.',
    solid: HEXECONTAHEDRON,
    families: [
      { ...corners([cone(0.6058, 0.361)]), label: 'five-face corner', plural: 'five-face corners' },
      { ...faces([cone(0.807, 0.4029)]), axes: marked('h', F), label: 'six-face corner', plural: 'six-face corners' },
    ],
    jumbles: false,
    core: 0.86,
    colors: TWELVE,
    colorOf: (f) => SIXTY[f].beyond,
    look: look(50, 0.017),
    scramble: { mix: 150 },
  },
];

export const specOf = (id: string): PuzzleSpec => {
  const s = SPECS.find((q) => q.id === id);
  if (!s) throw new Error(`No puzzle "${id}"`);
  return s;
};
