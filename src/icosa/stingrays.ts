/**
 * VeryPuzzle's Big Stingray with its two sisters, the Rhombic Triacontahedron F1 and the Icosahedron Chaotic: balls of
 * radius 1 with circles for cuts, like those in balls.ts. Angles are what the grooves have on the maker's photos, and
 * within half a degree of what the cards print (docs/big-stingrays.md).
 */

import { type Vec3, add, dot, normalize, scale } from '../puzzle/vec';
import { E, F, V } from './frame';
import { SIXTY_RAYS, THIRTY_TWO, TWELVE, TWENTY } from './colors';
import { type Solid, type Surface, ballOf } from './solid';
import type { Family, Look, PuzzleSpec } from './spec';

const circle = (degrees: number): Surface => ({ kind: 'cone', w: (degrees * Math.PI) / 180, t: 0 });
const near = (a: Vec3, b: Vec3, c: number) => dot(a, b) > c;
const through = (n: Vec3, p: Vec3) => ({ n, d: dot(n, p) });

/** Sixty kites, each from a corner axis to a face axis next to it: one ray lies on each. */
const RAYS: Solid = ballOf(V.flatMap((v) => F.filter((f) => near(f.a, v.a, 0.7)).map((f) => ({ n: normalize(add(v.a, f.a)), d: 1 }))));
/** The fields round the edge axes, with corners at the other two kinds, and those round the face axes and the corner axes. */
const RHOMBS: Solid = ballOf(E.map((e) => ({ n: e.a, d: 1 })));
const TRIANGLES: Solid = ballOf(F.map((f) => ({ n: f.a, d: 1 })));
const DODECAHEDRON: Solid = ballOf(V.map((v) => ({ n: v.a, d: 1 })));
/** Pentagons and triangles that meet at the edge axes. */
const PENTAGONS: Solid = ballOf([
  ...F.map((f) => through(f.a, E.find((e) => near(e.a, f.a, 0.9))!.a)),
  ...V.map((v) => through(v.a, E.find((e) => near(e.a, v.a, 0.8))!.a)),
]);

const look = (mm: number, border: number, more: Partial<Look> = {}): Look => ({ mm, border, corner: 0.012, plastic: 0x15161a, lift: 0.005, ridge: 0.02, ...more });
const marked = (mark: string, axes: Family['axes']) => axes.map((x) => ({ name: mark + x.name, a: x.a }));
const edges = (cut: number, more: Partial<Family> = {}): Family => ({ label: 'edge', plural: 'edges', axes: marked('e', E), cuts: [circle(cut)], order: 2, ...more });
const hexagons = (cut: number, more: Partial<Family> = {}): Family => ({ label: 'hexagon', plural: 'hexagons', axes: marked('h', F), cuts: [circle(cut)], order: 3, ...more });

// ---------------------------------------------------------------- Icosahedron Chaotic: whose cuts go on where two hexagons overlap

/** Eight hexagons at a cube's corners keep all three of theirs. The other twelve stand in pairs, and one of a pair keeps the shared one. */
const SQUARE = E.map((e) => e.a).filter((a) => Math.abs(dot(a, E[0].a)) < 1e-6 || near(a, E[0].a, 0.999));
const CUBE = F.map((f) => f.a).filter((a) => SQUARE.every((e) => Math.abs(Math.abs(dot(a, e)) - 1 / Math.sqrt(3)) < 1e-6));
const isCube = (a: Vec3) => CUBE.some((c) => near(c, a, 1 - 1e-6));
const OTHERS = F.map((f) => f.a).filter((a) => !isCube(a));
export const partnerOf = (a: Vec3): Vec3 => OTHERS.find((b) => near(a, b, 0.7) && !near(a, b, 0.99))!;
/** The hexagon in the middle of the maker's second photo: all three beside it lose to their partners too. The far side's pairs are a guess. */
const FRONT = CUBE[0];
const loses = (a: Vec3) => near(a, FRONT, 0.7) || near(a, scale(FRONT, -1), 0.7);
/** Of two hexagons side by side, does the first one's pattern go on? */
export const keeps = (a: Vec3, b: Vec3): boolean => {
  if (isCube(a) !== isCube(b)) return isCube(a);
  return !loses(a);
};

// ---------------------------------------------------------------- Icosahedron 77: which neighbour every heptagon is in line with

/** A field round each heptagon's axis; the hexagons lie where three of them meet. */
const HEPTAGONS: Solid = ballOf(OTHERS.map((n) => ({ n, d: 1 })));
/** The hexagon in the middle of the maker's third photo. The three heptagons beside it lead on the photos; those on the far side are a guess. */
const MIDDLE = CUBE[2];
/** The one of a pair that keeps the shared part is in line with the middle hexagon or the one opposite, and the other one with its partner. */
const leadsTo = (a: Vec3): Vec3 | undefined => [MIDDLE, scale(MIDDLE, -1)].find((c) => near(a, c, 0.7));
/** One circle for both kinds, so that their cuts are known to line up. */
const C27 = circle(27.3);
const linedUp = (a: Vec3): Vec3 => leadsTo(a) ?? partnerOf(a);

const KIND = 'Big Stingray';
const EDGE_STOP = Math.atan(2);
/** Parts pairs that only the extra cut parts, and ends in shape: found for the Rhombic Tuttminx F1 (balls.ts), whose edges these are. */
const LENS = 'eUR2- eUF- eRBR- eUR eRBR+ eUF+ eUR-';

export const STINGRAY_SPECS: readonly PuzzleSpec[] = [
  {
    id: 'verypuzzle-big-stingray',
    name: 'VeryPuzzle Big Stingray',
    meta: 'VeryPuzzle #81 (IRT V1.0) \u00b7 2020 \u00b7 195 mm',
    kind: KIND,
    about: 'A ball that turns about its twenty hexagons by thirds and its thirty edges by halves. Sixty rays in sixty colours swim on it, five round every black star, each cut into six stickers.',
    solid: RAYS,
    families: [hexagons(17.2), edges(15)],
    frames: { rim: 0, on: ([h, e]) => (h ? (e ? null : 'head') : 'ray') },
    jumbles: false,
    core: 0.86,
    colors: SIXTY_RAYS,
    look: look(97.5, 0.0155),
    scramble: { mix: 260 },
    grid: 48,
  },
  {
    id: 'verypuzzle-big-stingray-f1',
    name: 'VeryPuzzle Big Stingray F1',
    meta: 'VeryPuzzle #82 (IRT V1.0 F1) \u00b7 2020 \u00b7 195 mm',
    kind: KIND,
    about: 'The Big Stingray with two more cuts in every edge part, so that edges turn by quarters. Hexagons turn by thirds. It has thirty colours, one to a rhombus round each edge.',
    solid: RHOMBS,
    families: [hexagons(17.2), edges(15, { order: 4 })],
    splits: [{ family: 1, layer: 0, angles: [Math.PI / 2], of: 0 }],
    frames: { rim: 0.0155, on: ([h, e]) => (h + e ? null : 'rim') },
    jumbles: false,
    core: 0.86,
    colors: THIRTY_TWO.slice(0, 30),
    look: look(97.5, 0.0145),
    scramble: { mix: 320 },
    grid: 60,
  },
  {
    id: 'verypuzzle-big-stingray-f2',
    name: 'VeryPuzzle Big Stingray F2',
    meta: 'VeryPuzzle #83 (IRT V1.0 F2) \u00b7 2020 \u00b7 195 mm',
    kind: KIND,
    about: 'The Big Stingray with three more cuts in every hexagon part, so that hexagons turn by sixths. Edges turn by halves. It has twenty colours, one to a triangle round each hexagon.',
    solid: TRIANGLES,
    families: [hexagons(17.2, { order: 6 }), edges(15)],
    splits: [{ family: 0, layer: 0, angles: [Math.PI / 3], of: 1 }],
    frames: { rim: 0.0155, on: ([h, e]) => (h + e ? null : 'rim') },
    jumbles: false,
    core: 0.86,
    colors: TWENTY,
    look: look(97.5, 0.0145),
    scramble: { mix: 320 },
    grid: 60,
  },
  {
    id: 'verypuzzle-rhombic-triacontahedron-f1',
    name: 'VeryPuzzle Rhombic Triacontahedron F1',
    meta: 'VeryPuzzle #64 (RT5-F1) \u00b7 2019 \u00b7 145 mm',
    kind: 'Rhombic Triacontahedron',
    about: 'A ball that turns about its thirty edges only. An edge turns by half a turn and also stops after 63.4\u00b0, where the cuts of two edges beside it line up. Two more cuts wherever two edge parts overlap let turns through that would block without them.',
    solid: PENTAGONS,
    families: [edges(23.5)],
    splits: [{ family: 0, layer: 0, angles: [EDGE_STOP, -EDGE_STOP], shared: true }],
    frames: { rim: 0, on: () => null, spots: { at: E.map((e) => e.a), r: 0.078 } },
    jumbles: true,
    core: 0.86,
    colors: THIRTY_TWO,
    look: look(72.5, 0.0195),
    scramble: { mix: 60, algorithms: [LENS], rounds: 40, parts: [[2, 4]], jumble: 90, jumbleMin: 34, minFree: 3 },
    grid: 48,
  },
  {
    id: 'verypuzzle-icosahedron-chaotic',
    name: 'VeryPuzzle Icosahedron Chaotic',
    meta: 'VeryPuzzle #67 (I3-E1) \u00b7 2019 \u00b7 145 mm',
    kind: 'Icosahedron',
    about: 'A ball that turns about its twenty hexagons. Each is cut like a flower with six petals, but where two of them overlap only one can have its cuts. Every hexagon turns by thirds. It turns by a sixth only while all three overlaps beside it have its own cuts; the arrows point out of those. The pentagons with a cross never turn.',
    solid: DODECAHEDRON,
    families: [hexagons(27.35)],
    petals: {
      family: 0,
      order: 6,
      lined: (a) => F.map((f) => f.a).find((b) => near(a, b, 0.7) && !near(a, b, 0.99))!,
      owner: keeps,
      strict: true,
      hint: 'Every hexagon turns by 120\u00b0. With \u201cNext stop\u201d it turns by 60\u00b0, but only if every arrow beside it points away from it.',
    },
    frames: { rim: 0, on: ([h]) => (h === 0 ? 'cross' : h === 1 ? 'halves' : h === 3 ? 'arrow' : null), spots: { at: F.map((f) => f.a), r: 0.064 } },
    jumbles: true,
    core: 0.86,
    colors: TWELVE,
    look: look(72.5, 0.0195),
    scramble: { mix: 420 },
    stickers: 312,
    grid: 60,
  },
  {
    id: 'verypuzzle-icosahedron-77',
    name: 'VeryPuzzle Icosahedron 77',
    meta: 'VeryPuzzle #68 (I3-C1) \u00b7 2019 \u00b7 145 mm',
    kind: 'Icosahedron',
    about: 'A ball with an icosahedron\u2019s twenty axes. Twelve of them carry heptagons, cut in seven although only three neighbours lie round them, so a heptagon is in line with one neighbour at a time. The other eight are hexagons that turn by thirds, once all three heptagons beside them are in line.',
    solid: HEPTAGONS,
    families: [
      { label: 'heptagon', plural: 'heptagons', axes: marked('h', F.filter((f) => !isCube(f.a))), cuts: [C27], order: 7 },
      { label: 'hexagon', plural: 'hexagons', axes: marked('h', F.filter((f) => isCube(f.a))), cuts: [C27], order: 3 },
    ],
    splits: [{ family: 1, layer: 0, angles: [Math.PI / 3], of: 0 }],
    petals: {
      family: 0,
      order: 7,
      lined: linedUp,
      owner: (a) => !!leadsTo(a),
      whole: true,
      hint: 'A turn works only when the heptagons beside it are in line with it. \u201cNext stop\u201d turns a heptagon by 17.1\u00b0, to where the next neighbour lines up.',
    },
    frames: { rim: 0.031, on: ([seven, six]) => (six || !seven ? 'rim' : seven === 1 ? 'star' : null), spots: { at: CUBE, r: 0.075 } },
    jumbles: true,
    core: 0.86,
    colors: TWELVE,
    look: look(72.5, 0.0195),
    scramble: { mix: 200 },
    grid: 60,
  },
];
