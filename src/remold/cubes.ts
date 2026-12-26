/** The 34 Skewb, Dino and other cubes, part one: those whose layers are always free. Measurements are in config.ts. */

import { type Vec3, dot, length, normalize, scale, sub } from '../puzzle/vec';
import { FIT } from './config';
import { BOX_VIEWS, CUBE, D, O, X, Y, Z, look, neg, rotvec, skewb, solid } from './frames';
import { BARE, type Face, type Grip, type Look, type Side, type Site, type Spec } from './spec';
import { type Profile, type Surf, ball, cylinder, lathe, plane, spin } from './surface';

export type Rest = Omit<Spec, 'id'>;

const BLACK = '#15161a';
export const TILES: Look = { plastic: BLACK, border: 0.05, corner: 0.05, round: 0.03 };
/** Coloured plastic without stickers. */
export const bare = (round: number, gap = 0.004, plastic = '#23252a'): Look => ({ plastic, border: 0, corner: 0, round, gap, paint: true });

/** Colours of the faces R, L, U, D, F, B. */
export const SIX = [0, 1, 2, 3, 4, 5];
const RED = '#d8232a';
const ORANGE = '#f5791f';
const WHITE = '#f4f5f6';
const YELLOW = '#f4d81f';
const GREEN = '#1f9d4a';
const BLUE = '#2358c8';
/** Yellow on top, red in front, blue on the right, and so on: the usual six, held as the photos show them. */
export const HUES = { red: RED, orange: ORANGE, white: WHITE, yellow: YELLOW, green: GREEN, blue: BLUE };

const S3 = Math.sqrt(1 / 3);
/** The eight corners. The first four are every other one: they are the ends of the four lines a Skewb turns about. */
export const EIGHT = ['UFR', 'UBL', 'DFL', 'DBR', 'UFL', 'UBR', 'DFR', 'DBL'] as const;
export const at = (name: string): Vec3 => [name.includes('R') ? 1 : name.includes('L') ? -1 : 0, name.includes('U') ? 1 : name.includes('D') ? -1 : 0, name.includes('F') ? 1 : name.includes('B') ? -1 : 0];
export const axisOf = (name: string): Vec3 => normalize(at(name));

export const CORNER_LEGEND = 'A corner’s name turns the layer round it.';

/** Layers round corners: beyond the cut, or inside it if it is a ball. */
export function corners(names: readonly string[], cut: (axis: Vec3, name: string) => Surf, group = 'Corners', prefix = ''): { cuts: Surf[]; grips: Grip[] } {
  const cuts = names.map((n) => cut(axisOf(n), n));
  const grips = names.map((n, i): Grip => ({ name: prefix + n, label: `the ${n} corner`, group, axis: axisOf(n), region: [[cuts[i], cuts[i].kind === 'ball' ? -1 : 1]], degrees: 120 }));
  grips.sort((a, b) => Number(b.name.includes('U')) - Number(a.name.includes('U')));
  return { cuts, grips };
}

/** Half section of a layer round a corner, from points on the face z = 1 seen from it: x and y towards the corner. */
export const onCube = (points: ReadonlyArray<readonly [number, number]>): [number, number][] =>
  points.map(([x, y]) => {
    const h = (x + y + 1) * S3;
    return [Math.sqrt(Math.max(0, x * x + y * y + 1 - h * h)), h];
  });
/** Closes the half section of a layer: flat inside at the height of its first point. Its last points should lie well outside the cube. */
export const closed = (points: readonly [number, number][]): Profile => {
  const [, h] = points[points.length - 1];
  return [[0, points[0][1]], ...points, [6, h], [6, 9], [0, 9]];
};
/** Points between two, small steps first. */
const run = (a: readonly [number, number], b: readonly [number, number], n: number, power = 1): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) ** power;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });

const FACE_VIEW = { dir: Z, up: Y };
const CUBE_VIEWS: Spec['views'] = { corner: { dir: look(40, 30), up: Y }, face: FACE_VIEW, edge: BOX_VIEWS.edge };

const base = { lead: [] as string[], views: CUBE_VIEWS };

// --------------------------------------------------------------------------------------------------------------- Skewbs

const skewbRest = { ...base, kind: 'Skewb', scramble: 14, example: "UFR DFL' UBL", legend: 'A corner’s name turns the half of the puzzle round it.' };

const qiyiSkewb = (): Rest => ({
  ...skewbRest, ...skewb(),
  name: 'QiYi Skewb',
  meta: 'QiYi · MoFangGe',
  about: 'The Skewb as it is used in competitions. Four cuts run through the middle of the cube, each square to a line between two opposite corners. Every turn moves half of the puzzle by a third: four of the eight corners and three of the six centres.',
  body: solid(CUBE, SIX),
  colors: [RED, '#f07c1f', WHITE, YELLOW, '#1fb53a', BLUE],
  look: { ...TILES, border: FIT.qiyiSkewb.border, corner: 0.05, round: 0.045 },
});

/** Stickers that are only outlines, on clear dark plastic. */
const OUTLINE = '#2b2422';

const dimensionSkewb = (): Rest => ({
  ...skewbRest, ...skewb(),
  name: 'QiYi Dimension Skewb',
  meta: 'QiYi · outlines instead of stickers',
  about: 'A Skewb of clear black plastic with coloured outlines let into its faces instead of stickers. It turns and is solved like any Skewb.',
  body: solid(CUBE, SIX),
  colors: ['#27b5d8', '#8fc31f', '#f39a1e', '#e9e23a', '#eceae4', '#d8344a'],
  look: { ...TILES, plastic: OUTLINE, border: FIT.dimensionSkewb.border, corner: 0.03, round: 0.04, outline: FIT.dimensionSkewb.line,
    // The frames in the centres lie further in than those in the corners.
    trim: (p, _, least) => (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) < 2 ? least - FIT.dimensionSkewb.more : least) },
});

/** The four lines of a Skewb with several cuts on each: heights along the line from its far to its near end, all turned as layers. */
function multi(heights: readonly number[], names: (rank: number, line: string, far: string) => { name: string; label: string; group: string; from: string }): { cuts: Surf[]; grips: Grip[] } {
  const lines = ['UFR', 'UBL', 'DFL', 'DBR'];
  const far: Readonly<Record<string, string>> = { UFR: 'DBL', UBL: 'DFR', DFL: 'UBR', DBR: 'UFL' };
  const cuts: Surf[] = [];
  const grips: Grip[] = [];
  for (const line of lines) {
    const own = heights.map((h) => plane(axisOf(line), h));
    cuts.push(...own);
    for (let rank = 0; rank <= heights.length; rank++) {
      const region: [Surf, Side][] = [];
      if (rank > 0) region.push([own[rank - 1], 1]);
      if (rank < heights.length) region.push([own[rank], -1]);
      const { from, ...rest } = names(rank, line, far[line]);
      grips.push({ ...rest, axis: axisOf(from), region, degrees: 120, rank: rank === 0 || rank === heights.length ? 1 : 0 });
    }
  }
  const order = [...new Set(grips.map((g) => g.group))].sort((a, b) => a.length - b.length);
  grips.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  return { cuts, grips };
}

const masterSkewb = (): Rest => {
  const d = FIT.masterSkewb.cut * S3;
  return {
    ...base,
    kind: 'Master Skewb',
    ...multi([-d, d], (rank, line, far) =>
      rank === 1 ? { name: `2${line}`, label: `the slice under ${line}`, group: 'Slices', from: line } : rank === 2 ? { name: line, label: `the ${line} corner`, group: 'Corners', from: line } : { name: far, label: `the ${far} corner`, group: 'Corners', from: far }),
    name: 'LanLan Master Skewb',
    meta: 'LanLan',
    about: 'A Skewb with two cuts square to every line between opposite corners instead of one, so that each line has two corner layers and a slice between them. Eight corners, twelve edges, six centres and twenty-four pieces beside the centres.',
    body: solid(CUBE, SIX),
    colors: [BLUE, GREEN, YELLOW, WHITE, '#f0662a', RED],
    look: { ...TILES, border: FIT.masterSkewb.border, corner: 0.035 },
    hollow: (sides) => sides.every((s, i) => (i % 2 ? s < 0 : s > 0)),
    scramble: 40,
    example: "UFR DFL' 2UBL",
    legend: '<code>UFR</code> turns the layer round that corner, <code>2UFR</code> the slice under it.',
  };
};

const dinoSkewb = (): Rest => {
  const { cut, dino } = FIT.dinoSkewb;
  return {
    ...base,
    kind: 'Dino Skewb',
    ...multi([-dino * S3, cut * S3], (rank, line, far) =>
      rank === 1 ? { name: `2${line}`, label: `the slice under ${line}`, group: 'Slices', from: line } : rank === 2 ? { name: line, label: `the ${line} corner`, group: 'Corners', from: line } : { name: far, label: `the ${far} corner`, group: 'Corners', from: far }),
    name: 'DaYan Dino Skewb',
    meta: 'DaYan · Four Cube',
    about: 'Also called the Four Cube: half Master Skewb, half Dino Cube. Four of the corners turn deep layers like a Master Skewb’s, the four between them shallow ones like a Dino Cube’s, whose cuts run through three corners of the cube.',
    body: solid(CUBE, SIX),
    colors: [BLUE, GREEN, WHITE, YELLOW, RED, ORANGE],
    look: { ...TILES, border: FIT.dinoSkewb.border, corner: 0.03, round: 0.022 },
    hollow: (sides) => sides.every((s, i) => (i % 2 ? s < 0 : s > 0)),
    scramble: 40,
    example: "UFR UFL' 2UBL",
    legend: '<code>UFR</code> turns the layer round that corner, <code>2UFR</code> the slice under it.',
  };
};

const masterF = (): Rest => {
  const { tip, cut, border } = FIT.masterF;
  const layers = multi([-tip * S3, -cut * S3, cut * S3, tip * S3], (rank, line, far) =>
    rank === 4 ? { name: line, label: `the ${line} corner`, group: 'Corners', from: line }
    : rank === 3 ? { name: `2${line}`, label: `the second layer under ${line}`, group: 'Layers', from: line }
    : rank === 2 ? { name: `3${line}`, label: `the middle slice under ${line}`, group: 'Middle slices', from: line }
    : rank === 1 ? { name: `2${far}`, label: `the layer round ${far}`, group: 'Layers', from: far }
    : { name: far, label: `the ${far} corner`, group: 'Corners', from: far });
  // The tips at the far ends do not turn by themselves: they go with the layer under them.
  const ends = EIGHT.slice(4) as readonly string[];
  const grips = layers.grips.flatMap((g) => (ends.includes(g.name) ? [] : ends.includes(g.name.slice(1)) && g.name[0] === '2' ? [{ ...g, region: g.region.filter(([, side]) => side < 0), rank: 1 }] : [g]));
  return {
    ...base,
    cuts: layers.cuts,
    grips,
    kind: 'Master Skewb',
    name: 'DaYan Master F Skewb',
    meta: 'DaYan · 4-Axis 5-Rank Cube',
    about: 'The 4-Axis 5-Rank Cube: four cuts on each of the four lines between opposite corners. Four layers of each line turn. The small tips of every other corner turn by themselves, those of the four corners between them are fixed to the layer under them.',
    body: solid(CUBE, SIX),
    colors: [GREEN, BLUE, WHITE, YELLOW, '#f0662a', RED],
    look: { ...TILES, border, corner: 0.03, round: 0.022 },
    hollow: (sides) => [0, 1, 2, 3].every((i) => sides[4 * i + 1] > 0 && sides[4 * i + 2] < 0),
    scramble: 60,
    example: "UFR 2DFL' 3UBL",
    legend: '<code>UFR</code> turns a tip, <code>2UFR</code> the layer under it, <code>3UFR</code> the slice in the middle; <code>2UFL</code> turns the layer round the UFL corner with its tip.',
  };
};

/** A Skewb inside other solids. */
const xSkewb = (): Rest => {
  const { off, border } = FIT.xSkewb;
  return {
    ...skewbRest, ...skewb(rotvec([0, 0, 45 * D]), -off * S3),
    name: 'LanLan X-Skewb',
    meta: 'LanLan · changes shape',
    about: 'A Skewb turned by 45° in a cube, with its four cuts moved off the middle so that they run through the cube’s corners: four of the sides show an X, the front three upright bars and the back three level ones. Corners and centres of the Skewb look alike here, and every turn changes the shape.',
    body: solid(CUBE, SIX),
    // The small tetrahedron between the cuts never shows.
    hollow: (sides) => sides.every((x) => x > 0),
    colors: ['#3aa95c', BLUE, '#f58a3c', RED, '#f2e01f', WHITE],
    look: { ...TILES, border, corner: 0.05 },
  };
};

const gridSkewb = (): Rest => {
  const { x, y, z, border } = FIT.gridSkewb;
  return {
    ...skewbRest, ...skewb(rotvec([0, 0, 45 * D])),
    name: 'LanLan Grid Skewb',
    meta: 'LanLan · changes shape',
    about: 'A Skewb turned by 45° in a flat box. Its cuts divide the two large sides into nine squares, so that it looks like a 3x3x2 until it is turned: then it falls apart into slopes and points. The narrow sides show an X between two corners.',
    body: [[X, x], [neg(X), x], [Y, y], [neg(Y), y], [Z, z], [neg(Z), z]].map(([n, d], i): Face => ({ s: plane(n as Vec3, d as number), color: i })),
    colors: ['#3aa95c', BLUE, '#f58a3c', RED, '#f2e01f', WHITE],
    look: { ...TILES, border, corner: 0.05 },
  };
};

/** The faces of a cube squashed along the line to its UFR corner, at distance d from the middle. */
const squashed = (k: number, d: number): Vec3[] => CUBE.map((n) => {
  const s = n[0] + n[1] + n[2];
  return scale([n[0] + k * s, n[1] + k * s, n[2] + k * s], 1 / d);
});
/** A face through the points p with n·p = 1. */
const facing = (n: Vec3, color: number): Face => ({ s: plane(n, 1 / length(n)), color });

const DOWN_THE_AXIS: Spec['views'] = { corner: { dir: axisOf('UFR'), up: normalize([-1, 2, -1]) }, face: FACE_VIEW, edge: { dir: look(62, 12), up: Y } };

const squished = (): Rest => {
  const { squash, border } = FIT.squished;
  return {
    ...skewbRest, ...skewb(),
    name: 'LanLan Squished Skewb',
    meta: 'LanLan · changes shape',
    about: 'A Skewb in a cube that was squashed along the line between two opposite corners, about 12 cm across. Seen along that line it still looks like a cube in the usual drawing. Turns about it keep the shape, all others break it up into wings and points.',
    body: squashed(squash, 1).map(facing),
    colors: ['#2358d8', '#35a853', '#f2e81f', WHITE, '#f5622a', RED],
    look: { ...TILES, border, corner: 0.05 },
    views: DOWN_THE_AXIS,
  };
};

const SKEWB_CENTRE = (sides: readonly Side[]): boolean => {
  // A corner lies on the side of its own cut and beyond it all three others lie the other way, or the reverse.
  const n = sides.filter((s) => s > 0).length;
  return n === 2;
};

const nested = (): Rest => {
  const { squash, inner, border } = FIT.nested;
  const outer = squashed(squash, 1).map(facing);
  return {
    ...skewbRest, ...skewb(),
    name: 'LanLan Skewb Nested Cube',
    meta: 'LanLan · changes shape',
    about: 'The LanLan Squished Skewb and a plain Skewb in one: the six centres are large plates cut from a squashed cube, the eight corners belong to a small cube in the middle. The plates show which way round they stand, so the centres must be turned the right way too.',
    body: [...outer, ...solid(CUBE, SIX, O, inner)],
    parts: (sides) => (SKEWB_CENTRE(sides) ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11]),
    colors: ['#2358d8', '#35a853', '#f2e81f', WHITE, '#f5622a', RED],
    look: { ...TILES, border, corner: 0.05 },
    views: DOWN_THE_AXIS,
  };
};

/** The twelve edges of the cube, and on the Phoenix Eyes the colour of the panels that face them: the same on opposite edges. */
const EDGES = ['UF', 'DB', 'DF', 'UB', 'FL', 'BR', 'FR', 'BL', 'UR', 'DL', 'DR', 'UL'];

const phoenix = (): Rest => {
  const { slope, reach, lean, border, more, rise } = FIT.phoenix;
  const all = EIGHT.map(at);
  // On each face, a triangle rises from the centre's edge to the corner's panels.
  const eyes = CUBE.flatMap((n, f) => all.flatMap((c, k) => {
    if (dot(c, n) < 0) return [];
    const flat = sub(c, n);
    return [{ f, k, s: sub(n, scale(flat, slope)) }];
  }));
  const panelColor = [5, 3, 1, 6, 0, 7];
  const slopes = eyes.map(({ f, s }): Face => ({ s: plane(s, (1 - slope) / length(s)), color: f }));
  // At its end every corner has three panels more, each square to the plane between two faces.
  const ends = all.flatMap((c, k) => [0, 1, 2].map((a) => ({ k, a, c })));
  const panels = ends.map(({ k, a, c }): Face => {
    const n = c.map((x, i) => (i === a ? lean * x : x)) as unknown as Vec3;
    return { s: plane(n, reach / length(n)), color: panelColor[EDGES.findIndex((e) => dot(at(e), all[k]) > 1.5 && at(e)[a] === 0) >> 1] };
  });
  return {
    ...skewbRest, ...skewb(),
    name: 'LanLan Phoenix Eyes Skewb',
    meta: 'LanLan · Skewb PE',
    about: 'A Skewb whose corners grow far out of the cube. Each corner carries a sloping triangle on each of its faces and three more panels at its end, coloured by the edge of the cube they look over. It keeps its shape and is solved like a Skewb whose corners show more.',
    body: [...solid(CUBE, SIX), ...slopes, ...panels],
    parts: (sides) => {
      if (SKEWB_CENTRE(sides)) return [0, 1, 2, 3, 4, 5];
      const k = cornerIn(sides);
      return [...eyes.flatMap((e, i) => (e.k === k ? [6 + i] : [])), ...ends.flatMap((e, i) => (e.k === k ? [6 + eyes.length + i] : []))];
    },
    colors: ['#f0641e', '#c8202c', '#1f4fd0', '#1f8a3f', '#f0e01f', WHITE, '#f0e01f', '#1f4fd0'],
    look: { ...TILES, border, corner: 0.06, round: 0.05, trim: (p, site, least) => {
      if (site.face < 6) return least - more;
      if (site.face >= 6 + eyes.length) return least;
      // The slopes leave the cut at a small angle: here the distance along the slope counts.
      const { f } = eyes[site.face - 6];
      const run = Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) - Math.abs(dot(p, CUBE[f])) - 1;
      return Math.min(least, run * Math.sqrt(0.5 + slope * slope)) - rise;
    } },
  };
};
/** The corner, as numbered in EIGHT, that a Skewb's cell holds. */
function cornerIn(sides: readonly Side[]): number {
  const lines = [0, 1, 2, 3].map((i) => axisOf(EIGHT[i]));
  return EIGHT.findIndex((n) => lines.every((a, i) => dot(at(n), a) * sides[i] > 0));
}

/** Three of the four lines between opposite corners, both ways: all but the one from DBL to UFR. */
const RHOMB = ['UBR', 'DFL', 'UFL', 'DBR', 'DFR', 'UBL'];

const curvyRhombohedron = (): Rest => {
  const { r, border } = FIT.rhombohedron;
  return {
    ...skewbRest, ...skewb(),
    name: 'LanLan Skewb Curvy Rhombohedron',
    meta: 'LanLan · changes shape',
    about: 'A Skewb in a rhombohedron, a cube pulled along the line between two opposite corners, with puffed-up faces. Turns about that line keep the shape, all others change it.',
    // Each face is square to a line that a layer turns about, and part of a ball that touches the flat face in the middle.
    body: RHOMB.map((n, i): Face => ({ s: ball(scale(axisOf(n), 1 - r), r), color: i })),
    colors: ['#1f8a4a', '#5a2a86', YELLOW, WHITE, '#b8232c', BLUE],
    look: { ...TILES, border, rim: 0.03, corner: 0.05, round: 0.04, ridge: 0.09 },
    views: { corner: { dir: look(30, 30), up: Y }, face: { dir: axisOf('UFR'), up: normalize([-1, 2, -1]) }, edge: { dir: look(-45, 0), up: Y } },
  };
};

// ------------------------------------------------------------------------------------------------- Dino, Redi and Ivy

const dinoRest = { ...base, kind: 'Dino Cube', scramble: 30, example: "UFR UFL' DFR", legend: CORNER_LEGEND };
const dinoCuts = () => corners(EIGHT, (a) => plane(a, S3));
/** On a Dino Cube a piece lies in two neighbouring corners' layers. What lies in one alone, or in none, is inside. */
const layersOf = (sides: readonly Side[], inside: Side = 1) => sides.slice(0, 8).filter((s) => s === inside).length;

const mf8Dino = (): Rest => ({
  ...dinoRest, ...dinoCuts(),
  name: 'mf8 Dino Cube',
  meta: 'mf8',
  about: 'Eight cuts, each through three corners of the cube. Every corner turns by a third and takes the three edges round it along; there are only these twelve edge pieces.',
  body: solid(CUBE, SIX),
  colors: ['#1fa08a', '#2a4fae', '#f2e01f', WHITE, '#c8323c', '#f5711f'],
  look: { ...TILES, border: FIT.mf8Dino.border, corner: 0.05, round: 0.025 },
});

const flatDino = (): Rest => ({
  ...dinoRest, ...dinoCuts(),
  name: "Calvin's Flat Dino Cube",
  meta: "Calvin's Puzzle · coloured plastic",
  about: 'A Dino Cube of coloured plastic with flat faces: twelve edges and nothing else to be seen. Each turn takes the three edges round a corner on by one.',
  body: solid(CUBE, SIX),
  colors: ['#1f4fa8', GREEN, '#f28a1e', '#d8232a', WHITE, '#f2e01f'],
  look: bare(0.012, 0.005),
});

const pillowDino = (hole: boolean): Rest => {
  const { r, border, hole: w, ring } = hole ? FIT.voidDino : { ...FIT.pillowDino, hole: 0, ring: 0 };
  // The puffed-up cube's corners lie at k(1, 1, 1). The cuts are turned about the corners' lines from the diagonals of the
  // faces, each an arc from one corner over the middle to another, so that the cuts of two corners meet there exactly.
  const k = (1 - r + Math.sqrt((r - 1) ** 2 + 3 * (2 * r - 1))) / 3;
  const arc = Array.from({ length: 13 }, (_, i): [number, number] => {
    const t = (k * i) / 12;
    const z = 1 - r + Math.sqrt(r * r - 2 * t * t);
    return [Math.sqrt(2 * t * t + (2 * z * z) / 3), z * S3];
  });
  return {
    ...dinoRest, ...corners(EIGHT, (a) => lathe(a, arc)),
    name: hole ? 'Evgeniy Void Pillowed Dino II' : 'Evgeniy Pillow Dino I',
    meta: "Evgeniy Grigoriev · Calvin's Puzzle",
    about: hole
      ? 'A Dino Cube with puffed-up faces and a hollow middle: the twelve edges are cut off before they meet, and a hole stands in the middle of every face. It turns like any Dino Cube.'
      : 'A Dino Cube with puffed-up faces, each part of a large ball. Twelve edges, turned three at a time about the eight corners.',
    body: CUBE.map((n, i): Face => ({ s: ball(scale(n, 1 - r), r), color: i })),
    ...(hole ? { notches: CUBE.map((n) => squareHole(n, w)) } : {}),
    colors: ['#1fa04a', '#2f8fd8', '#f5782a', RED, '#f2dc1f', WHITE],
    look: { plastic: hole ? '#c9b26a' : '#1a1b1f', border, corner: 0.04, rim: 0.02, round: 0.03, ridge: 0.05, ...(hole ? { trim: (p: Vec3, site: Site, room: number) => Math.min(room, length(sub(p, scale(CUBE[site.face], dot(p, CUBE[site.face])))) - ring) } : {}) },
    core: hole ? { r: 0.34, color: '#3a3428' } : undefined,
  } as Rest;
};
/** A square shaft into a face, its corners on the cuts. */
const squareHole = (n: Vec3, w: number): Face[] => CUBE.flatMap((m): Face[] => (Math.abs(dot(m, n)) > 0.5 ? [] : [{ s: plane(neg(m), -w), color: BARE }])).concat([{ s: plane(n, 0.5), color: BARE }]);

/** The colour on a barrel of four colours: a column over a corner of the cube, the upper edge to its right and the lower to its left. */
const spiral = ({ at: p }: Pick<Site, 'at'>): number => {
  const quarter = Math.atan2(p[0], p[2]) / (Math.PI / 2);
  const isCorner = Math.abs(quarter - Math.floor(quarter) - 0.5) < 0.27;
  const k = isCorner ? Math.floor(quarter) : Math.round(quarter) + (p[1] > 0 ? -1 : 0);
  return ((k % 4) + 4) % 4;
};

const dinoCylinder = (): Rest => {
  const { r, half, border } = FIT.dinoCylinder;
  return {
    ...dinoRest, ...dinoCuts(),
    name: 'mf8 + SMAZ Dino Cylinder',
    meta: 'mf8 · SMAZ · changes shape',
    about: 'A Dino Cube cut down to a cylinder. Its eight corners come to light as small triangles above and below the lens-shaped upright edges. Each colour of the side winds down in steps: an upper edge, the lens under its left end, and the lower edge beside it. It changes shape with every turn.',
    body: [{ s: cylinder(O, Y, r), color: 0 }, { s: plane(Y, half), color: 4 }, { s: plane(neg(Y), half), color: 5 }],
    tint: ({ face, at: p }) => (face ? 3 + face : spiral({ at: p })),
    colors: ['#f06a1e', GREEN, RED, '#2457b5', WHITE, YELLOW],
    look: { ...TILES, border, corner: 0.05, round: 0.025, ridge: 0.05 },
    views: { corner: { dir: look(45, 28), up: Y }, face: { dir: look(45, 0), up: Y }, edge: { dir: look(0, 0), up: Y } },
  };
};

const rediOutline = (a: number, hub: number): Profile => {
  // From near the middle of the face along the diagonal, then along the corner's square.
  const start = run([-hub, hub], [-a, a], 6);
  return closed(onCube([...start, ...run([-a, a], [-a, 1.8], 18).slice(1)]));
};
const redi = (body: Pick<Rest, 'body' | 'tint' | 'look' | 'colors' | 'views' | 'name' | 'meta' | 'about'> & Partial<Rest>, outline: Profile): Rest => ({
  ...base, ...corners(EIGHT, (v) => spin(v, outline)),
  kind: 'Redi Cube',
  scramble: 30,
  example: "UFR UFL' DFR",
  legend: CORNER_LEGEND,
  ...body,
});

const moyuRedi = (): Rest => redi({
  name: 'MoYu Redi Cube',
  meta: 'MoYu · Oskar van Deventer',
  about: 'A Dino Cube with corners, designed by Oskar van Deventer. Each of the eight corners turns by a third and takes three edges along. The corners stay where they are, so they only have to be turned the right way.',
  body: solid(CUBE, SIX),
  colors: ['#f0641e', RED, '#1fa84a', BLUE, WHITE, YELLOW],
  look: { ...TILES, border: FIT.redi.border, corner: 0.03, round: 0.025 },
  views: CUBE_VIEWS,
}, rediOutline(FIT.redi.cut, 0));

/** The Dino Cube's plane, and from the distance `bend` on a collar that opens like a parabola. The bend is an arc a little wider than the rounding of the pieces' edges, which could not follow a sharp one. */
const collar = (bend: number, flare: number): Profile => {
  const small = 0.026;
  const arc = Array.from({ length: 11 }, (_, i): [number, number] => [bend - small * (1 - Math.sin((i * Math.PI) / 20)), S3 + small * (1 - Math.cos((i * Math.PI) / 20))]);
  const wall = Array.from({ length: 28 }, (_, i): [number, number] => {
    const u = small + ((i + 1) / 28) * 0.9;
    return [bend + flare * u * u, S3 + u];
  });
  return closed([...arc, ...wall]);
};

const barrelRedi = (): Rest => {
  const { r, half, bend, flare, core } = FIT.barrelRedi;
  return redi({
    name: 'MFJS Barrel Redi Cube',
    meta: 'MFJS · MoYu · changes shape',
    about: 'A Redi Cube in the shape of a barrel, in four colours. Eight corners and twelve edges, each of one colour all the way through: a colour covers a column of two corners and the lens-shaped edge between them, an upper edge on one side of it and a lower edge on the other. A corner’s turn changes the shape.',
    body: [{ s: cylinder(O, Y, r), color: 0 }, { s: plane(Y, half), color: 0 }, { s: plane(neg(Y), half), color: 0 }],
    tint: spiral,
    colors: ['#dc1c26', '#74dc3c', '#ffe01a', '#12a0e0'],
    look: { ...bare(0.018, 0.005), ridge: 0.06,
      // The edges' tips round the holes are blunt; the corners' necks are too narrow for that.
      inner: (sides) => (layersOf(sides) > 1 ? 0.04 : 0.016), segs: 288, solid: true },
    // What no corner takes along is the core. It shows only through the small holes in the middle of the faces.
    hollow: (sides) => !layersOf(sides),
    core: { r: core, color: '#1c1d20', shape: 'octahedron' },
    views: { corner: { dir: look(35, 28), up: Y }, face: { dir: look(45, 0), up: Y }, edge: { dir: look(0, 0), up: Y } },
  }, collar(bend, flare));
};

const petals = (): Rest => {
  const { r, hole } = FIT.petals;
  return {
    ...base, ...corners(EIGHT, (a) => ball(scale(a, Math.sqrt(3)), r)),
    name: 'YuXin 8-Petals Cube',
    kind: 'Redi Cube',
    meta: 'YuXin · coloured plastic',
    about: 'Every face is a flower of eight petals: four belong to the edges and four to the corners. The cuts are balls round the corners that all pass near the middles of the faces. It is solved like a Redi Cube: corners turn on the spot, edges travel.',
    body: solid(CUBE, SIX),
    notches: CUBE.map((n) => [...squareHole(n, hole)]),
    colors: ['#f0461e', '#f58a1e', '#1f7fd0', '#1fa84a', WHITE, '#f2dc1f'],
    look: bare(0.02, 0.005),
    core: { r: 0.6, color: '#7a5a3a' },
    scramble: 30,
    example: "UFR UFL' DFR",
    legend: CORNER_LEGEND,
  };
};

const ivyLike = (names: readonly string[], center: number, r: number) => corners(names, (a) => ball(scale(a, center * Math.sqrt(3)), r));

/** A ball about a corner's axis through its three neighbours, its middle at `c` times the corner. */
const throughNeighbours = (c: number): number => Math.sqrt(2 * (1 - c) ** 2 + (1 + c) ** 2);

const superIvy = (): Rest => ({
  ...base, ...ivyLike(EIGHT, FIT.superIvy.center, throughNeighbours(FIT.superIvy.center)),
  name: 'QiYi Super Ivy Cube',
  kind: 'Rex Cube',
  meta: 'QiYi · coloured plastic',
  about: 'An Ivy Cube in which all eight corners turn instead of four. The four circles on each face run from corner to corner and leave a curved square, four leaves and four pieces along the edges. No piece sits at the corners themselves.',
  body: solid(CUBE, SIX),
  colors: ['#f59a1e', RED, '#8fd82a', BLUE, WHITE, YELLOW],
  look: bare(0.03, 0.02),
  hollow: (sides) => layersOf(sides, -1) > 6,
  scramble: 30,
  example: "UFR DFL' UBL",
  legend: CORNER_LEGEND,
});

const rex = (): Rest => {
  const { center, border } = FIT.rex;
  return {
    ...base, ...ivyLike(EIGHT, center, throughNeighbours(center)),
    name: 'LanLan Rex Cube',
    kind: 'Rex Cube',
    meta: 'LanLan · Andrew Cormier',
    about: 'Eight curved cuts, each through the three neighbours of the corner it turns about. Every face has a small centre, four thin petals and four edges. A corner’s turn takes along three centres, nine petals and three edges.',
    body: solid(CUBE, SIX),
    colors: ['#a8323a', '#e8602a', WHITE, YELLOW, '#2f5fc0', '#1f8a4a'],
    look: { ...TILES, border, corner: 0.02, round: 0.02 },
    hollow: (sides) => layersOf(sides, -1) > 6,
    scramble: 30,
    example: "UFR DFL' UBL",
    legend: CORNER_LEGEND,
  };
};

const IVY: readonly Vec3[] = [[1, 1, 1], [-1, 1, -1], [-1, -1, 1], [1, -1, -1]];
const dimensionIvy = (): Rest => {
  const { r, border, line, more } = FIT.dimensionIvy;
  return {
    ...base, ...ivyLike(['UFR', 'UBL', 'DFL', 'DBR'], 1, r),
    // The frame shows at its four corners, without a sticker.
    tint: ({ face, at }) => (IVY.some((v) => length(sub(at, v)) < r) ? face : -1),
    name: 'QiYi Dimension Ivy Cube',
    kind: 'Ivy Cube',
    meta: 'QiYi · Eitan Cher · outlines instead of stickers',
    about: 'An Ivy Cube of clear dark plastic with coloured outlines let into its faces. Only every other corner turns: it carries three of the leaf-shaped centres round. The other four corners belong to the frame, so there are just ten pieces that move.',
    body: solid(CUBE, SIX),
    colors: ['#e8303a', '#f28a1e', '#f0f0ee', '#f2e01f', '#5ad02a', '#2f7fd8'],
    look: { ...TILES, plastic: '#3a2a1c', border, corner: 0.03, round: 0.03, outline: line,
      // The frames in the leaves lie further in than those in the corners.
      trim: (p, _, least) => (IVY.filter((v) => length(sub(p, v)) < r).length > 1 ? least - more : least) },
    scramble: 14,
    example: "UFR DFL' UBL",
    legend: CORNER_LEGEND,
  };
};

const redCotton = (): Rest => {
  const [a, b, c] = FIT.redCotton.radii;
  const shells = [a, b, c].map((r) => corners(EIGHT, (v) => ball(scale(v, Math.sqrt(3)), r)));
  const rank = ['', '2', '3'];
  const cuts = shells.flatMap((s) => s.cuts);
  const grips = shells.flatMap((_, k) => EIGHT.map((n, i): Grip => ({
    name: rank[k] + n,
    label: k ? `the ${k === 1 ? 'second' : 'third'} layer under ${n}` : `the ${n} corner`,
    group: ['Corners', 'Second layers', 'Third layers'][k],
    axis: axisOf(n),
    region: k ? [[cuts[8 * k + i], -1], [cuts[8 * (k - 1) + i], 1]] : [[cuts[i], -1]],
    degrees: 120,
    rank: 2 - k,
  })));
  return {
    ...base, cuts, grips,
    name: 'AJ Red Cotton Curvy Dino Cube',
    kind: 'Curvy Dino Cube',
    meta: 'AJ · ZiiCube · coloured plastic',
    about: 'A Dino Cube with round cuts, three nested balls round each corner: the corner itself and two shells under it, all turning by thirds. The outermost ball reaches the middle of the face. This one is pink where others are orange.',
    body: solid(CUBE, SIX),
    colors: ['#2fae2f', '#2f7fd8', '#e8323a', '#f29ac0', WHITE, YELLOW],
    look: bare(0.014, 0.0045),
    scramble: 110,
    example: "UFR 2UFL' 3DFR",
    legend: '<code>UFR</code> turns the corner, <code>2UFR</code> the shell under it, <code>3UFR</code> the shell under that.',
    fine: true,
  };
};

const evgeniyCurvy = (): Rest => {
  const { points, border } = FIT.evgeniyCurvy;
  const way = points as unknown as [number, number][];
  const outline = closed(onCube([...smooth(way, 4), [way[way.length - 1][0], 1.8]]));
  return {
    ...base, ...corners(EIGHT, (a) => spin(a, outline)),
    name: 'Evgeniy Curvy Dino',
    kind: 'Compy Cube',
    meta: "Evgeniy Grigoriev · Calvin's Puzzle",
    about: 'A Compy Cube with wavy cuts, designed by Evgeniy Grigoriev. Every corner turns by a third with the three edges round it, and leaves the small square centres alone. Eight corners, twelve edges and six centres that never move.',
    body: solid(CUBE, SIX),
    colors: ['#1f8a3f', '#2f8fd8', '#e8501e', RED, WHITE, YELLOW],
    look: { ...TILES, border, corner: 0.03, round: 0.025 },
    scramble: 30,
    example: "UFR UFL' DFR",
    legend: CORNER_LEGEND,
  };
};

/** A smooth curve through points (Catmull-Rom), n steps between two. */
export function smooth(p: readonly (readonly [number, number])[], n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

export const CUBES = {
  'qiyi-skewb': qiyiSkewb,
  'lanlan-master-skewb': masterSkewb,
  'lanlan-curvy-rhombohedron': curvyRhombohedron,
  'qiyi-super-ivy': superIvy,
  'qiyi-dimension-ivy': dimensionIvy,
  'mf8-dino-cube': mf8Dino,
  'moyu-redi-cube': moyuRedi,
  'mfjs-barrel-redi': barrelRedi,
  'lanlan-rex-cube': rex,
  'aj-red-cotton': redCotton,
  'evgeniy-curvy-dino': evgeniyCurvy,
  'evgeniy-pillow-dino': () => pillowDino(false),
  'evgeniy-void-dino': () => pillowDino(true),
  'mf8-dino-cylinder': dinoCylinder,
  'calvins-flat-dino': flatDino,
  'dayan-dino-skewb': dinoSkewb,
  'dayan-master-f-skewb': masterF,
  'lanlan-squished-skewb': squished,
  'lanlan-x-skewb': xSkewb,
  'lanlan-grid-skewb': gridSkewb,
  'lanlan-phoenix-eyes': phoenix,
  'lanlan-nested-cube': nested,
  'qiyi-dimension-skewb': dimensionSkewb,
  'yuxin-8-petals': petals,
} satisfies Record<string, () => Rest>;
