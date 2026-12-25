/** The puzzles built on this engine. Cut depths, borders and sizes are fitted to photos; docs/icosa.md says how. */

import { type Vec3, dot } from '../puzzle/vec';
import { E, F, V, discs } from './frame';
import { type Solid, type Surface, solidOf } from './solid';
import type { Family, Look, PuzzleSpec } from './spec';

const plane = (h: number): Surface => ({ kind: 'plane', h });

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
export const THIRTY_TWO: readonly number[] = [...TWENTY, 0x17181c, 0x4a90e2, 0xffe08a, 0xa5d6a7, 0xff8a65, 0x6d4c9f, 0xdedede, 0x00a693, 0xb03a5b, 0xffb3c6, 0x3d5a40, 0x8d6e63];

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

/** Faces of the rhombic triacontahedron at distance 1; its corners lie on the 12 and the 20 axes. */
const TRIACONTAHEDRON: Solid = solidOf(E.map((e) => ({ n: e.a, d: 1 })));

/** The Triacontahedron Plus: a cone round the short way of a face through its two five-fold corners (photos: 1.08 to 1.10). */
const TRI = 1.09;
const TRI_TIP = 1 - Math.tan(Math.atan(2 / (1 + Math.sqrt(5)))) / Math.tan(TRI);
const cone = (w: number, t: number): Surface => ({ kind: 'cone', w, t });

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
    about: '',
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
    about: '',
    solid: ICOSAHEDRON,
    families: [edges([cone(0.909, 0.5814)])],
    splits: [{ family: 0, layer: 0, angles: [Math.atan(2), -Math.atan(2)], shared: true }],
    knob: { r: 0.026, at: R - 0.03 },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(108 / EDGE, 0.018),
    scramble: { mix: 80, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'shengshou-3-layer-helicopter-icosahedron',
    name: 'ShengShou 3-Layer Helicopter Icosahedron',
    meta: 'ShengShou · 52 mm edge',
    kind: 'Edge-turning icosahedron',
    about: '',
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
    about: '',
    solid: ICOSAHEDRON,
    families: [edges([cone(0.8424, 0.5009)])],
    splits: [{ family: 0, layer: 0, angles: [Math.atan(2), -Math.atan(2)], shared: true }],
    knob: { r: 0.06, at: R - 0.045, color: 0xf2f2ee },
    jumbles: true,
    core: 0.9,
    colors: TWENTY,
    look: look(52 / EDGE, 0.02),
    scramble: { mix: 80, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'aj-clover-icosahedron-12-color',
    name: 'AJ Clover Icosahedron',
    meta: 'A J Lu · 2022 · 62 mm edge',
    kind: 'Face-turning icosahedron',
    about: '',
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
    about: '',
    solid: TRIACONTAHEDRON,
    families: [{ ...edges([cone(TRI, TRI_TIP)]), label: 'face', plural: 'faces' }],
    splits: [{ family: 0, layer: 0, angles: [Math.atan(2), -Math.atan(2)], cos: Math.cos(Math.PI / 5), shared: true }],
    jumbles: true,
    core: 0.9,
    colors: THIRTY_TWO,
    look: look(45, 0.02),
    scramble: { mix: 80, jumble: 80, jumbleMin: 30, minFree: 3 },
  },
  {
    id: 'verypuzzle-clover-icosahedron-d1',
    name: 'VeryPuzzle Clover Icosahedron D1',
    meta: 'Leslie Le · VeryPuzzle 2017 · 67 mm edge',
    kind: 'Disc- and corner-turning icosahedron',
    about: '',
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
    about: '',
    solid: TRUNCATED,
    families: [{ ...corners([plane(0.9125)]), label: 'pentagon', plural: 'pentagons' }, { ...faces([plane(0.8742)]), label: 'hexagon', plural: 'hexagons' }],
    jumbles: false,
    core: 0.95,
    colors: THIRTY_TWO,
    look: look(23 / 0.4406, 0.02),
    scramble: { mix: 150 },
  },
];

export const specOf = (id: string): PuzzleSpec => {
  const s = SPECS.find((q) => q.id === id);
  if (!s) throw new Error(`No puzzle "${id}"`);
  return s;
};
