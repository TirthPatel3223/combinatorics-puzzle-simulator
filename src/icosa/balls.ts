/**
 * VeryPuzzle's Rhombic Tuttminx and its relatives: six balls and the two-layer Tuttminx.
 *
 * On a ball every cut is a circle round its axis, so its size is one angle. The maker prints it on the puzzle's card
 * ("D23RT24": 23° at the five-fold axes, 24° at the edges); the angles here are those the grooves have on the photos,
 * at most half a degree off (docs/rhombic-tuttminx.md).
 */

import { type Vec3, cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { E, F, V } from './frame';
import { EIGHTY, THIRTY_TWO, TWELVE } from './colors';
import { type Solid, type Surface, ballOf, solidOf } from './solid';
import type { Family, Look, PuzzleSpec } from './spec';

/** A cut that meets the ball this many degrees from its axis. */
const circle = (degrees: number): Surface => ({ kind: 'cone', w: (degrees * Math.PI) / 180, t: 0 });
/** A neighbour's cut is back in line when an edge has turned by this much, the angle between two of the four edges round it. */
const EDGE_STOP = Math.atan(2);

const near = (a: Vec3, b: Vec3, c: number) => dot(a, b) > c;
/** Fields between points of the ball: the plane through three of them. */
const planeOf = (a: Vec3, b: Vec3, c: Vec3) => {
  const n = normalize(cross(sub(b, a), sub(c, a)));
  const d = dot(n, a);
  return d > 0 ? { n, d } : { n: scale(n, -1), d: -d };
};
const triangles = F.map((f) => {
  const [a, b, c] = E.filter((e) => near(e.a, f.a, 0.9)).map((e) => e.a);
  return planeOf(a, b, c);
});
/** Twenty triangles and twelve pentagons between the thirty edge axes. */
const PENTAGONS: Solid = ballOf([...triangles, ...V.map((v) => ({ n: v.a, d: dot(v.a, E.find((e) => near(e.a, v.a, 0.8))!.a) }))]);
/** The same with every pentagon in five: eighty fields. Five to a corner, in the order of the corners. */
const KITES: Solid = ballOf([
  ...triangles,
  ...V.flatMap((v) => {
    const round = E.filter((e) => near(e.a, v.a, 0.8)).map((e) => e.a);
    return round.flatMap((a, i) => round.slice(i + 1).flatMap((b) => (near(a, b, 0.8) ? [planeOf(v.a, a, b)] : [])));
  }),
]);
/** Twelve pentagons that meet at the twenty face axes. */
const DODECAHEDRON: Solid = ballOf(V.map((v) => ({ n: v.a, d: dot(v.a, F.find((f) => near(f.a, v.a, 0.7))!.a) })));

const look = (mm: number, border: number, more: Partial<Look> = {}): Look => ({ mm, border, corner: 0.014, plastic: 0x15161a, lift: 0.005, ridge: 0.02, ...more });

const pentagons = (cuts: readonly Surface[], more: Partial<Family> = {}): Family => ({ label: 'pentagon', plural: 'pentagons', axes: V, cuts, order: 5, ...more });
const marked = (mark: string, axes: Family['axes']) => axes.map((x) => ({ name: mark + x.name, a: x.a }));
const rhombs = (cuts: readonly Surface[], more: Partial<Family> = {}): Family => ({ label: 'edge', plural: 'edges', axes: marked('e', E), cuts, order: 2, ...more });
const hexagons = (cuts: readonly Surface[], more: Partial<Family> = {}): Family => ({ label: 'hexagon', plural: 'hexagons', axes: marked('h', F), cuts, order: 3, ...more });

/** The regular football with its hexagons at distance 1. */
const FOOTBALL: Solid = solidOf([...F.map((f) => ({ n: f.a, d: 1 })), ...V.map((v) => ({ n: v.a, d: 1.02653 }))]);

/** Six edges square to each other: every pentagon has one of them beside it. */
const SQUARE_EDGES: readonly Vec3[] = E.map((e) => e.a).filter((a) => [0, 1].includes(Math.round(Math.abs(dot(a, E[0].a)) * 1e6) / 1e6));

const [V23, E24] = [circle(23), circle(23.55)];
const TWO_LAYERS = ['Outer layer', 'Second layer'];
const about = {
  edge: 'An edge turns by half a turn, and it also stops after 63.4°, where the cuts of two edges beside it line up: from there on the ball jumbles.',
};
const KIND = 'Rhombic Tuttminx';
/** Parts two pairs that only the cut in the overlap of two edges parts, and ends in shape (tools/icosa/search.gen.ts). */
const LENS = 'eUR2- eUF- eRBR- eUR eRBR+ eUF+ eUR-';
const jumbling = { jumble: 90, jumbleMin: 34, minFree: 3 } as const;

export const BALL_SPECS: readonly PuzzleSpec[] = [
  {
    id: 'verypuzzle-rhombic-tuttminx',
    name: 'VeryPuzzle Rhombic Tuttminx',
    meta: 'VeryPuzzle #63 · 2019 · 145 mm',
    kind: KIND,
    about: `A ball that turns about its twelve pentagons and its thirty edges, in eighty colours: five to a pentagon and one to each triangle between them. ${about.edge}`,
    solid: KITES,
    families: [pentagons([V23]), rhombs([E24])],
    jumbles: true,
    core: 0.86,
    colors: EIGHTY,
    look: look(72.5, 0.0195),
    scramble: { mix: 120, ...jumbling },
  },
  {
    id: 'verypuzzle-rhombic-tuttminx-f1',
    name: 'VeryPuzzle Rhombic Tuttminx F1',
    meta: 'VeryPuzzle #65 · 2019 · 145 mm',
    kind: KIND,
    about: 'The Rhombic Tuttminx with two more cuts wherever two edge parts overlap. They lie where the neighbours\u2019 cuts come to rest after a turn of 63.4°, so turns that are blocked on the plain ball go through here.',
    solid: KITES,
    families: [pentagons([V23]), rhombs([E24])],
    splits: [{ family: 1, layer: 0, angles: [EDGE_STOP, -EDGE_STOP], shared: true }],
    jumbles: true,
    core: 0.86,
    colors: EIGHTY,
    look: look(72.5, 0.0195),
    scramble: { mix: 40, algorithms: [LENS, "eUF- eUR R2' eUF eUR R2 eUR eUF R2' eUR eUF+"], rounds: 64, parts: [[2, 3], [4, 5]], ...jumbling },
    grid: 40,
  },
  {
    id: 'verypuzzle-rhombic-tuttminx-f2',
    name: 'VeryPuzzle Rhombic Tuttminx F2',
    meta: 'VeryPuzzle #85 · 2020 · 145 mm',
    kind: KIND,
    about: 'A Rhombic Tuttminx with small pentagon parts and larger edge parts, in 32 colours. Wherever two edge parts overlap, one more cut lies where a neighbouring edge\u2019s cut comes to rest after a turn of 63.4°.',
    solid: PENTAGONS,
    families: [pentagons([circle(15.05)]), rhombs([circle(25.5)])],
    splits: [{ family: 1, layer: 0, angles: [EDGE_STOP, -EDGE_STOP], shared: true, of: 1 }],
    jumbles: true,
    core: 0.86,
    colors: THIRTY_TWO,
    look: look(72.5, 0.0195),
    scramble: { mix: 90, algorithms: [LENS], rounds: 30, parts: [[2, 6]], ...jumbling },
    grid: 60,
  },
  {
    id: 'verypuzzle-rhombic-tuttminx-66',
    name: 'VeryPuzzle Rhombic Tuttminx 66',
    meta: 'VeryPuzzle #71 · 2019 · 145 mm',
    kind: KIND,
    about: 'The Rhombic Tuttminx with every pentagon part cut into six instead of five. Only one of the five edges beside it can be in line with it at a time, and an edge turns only when both pentagons at its ends are in line with it.',
    solid: PENTAGONS,
    families: [pentagons([V23], { order: 6 }), rhombs([E24])],
    rings: { family: 0, cuts: 1, order: 6, lined: (a) => SQUARE_EDGES.reduce((x, y) => (dot(y, a) > dot(x, a) ? y : x)) },
    frames: {
      rim: 0.031,
      on: ([v, e], field) => (v ? (e ? null : 'star') : field < 20 ? (e < 3 ? 'rim' : null) : e < 2 ? 'rim' : null),
    },
    jumbles: true,
    core: 0.86,
    colors: THIRTY_TWO,
    look: look(72.5, 0.0195),
    scramble: { mix: 130 },
    grid: 48,
  },
  {
    id: 'verypuzzle-giga-rhombic-tuttminx',
    name: 'VeryPuzzle Giga Rhombic Tuttminx',
    meta: 'VeryPuzzle #75 · 2020 · 200 mm',
    kind: KIND,
    about: `The Rhombic Tuttminx with two layers at every pentagon and every edge. ${about.edge}`,
    solid: PENTAGONS,
    families: [
      pentagons([circle(19), circle(24.05)], { inner: 'band', layerNames: TWO_LAYERS }),
      rhombs([circle(22.75), circle(26.75)], { inner: 'band' }),
    ],
    frames: {
      rim: 0.026,
      // Within pentagons, what lies wholly inside or outside of an edge part, and in one of them at the most.
      on: ([, , e, deep], field) => (field >= 20 && e === deep && e < 2 ? 'rim' : null),
    },
    jumbles: true,
    core: 0.86,
    colors: THIRTY_TWO,
    look: look(100, 0.0122, { corner: 0.009 }),
    scramble: { mix: 260, jumble: 90, jumbleMin: 34, minFree: 3 },
    grid: 60,
  },
  {
    id: 'verypuzzle-tuttminx-f2',
    name: 'VeryPuzzle Tuttminx F2',
    meta: 'VeryPuzzle #89 · 2020 · 145 mm',
    kind: 'Tuttminx',
    about: 'A round Tuttminx in twelve colours whose hexagons also turn by a sixth. They carry the cuts of the pentagons a second time, turned by 60°, so the pentagons beside a hexagon still turn when it stops half-way.',
    solid: DODECAHEDRON,
    families: [pentagons([circle(27.55)]), hexagons([circle(26.65)])],
    splits: [{ family: 1, layer: 0, angles: [Math.PI / 3], of: 0 }],
    jumbles: true,
    core: 0.86,
    colors: TWELVE,
    look: look(72.5, 0.0195),
    scramble: { mix: 90, algorithms: ["hUF- U2' hUF' U2 hUF U2' hUF+", "hUF- U2' F2' hUF' U2 F2 hUF' U2' hUF-"], rounds: 28, parts: [[1, 2], [1, 3], [5, 6]], ...jumbling },
    grid: 60,
  },
  {
    id: 'verypuzzle-gigatuttminx',
    name: 'Rayminx (Gigatuttminx)',
    meta: 'Ray Bruner · VeryPuzzle #61 · 2019 · 210 mm',
    kind: 'Tuttminx',
    about: 'The Tuttminx with two layers to a face. Ray Bruner built the first one in 2013. Pentagons turn by fifths and hexagons by thirds, in both layers.',
    solid: FOOTBALL,
    families: [
      pentagons([circle(24.05), circle(28.6)], { inner: 'band', layerNames: TWO_LAYERS }),
      hexagons([circle(28.05), circle(32.2)], { inner: 'band' }),
    ],
    jumbles: false,
    core: 0.82,
    colors: THIRTY_TWO,
    look: look(95, 0.0157, { corner: 0.011, ridge: 0.012 }),
    scramble: { mix: 300 },
    grid: 48,
  },
];
