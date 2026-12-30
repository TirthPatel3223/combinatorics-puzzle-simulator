/** The thirty puzzles. Measurements are in config.ts; docs/remold.md tells where they and the names come from. */

import { type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { FIT } from './config';
import { CUBES } from './cubes';
import { CUBES2 } from './cubes2';
import {
  BOX_VIEWS, CUBE, D, FROM_FIT, MINX, MINX_VIEWS, O, TETRA, TETRA_FACES, TETRA_VIEWS, X, Y, Z, hidden, look, minx, minxOf, neg, pre, rotvec, seen, skewb, solid, tetra, turnFromFit,
} from './frames';
import { GHOST_SPECS } from './ghosts';
import type { RemoldId } from './ids';
import type { Face, Look, PreTurn, Side, Site, Spec } from './spec';
import { SOLIDS } from './solids';
import { type Profile, type Surf, along, ball, cone, cylinder, dome, gap, lathe, normalAt, plane, polar, spin, wedge } from './surface';

type Rest = Omit<Spec, 'id'>;

const BLACK = '#15161a';
const TILES: Look = { plastic: BLACK, border: 0.05, corner: 0.05, round: 0.03 };
const FOIL: Look = { plastic: BLACK, border: 0.042, corner: 0.045, round: 0.028, metal: true };
const SILVER = '#c6c9ce';
const bare = (round: number, gap = 0.004): Look => ({ plastic: '#23252a', border: 0, corner: 0, round, gap, paint: true });

const SKEWB_LEGEND = 'A corner’s name turns the half of the puzzle round it.';

// --------------------------------------------------------------------------------------------------------- Skewb family

const skewbRest = {
  kind: 'Skewb',
  lead: [] as string[],
  scramble: 14,
  example: "UFR DFL' UBL",
  legend: SKEWB_LEGEND,
  views: BOX_VIEWS,
};
const SIX = [0, 1, 2, 3, 4, 5];
const vertex = (n: string): Vec3 => skewb().grips.find((g) => g.name === n)!.axis;
const CORNERS = ['UFR', 'UBL', 'DFL', 'DBR', 'UFL', 'UBR', 'DFR', 'DBL'].map(vertex);

/** The directions of the faces of a regular dodecahedron with an edge across every face of the cube. */
const PHI = (1 + Math.sqrt(5)) / 2;
const TWELVE: readonly Vec3[] = [1, -1].flatMap((a) => [PHI, -PHI].flatMap((b): Vec3[] => [[0, a, b], [a, b, 0], [b, 0, a]])).map(normalize);
const TWELVE_VIEWS = (front: Vec3): Spec['views'] => {
  const near = [...TWELVE].sort((a, b) => dot(b, front) - dot(a, front));
  return { corner: { dir: front, up: Y }, face: { dir: near[0], up: Y }, edge: { dir: normalize(add(near[0], near[1])), up: Y } };
};
const TWELVE_COLORS = ['#f4f5f6', '#1f8a3f', '#f07c1f', '#6d2f8e', '#e79ccf', '#3d62d8', '#d22a31', '#f2d21d', '#8b9096', '#12402b', '#7b1f2b', '#e6cf94'];

const diamond = (): Rest => ({
  ...skewbRest, ...skewb(),
  name: 'QJ Skewb Diamond',
  meta: 'QJ · octahedron',
  about: 'A Skewb in the shape of an octahedron. The four cuts run through its middle, each parallel to two of the faces, so every face is a corner triangle’s three neighbours and a middle one. The six corners are the Skewb’s centres, and the triangles in the middle of the faces its corners. The shape never changes.',
  body: solid(CORNERS, [0, 1, 2, 3, 4, 5, 6, 7]),
  colors: ['#f4f5f6', '#1f8a3f', '#f07c1f', '#6d2f8e', '#2f58d0', '#d22a31', '#f2d21d', '#8b9096'],
  look: { ...TILES, border: 0.055, corner: 0.05 },
  views: { corner: { dir: look(30, 24), up: Y }, face: { dir: vertex('UFR'), up: Y }, edge: { dir: normalize([0, 1, 1]), up: Y } },
});

const tetrakaidecahedron = (): Rest => ({
  ...skewbRest, ...skewb(),
  name: 'QJ Tetrakaidecahedron',
  meta: 'QJ · truncated octahedron',
  about: 'A Skewb in a solid with fourteen sides: an octahedron with its six tips cut off. The four cuts run through the middle, so each six-sided face has a corner’s triangle in the middle and strips of three centres round it, and each square is the end of a centre. The six squares are all green. The shape never changes. The photos show the yellow, the white and the green sides; the other colours are a guess.',
  body: [...solid(CORNERS, [0, 1, 2, 3, 4, 5, 6, 7]), ...CUBE.map((n) => ({ s: plane(n, FIT.tetrakaidecahedron.square), color: 8 }))],
  colors: ['#efd51c', '#f2a5c4', '#2a62c8', '#c92a33', '#e4702a', '#8a4fb0', '#f5f5f2', '#8b9096', '#118a3c'],
  look: { ...TILES, border: FIT.tetrakaidecahedron.border, corner: 0.035 },
  views: { corner: { dir: look(38, 10), up: Y }, face: { dir: vertex('UFR'), up: Y }, edge: { dir: normalize([1, 0, 1]), up: Y } },
});

const ultimate = (): Rest => ({
  ...skewbRest, ...skewb(),
  name: 'QJ Skewb Ultimate',
  meta: 'QJ · Tony Fisher · dodecahedron',
  about: 'A Skewb in the shape of a dodecahedron. Each cut runs through the middle, square to a line through two opposite corners of the solid. The six pieces with two colours are the Skewb’s centres, so here they must be turned the right way too. The shape never changes.',
  body: solid(TWELVE, [...TWELVE.keys()]),
  colors: TWELVE_COLORS,
  look: { ...TILES, border: 0.052, corner: 0.05 },
  views: TWELVE_VIEWS(normalize([0.45, 0.62, 1])),
});

const xtreme = (): Rest => {
  const pairs = CORNERS.flatMap((a, i) => CORNERS.slice(i + 1).flatMap((b) => (Math.abs(dot(a, b) - 1 / 3) < 1e-9 ? [[a, b]] : [])));
  return {
    ...skewbRest, ...skewb(),
    name: "Meffert's Skewb Xtreme",
    meta: "Meffert's · Tony Fisher",
    about: 'A Skewb with a notch cut into the middle of every edge, so that each face becomes an X. The walls of the notches lie along the Skewb’s own cuts and turn with the pieces. Eight corners and six centres, solved like any Skewb.',
    body: solid(CUBE, [0, 1, 2, 3, 4, 5]),
    notches: pairs.map((pair) => pair.map((n): Face => ({ s: plane(n, FIT.xtreme.notch), color: 6 }))),
    colors: ['#2458d6', '#f2641e', '#c4e01f', '#8a3fb0', '#e63fb4', '#1fa84a', '#62cfc0'],
    look: { ...TILES, border: 0.052, corner: 0.03, round: 0.028 },
    views: { ...BOX_VIEWS, corner: { dir: look(45, 32), up: Y } },
  };
};

const twisty = (): Rest => {
  const side = (n: Vec3): Surf => ({ kind: 'twist', n, d: 0 });
  return {
    ...skewbRest, ...skewb(),
    name: 'QiYi Twisty Skewb',
    meta: 'QiYi · YuKang Wu · twisted cube',
    about: 'A Skewb whose cube is wrung by a quarter turn from the bottom to the top. The top and the bottom stay square, while the four edges between them now run slantwise, straight as the diagonals of a face, and the sides are hollow. It changes shape with every turn and is solved like a Skewb.',
    body: [...[X, neg(X)].map((n, i): Face => ({ s: side(n), color: i })), { s: plane(Y, 1), color: 2 }, { s: plane(neg(Y), 1), color: 3 }, ...[Z, neg(Z)].map((n, i): Face => ({ s: side(n), color: 4 + i }))],
    colors: ['#1fc24c', '#2440c4', '#f4f5f6', '#e8ee3a', '#c92a2f', '#f2641e'],
    look: { ...TILES, border: 0.058, rim: 0.037, corner: 0.05, round: 0.035, ridge: 0.06 },
    views: { corner: { dir: look(0, 32), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: look(45, 8), up: Y } },
  };
};

const fisher = (): Rest => ({
  ...skewbRest, ...skewb(rotvec([0, 0, 45 * D])),
  name: 'MoYu Fisher Skewb',
  meta: 'MoYu · Nathan Wilson',
  about: 'A Skewb turned by 45° about the line through two opposite faces before it was cut down to a cube. Two faces show a square cross-hatch, the other four are cut into triangles. Pieces that look like corners are centres and the other way round, and every turn changes the shape.',
  body: solid(CUBE, SIX),
  colors: ['#2f8fd0', '#35a853', '#ff8a1c', '#d9333a', '#f1ecd2', '#f5d928'],
  look: bare(0.035),
  views: { corner: { dir: look(38, 30), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(45, 0), up: Y } },
});

const mirrorSkewb = (): Rest => {
  const c = FIT.mirrorSkewb.center as Vec3;
  return {
    ...skewbRest, ...skewb(),
    name: 'Lee Mirror Skewb',
    meta: 'Lee · one colour',
    about: 'A Skewb whose middle lies off the middle of the cube, so that no two pieces have the same size. All its tiles are black: it is solved by shape. The offset is measured on photos.',
    body: solid(CUBE, null, c),
    middle: neg(c),
    colors: ['#26272b'],
    look: { plastic: '#eceae4', border: 0.036, corner: 0.02, round: 0.02 },
    views: { ...BOX_VIEWS, corner: { dir: look(40, 28), up: Y } },
  };
};

const ghostSkewb = (): Rest => {
  const r = rotvec(FIT.ghostSkewb.turn);
  const base = skewb(r);
  const i = 0;
  const half = base.grips.find((g) => g.region[0][0] === base.cuts[i] && g.region[0][1] === 1)!;
  const odd = hidden(half, half.name.toLowerCase(), FIT.ghostSkewb.pre);
  return {
    ...skewbRest, ...base,
    grips: [...base.grips, odd.grip],
    name: 'FangCun Ghost Skewb',
    meta: 'FangGe · one colour',
    about: `A Skewb that was tilted, given one odd turn of ${FIT.ghostSkewb.pre}°, and only then cut down to a cube. In the solved cube the cuts do not line up, so just that half can turn (${odd.lead}); once it stands right, the puzzle turns like any Skewb. It has one colour and is solved by shape.`,
    body: solid(CUBE),
    colors: [SILVER],
    pre: [pre(half.axis, FIT.ghostSkewb.pre, [[i, 1]])],
    look: { ...FOIL, border: 0.055, corner: 0.05 },
    lead: [odd.lead],
    example: `${odd.lead} UFR DFL'`,
  };
};

const skewskewb = (): Rest => ({
  ...skewbRest, ...skewb(rotvec(scale([1, 1, 1], (60 * D) / Math.sqrt(3)))),
  name: 'mf8 Skewskewb',
  meta: 'mf8 · black with stickers',
  about: 'A Skewb turned by 60° about one of its own axes before it was cut down to a cube. One cut still runs square to a diagonal of the cube; the other three lie askew. It looks like a ghost cube, but it has six colours and every turn is free from the start.',
  body: solid(CUBE, SIX),
  colors: ['#3f7fc0', '#2faa4a', '#ffa311', '#d9333a', '#f1f2f3', '#f5e02c'],
  look: { ...TILES, border: 0.045, corner: 0.05, round: 0.03 },
  views: { ...BOX_VIEWS, corner: { dir: look(42, 34), up: Y } },
});

const sail = (): Rest => ({
  ...skewbRest, ...skewb(),
  name: 'QiYi Sail Skewb',
  meta: 'QiYi · cube',
  about: 'The Skewb itself: a cube with four cuts through its middle. Every turn moves half of the puzzle by a third round a corner: four of the eight corners and three of the six centres. The Sail has large tiles and well rounded pieces.',
  body: solid(CUBE, SIX),
  colors: ['#d8232a', '#f07c1f', '#2f6fe0', '#1f9d55', '#f4f5f6', '#f4d21f'],
  look: { ...TILES, border: 0.045, corner: 0.09, round: 0.06, ridge: 0.05 },
});

const pillowedSkewb = (): Rest => {
  const { ball: r, square, line } = FIT.pillowedSkewb;
  const border = 0.065;
  return {
    ...skewbRest, ...skewb(),
    name: 'Z Pillowed Skewb',
    meta: 'ZCube · pillowed cube',
    about: 'A Skewb with puffed-up faces. The sticker of each centre is divided into a small square and four strips round it, which only decorate it: they move together. Solved like any Skewb.',
    body: CUBE.map((n, i): Face => ({ s: ball(scale(n, 1 - r), r), color: i })),
    colors: ['#f0641e', '#d5202b', '#f1ea22', '#f4f5f6', '#2f4fe0', '#1fae4b'],
    look: {
      ...TILES, border, corner: 0.025, round: 0.035,
      trim: (p, { face, at }) => {
        // Only the centres, whose middle is the face's.
        const n = CUBE[face];
        if (length(sub(at, scale(n, dot(at, n)))) > 0.15) return Infinity;
        const [a, b] = CUBE.filter((m) => dot(m, n) === 0 && m[0] + m[1] + m[2] > 0).map((m) => dot(m, p));
        const [u, v] = [Math.abs(a + b), Math.abs(a - b)].map((x) => x / Math.SQRT2);
        // Outside the square: to its sides, or to the lines from its corners to the centre's.
        const out = Math.max(u, v) - square;
        const bars = out > 0 ? Math.min(out, Math.abs(u - v) / Math.SQRT2) : -out;
        return bars - line + border;
      },
    },
  };
};

const qjDodeca = (): Rest => {
  const normals = [[1, 1, 0], [1, 0, 1], [0, 1, 1]].flatMap(([a, b, c]) => [1, -1].flatMap((s) => [1, -1].map((t): Vec3 => normalize(a && b ? [s, t, 0] : a ? [s, 0, t] : [0, s * b, t * c]))));
  return {
    ...skewbRest, ...skewb(),
    name: 'QJ Skewb Dodecahedron',
    meta: 'QJ · rhombic dodecahedron',
    about: 'A Skewb in the shape of a rhombic dodecahedron: twelve equal rhombs, each cut into four. Two of the cuts cross in the middle of every face. The pieces at the six pointed corners are the Skewb’s centres. The shape never changes.',
    body: solid(normals, [...normals.keys()]),
    colors: ['#e2323a', '#f4f5f6', '#1f8a3f', '#6d2f8e', '#f2d21d', '#2f58d0', '#8b9096', '#f07c1f', '#ef6d6b', '#58c22f', '#e79ccf', '#7a4a2a'],
    look: { ...TILES, border: 0.052, corner: 0.05 },
    views: { corner: { dir: look(28, 30), up: Y }, face: { dir: normalize([0, 1, 1]), up: Y }, edge: { dir: vertex('UFR'), up: Y } },
  };
};

const qjMegaminx = (): Rest => {
  const names = ['R', 'L', 'U', 'D', 'F', 'B'];
  const cuts = CUBE.map((n) => plane(n, FIT.qjMegaminx.cut));
  return {
    name: 'QJ Skewb Megaminx',
    kind: '3x3x3 mod',
    meta: 'QJ · dodecahedron',
    about: 'Sold as a Skewb Megaminx, but it is neither: it is a 3x3x3 in the shape of a dodecahedron. The six layers turn by 90° about the lines through the middles of opposite edges. A quarter turn breaks the shape up, so it takes a detour to come back to a dodecahedron.',
    body: solid(TWELVE, [...TWELVE.keys()]),
    colors: TWELVE_COLORS,
    cuts,
    grips: cuts.map((s, i) => ({ name: names[i], label: `the ${names[i]} layer`, group: 'Layers', axis: CUBE[i], region: [[s, 1]], degrees: 90 })),
    look: { ...TILES, border: 0.045, corner: 0.04 },
    views: TWELVE_VIEWS(normalize([0.5, 0.72, 1])),
    lead: [],
    scramble: 30,
    example: "R U R' U'",
  };
};

// ------------------------------------------------------------------------------------------------------ Megaminx family

const MINX_COLORS = ['#f4f5f6', '#d22a31', '#1f8a3f', '#6d2f8e', '#f2d21d', '#2f58d0', '#8b9096', '#e79ccf', '#58c22f', '#f07c1f', '#5ab6e8', '#ecd9a0'];
const TWELVE_KEYS = [...MINX.keys()];
const minxNormals = MINX.map((f) => f.n);
const minxRest = {
  kind: 'Megaminx',
  lead: [] as string[],
  scramble: 70,
  example: "R U R' U'",
  views: MINX_VIEWS,
};

const icosaminx = (): Rest => {
  const normals: Vec3[] = [];
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) {
    if ([[a, b], [b, c], [a, c]].every(([p, q]) => dot(minxNormals[p], minxNormals[q]) > 0.4)) normals.push(normalize(add(add(minxNormals[a], minxNormals[b]), minxNormals[c])));
  }
  const front = [...normals].sort((a, b) => dot(b, look(20, 30)) - dot(a, look(20, 30)));
  return {
    ...minxRest, ...minx((n) => plane(n, FIT.icosaminx.cut)),
    name: 'GalaxyPuzzle Icosaminx',
    kind: 'Icosahedron',
    meta: 'GalaxyPuzzle · 20 colours',
    about: 'A Megaminx in the shape of an icosahedron. It turns about its twelve corners by fifths. The Megaminx’s corners became the triangles in the middle of the faces, its edges the bars, and its centres the points: these show five colours, so here they must stand the right way.',
    body: solid(normals, [...normals.keys()]),
    colors: ['#1fb0e0', '#f4f5f6', '#1f9a4a', '#f2d21d', '#e2323a', '#f59a4a', '#8a4fb8', '#2f58d0', '#1fd0b0', '#e79ccf', '#e8b0a8', '#f5641e', '#9aa624', '#c9a6e0', '#8b9096', '#58c22f', '#7b1f2b', '#12402b', '#ecd9a0', '#26408a'],
    look: { ...TILES, border: 0.026, corner: 0.03, round: 0.018 },
    views: { corner: { dir: look(24, 24), up: Y }, face: { dir: front[0], up: Y }, edge: { dir: normalize(add(front[0], front[1])), up: Y } },
  };
};

const ghostMegaminx = (): Rest => {
  const r = turnFromFit(FIT.ghostMegaminx.turn);
  const base = minx((n) => lathe(n, FIT.ghostMegaminx.curve), r);
  const turned = FIT.ghostMegaminx.pre.map(([j, degrees]) => {
    const i = minxOf(j);
    return { turn: pre(base.grips[i].axis, degrees, [[i, 1]]), odd: hidden(base.grips[i], base.grips[i].name.toLowerCase(), degrees) };
  });
  const lead = turned.map((t) => t.odd.lead);
  return {
    ...minxRest, ...base,
    grips: [...base.grips, ...turned.map((t) => t.odd.grip)],
    name: 'Ghost Megaminx',
    meta: "Calvin's Puzzle · one colour",
    about: `A Megaminx that was tilted, given an odd turn on two layers, and then cut down to a dodecahedron again. No face’s layer lies along a face of the solid. In the solved shape most layers are blocked: the two odd turns (${lead.join(' and ')}) line the cuts up. It has one colour and is solved by shape. Only photos of one side were found, so the far side is what the same mechanism makes of it.`,
    body: solid(minxNormals),
    colors: [SILVER],
    pre: turned.map((t) => t.turn),
    look: { ...FOIL, border: 0.024, corner: 0.022, round: 0.016 },
    views: seen(mat3Vec(FROM_FIT, [0.35, 0.5, 0.8]), MINX_VIEWS),
    lead,
    example: `${lead.join(' ')} R U`,
    fine: true,
  };
};

const ghostGigaminx = (): Rest => {
  const { turn, outer, inner, pre: turns } = FIT.ghostGigaminx;
  const r = turnFromFit(turn);
  const base = minx((n) => cone(n, outer.angle, scale(n, outer.tip)), r);
  const deep = minx((n) => cone(n, inner.angle, scale(n, inner.tip)), r);
  const slices = deep.grips.map((g, i) => ({ ...g, name: `2${g.name}`, label: `the slice under ${g.name}`, group: 'Slices', region: [[deep.cuts[i], 1], [base.cuts[i], -1]] as [Surf, Side][] }));
  const odd: ReturnType<typeof hidden>[] = [];
  const made: PreTurn[] = [];
  for (const [j, top, both] of turns) {
    const i = minxOf(j);
    const { axis, name } = base.grips[i];
    const sum = Math.round((top + both) * 10) / 10;
    // The top layer alone, then both layers: undone as the top by the sum and the slice by the second turn.
    made.push(pre(axis, sum, [[i, 1]]), pre(axis, both, [[12 + i, 1], [i, -1]]));
    odd.push(hidden(base.grips[i], name.toLowerCase(), sum), hidden(slices[i], `2${name.toLowerCase()}`, both));
  }
  const lead = odd.map((o) => o.lead);
  return {
    ...minxRest,
    cuts: [...base.cuts, ...deep.cuts],
    grips: [...base.grips, ...slices, ...odd.map((o) => o.grip)],
    name: 'Ghost Gigaminx',
    kind: 'Gigaminx',
    meta: "Ge Zhaoliang · Calvin's Puzzle",
    about: `A Gigaminx, the five-layer Megaminx, that was tilted, given odd turns on three faces, two layers each, and cut down to a dodecahedron again. The six odd turns (${lead.join(' ')}) line the cuts up; then all layers turn. It has one colour and is solved by shape. The angles were measured on one photo and agree with four more from other sides.`,
    body: solid(minxNormals),
    colors: [SILVER],
    pre: made,
    look: { ...FOIL, border: 0.013, corner: 0.011, round: 0.009, gap: 0.002 },
    views: seen(mat3Vec(FROM_FIT, [0.35, 0.5, 0.8]), MINX_VIEWS),
    lead,
    scramble: 150,
    example: `${lead.slice(0, 2).join(' ')}`,
    legend: '<code>U</code> turns a face’s outer layer, <code>2U</code> the slice under it.',
    fine: true,
  };
};

/** A Kilominx: only what three layers share is a piece; the star between five pieces is open. */
const KILO = Math.atan(PHI);
const threeLayers = (sides: readonly Side[]) => sides.filter((s) => s > 0).length < 3;

const mirrorKilominx = (): Rest => {
  const c = mat3Vec(FROM_FIT, FIT.mirrorKilominx.center);
  return {
    ...minxRest, ...minx((n) => cone(n, KILO)),
    name: 'Lee Mirror Kilominx',
    kind: 'Kilominx',
    meta: 'Lee · one colour',
    about: 'A Kilominx, the 2x2x2 among the dodecahedra, whose middle lies off the middle of the solid. Its twenty pieces all differ in size and wear the same silver: it is solved by shape. Between five pieces one can look in at the core.',
    body: solid(minxNormals, null, c),
    middle: neg(c),
    colors: [SILVER],
    hollow: threeLayers,
    core: { r: 0.66, color: '#0c0d0f' },
    look: { ...FOIL, border: 0.04, corner: 0.05, round: 0.045 },
    scramble: 40,
  };
};

const bubbleminx = (): Rest => ({
  ...minxRest, ...minx((n) => lathe(n, FIT.bubble.curve)),
  name: 'Evgeniy Bubbleminx',
  meta: "Evgeniy Grigoriev · Calvin's Puzzle",
  about: 'The Curvy Megaminx with round stickers on its centres. Its cuts are not flat but turned like the rim of a bowl, so the corners come out round and the edges slim in the middle. It moves exactly as a Megaminx.',
  body: solid(minxNormals, TWELVE_KEYS),
  colors: MINX_COLORS,
  look: {
    ...TILES, border: 0.026, corner: 0.03, round: 0.018,
    trim: (p, { face, at }) => {
      const n = minxNormals[face];
      if (length(sub(at, scale(n, dot(at, n)))) > 0.12) return Infinity;
      return FIT.bubble.disc - polar(O, n, p).l + 0.026;
    },
  },
});

const baiNiao = (): Rest => ({
  ...minxRest, ...minx((n) => lathe(n, FIT.baiNiao.curve), rotvec([0, 36 * D, 0])),
  name: "Calvin's Bai-Niao-Chao-Feng",
  meta: "Calvin's Puzzle · Twist-Minx",
  about: 'The name means “a hundred birds pay homage to the phoenix”. It is a Megaminx with round cuts whose mechanism is turned by 36° about one axis against the solid. Two opposite faces keep their round centres; the layers of the other ten lie across corners and edges, so almost every turn breaks the shape up.',
  body: solid(minxNormals, TWELVE_KEYS),
  colors: MINX_COLORS,
  look: { ...TILES, border: 0.03, corner: 0.03, round: 0.02 },
  fine: true,
});

/** Frames with a three-armed bar: what is left of a sticker with three windows. */
function windows(p: Vec3, { face, at }: Site, room: number, n: Vec3, up: Vec3): number {
  const { frame, bar, hubEnd, hubSide } = FIT.barrel;
  const u = normalize(cross(up, n));
  const [x, y] = [dot(sub(p, at), u), dot(sub(p, at), up) + (face ? hubEnd : hubSide)];
  let arm = Infinity;
  for (const a of [-30, 90, 210]) {
    const [c, s] = [Math.cos(a * D), Math.sin(a * D)];
    if (x * c + y * s > 0) arm = Math.min(arm, Math.abs(-x * s + y * c));
  }
  return Math.max(frame - room, bar - arm);
}

const barrel = (hollow: boolean): Rest => {
  const h = FIT.barrel.half;
  const border = hollow ? FIT.barrel.border2 : FIT.barrel.border1;
  return {
    ...minxRest, ...minx((n) => cone(n, KILO)),
    name: `Junior Megaminx Barrel V${hollow ? 2 : 1}`,
    kind: 'Kilominx',
    meta: 'Lee · cylinder',
    about: `A Kilominx in the shape of a barrel. Five wedges make the top, five the bottom, and ten curved triangles go round the middle. ${hollow ? 'The V2 has metallic stickers with three windows each.' : 'The V1 is blue above, yellow below and red round the middle.'} Turns of the top and the bottom keep the barrel; all others change its shape.`,
    body: [{ s: cylinder(O, Y, 1), color: 1 }, { s: plane(Y, h), color: 0 }, { s: plane(neg(Y), h), color: 2 }],
    // The rims of the end pieces wear the colour of their end, or on the V2 green.
    tint: ({ face, at }) => (face ? face - 1 + (face === 1 ? 0 : 1) : Math.abs(at[1]) < 0.4 ? 1 : hollow ? 3 : at[1] > 0 ? 0 : 2),
    colors: hollow ? ['#d9ab5c', '#c92d3c', '#c9ccd1', '#1f8d4e'] : ['#2f8fd6', '#b01f28', '#f0d818'],
    hollow: threeLayers,
    core: { r: 0.62, color: '#0c0d0f' },
    look: {
      ...TILES, border, rim: hollow ? FIT.barrel.rim2 : 0, corner: hollow ? 0.025 : 0.05, round: 0.04, ridge: 0.05, metal: hollow,
      trim: hollow
        ? (p, site, room) => {
            if (!site.face) room -= FIT.barrel.side2;
            if (!site.face && Math.abs(site.at[1]) > 0.4) return room;
            const n = site.face === 1 ? Y : site.face === 2 ? neg(Y) : polar(O, Y, site.at).e;
            // One window points at the middle of an end, or up or down on the side.
            const up = site.face ? polar(O, Y, site.at).e : scale(Y, Math.sign(site.at[1]) || 1);
            return Math.min(room, windows(p, site, room - border, n, up) + border);
          }
        : undefined,
    },
    views: { corner: { dir: look(0, 26), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: Z, up: Y } },
    scramble: 40,
  };
};

const ahsoka = (): Rest => ({
  ...minxRest, ...minx((n) => plane(n, FIT.ahsoka.cut)),
  name: 'Ahsoka Megaminx Ball',
  meta: "Calvin's Puzzle · clear plastic",
  about: 'A Megaminx in the shape of a ball. It has no colours: a map of the stars runs across all pieces, and the ball is solved when the lines fit together again, centres included. The map shown here was drawn for this model and is not the one on the real ball.',
  body: [{ s: ball(O, 1), color: 0 }],
  colors: ['#ffffff'],
  look: { plastic: '#b4b3dc', border: 0.024, corner: 0.03, round: 0.012, art: 'stars' },
  picture: true,
});

// ------------------------------------------------------------------------------------------------------ Pyraminx family

const pyraRest = {
  kind: 'Pyraminx',
  lead: [] as string[],
  scramble: 18,
  example: "U R' L B'",
  views: TETRA_VIEWS,
};
const layered = () => tetra((v) => plane(v, 1 / 3), (v) => plane(v, 5 / 3));

const conaminx = (): Rest => {
  // The cone in the tetrahedron, 4 high on a foot of radius √2, with a ball for its point.
  const { nose } = FIT.conaminx;
  const half = Math.atan(Math.SQRT2 / 4);
  const top = 3 - nose / Math.sin(half);
  const ballTip = Array.from({ length: 7 }, (_, i): [number, number] => {
    const t = ((Math.PI / 2 - half) * i) / 6;
    return [nose * Math.sin(t), top + nose * Math.cos(t)];
  });
  const side = lathe(Y, [...ballTip, [0.7, 3 - 4 * 0.7 / Math.SQRT2], [Math.SQRT2, -1]]);
  const walls = [1, 2, 3].map((i) => TETRA[i].v);
  // One sector between each two of the lower corners, across from the third.
  const sector = (i: number, color: number): Face => ({
    s: side,
    color,
    only: walls.filter((_, j) => j !== i).map((v): [Surf, Side] => {
      const n = normalize(cross(Y, v));
      return [plane(n), dot(n, walls[i]) > 0 ? -1 : 1];
    }),
  });
  return {
    ...pyraRest, ...tetra((v) => plane(v, FIT.conaminx.layer), (v) => plane(v, FIT.conaminx.tip)),
    name: 'Conaminx',
    meta: 'Kanyon · Tingman · Steven Wintringham',
    about: 'A Pyraminx in the shape of a cone: exactly the cone that fits inside the tetrahedron. The cone’s point is a tip that turns by itself; the other three tips were cut off with the corners. Three colours run round the cone and yellow lies underneath.',
    body: [sector(0, 0), sector(1, 1), sector(2, 2), { s: plane(neg(Y), 1), color: 3 }],
    colors: ['#3b86d8', '#c62a2e', '#54a45a', '#f7e21c'],
    look: bare(0.05, 0.006),
    middle: [0, 0.6, 0],
    views: { corner: { dir: look(-24, 16), up: Y }, face: { dir: Z, up: Y }, edge: { dir: normalize([0, -0.7, 1]), up: Y } },
  };
};

const dinomorphix = (): Rest => {
  const { rise, slope, border, corner, ring, panel } = FIT.dinomorphix;
  const corners = TETRA.map((t) => scale(t.v, 3));
  const body = TETRA.map((_, i): Face => ({ s: dome(corners, i, rise), color: i }));
  // A corner's groove is a cone through the middles of its three edges, a face's groove the plane through its edges.
  const sharp = TETRA.map((t) => lathe(t.v, [[0, 1 - slope * Math.SQRT2], [Math.SQRT2, 1]]));
  const blunt = TETRA.map((t) => plane(neg(t.v), 1));
  const names = ['U', 'L', 'R', 'B', 'D', 'BR', 'BL', 'F'];
  const cuts = [...sharp, ...blunt];
  /** Distance along a face to its edge with the face opposite corner j. */
  const edgeGap = (p: Vec3, n: Vec3, face: number, j: number) => along(plane(sub(TETRA[j].v, TETRA[face].v)), p, n);
  const cornerOf = (face: number, at: Vec3) => {
    const k = TETRA.findIndex((_, j) => j !== face && gap(sharp[j], at) > 0);
    return k < 0 ? null : k;
  };
  /**
   * How far a point is inside one of the curves on a corner's face: so far from the groove, so far from the two ridges, which it leaves by
   * `spread` a unit of length from the corner on, with corners of radius `round`.
   */
  const inside = (p: Vec3, face: number, c: number, { groove, ridge, spread, round }: Readonly<Record<'groove' | 'ridge' | 'spread' | 'round', number>>): number => {
    const n = normalAt(body[face].s, p);
    const far = ridge + spread * length(sub(p, corners[c]));
    const d = [along(sharp[c], p, n) - groove, ...TETRA.flatMap((_, j) => (j === face || j === c ? [] : [edgeGap(p, n, face, j) - far]))];
    const under = d.map((x) => Math.max(0, round - x));
    return under.some((x) => x > 0) ? round - Math.hypot(...under) : Math.min(...d);
  };
  const outer = { groove: border, ridge: border, spread: 0, round: corner };
  return {
    ...pyraRest,
    name: "Traiphum's Dinomorphix",
    kind: 'Dino Cube',
    meta: "Traiphum · Calvin's Puzzle",
    about: 'A Dino Cube in the shape of a tetrahedron with puffed-up faces. It turns by thirds about eight axes: its four points and the middles of its four faces. The twelve pieces with rings are the Dino Cube’s edges; the four triangles in the middles of the faces only turn on the spot. The shape never changes. The black version with ring stickers is shown.',
    body,
    colors: ['#f2d21d', '#b3261e', '#f4f5f6', '#1f8a44'],
    cuts,
    grips: cuts.map((s, i) => ({ name: names[i], label: i < 4 ? `the ${names[i]} point` : `the ${names[i]} face`, group: i < 4 ? 'Points' : 'Faces', axis: i < 4 ? TETRA[i].v : neg(TETRA[i - 4].v), region: [[s, 1]], degrees: 120 })),
    // A piece lies between a point and a face that are neighbours, or on a face alone. Under them lie parts that turn with
    // one point alone, and the core.
    hollow: (sides) => {
      const on = sides.flatMap((s, i) => (s > 0 ? [i] : []));
      return !on.length || on.length > 2 || (on.length === 2 && !(on[0] < 4 && on[1] >= 4 && on[1] - 4 !== on[0]));
    },
    look: {
      ...TILES, border, corner: 0.012, round: 0.02, gap: 0.002,
      room: (p, { face, at }) => {
        const c = cornerOf(face, at);
        if (c !== null) return inside(p, face, c, outer) + border;
        const n = normalAt(body[face].s, p);
        return Math.min(...TETRA.flatMap((_, j) => (j === face ? [] : [-along(sharp[j], p, n), edgeGap(p, n, face, j)])));
      },
      trim: (p, { face, at }) => {
        const c = cornerOf(face, at);
        return c === null ? Infinity : border + Math.max(-inside(p, face, c, ring), inside(p, face, c, panel));
      },
    },
    core: { r: 0.95, color: '#0c0d0f' },
    scramble: 40,
    example: "U F' L D",
  };
};

const ghostPyraminx = (): Rest => {
  const { turn, cuts: d, pre: degrees } = FIT.ghostPyraminx;
  const r = rotvec(turn);
  // The tools name the corners top, back, right, left. The four planes meet in the mechanism's centre.
  const axes = TETRA.map((t) => mat3Vec(r, t.v));
  const own: number[] = [d[0], d[3], d[2], d[1]];
  const mean = own.reduce((a, b) => a + b) / 4;
  const c = axes.reduce((sum, v, i) => add(sum, scale(v, 0.75 * (own[i] - mean))), O);
  const base = tetra((v) => plane(v), undefined, r);
  const odd = hidden(base.grips[0], 'u', degrees);
  return {
    ...pyraRest, ...base,
    grips: [...base.grips, odd.grip],
    name: 'LeFun Ghost Pyraminx',
    kind: 'Halpern-Meier Tetrahedron',
    meta: 'LeFun · one colour',
    about: `A tetrahedron with four cuts through one point, a Halpern-Meier pyramid, that was tilted, shifted, given one odd turn of ${degrees}° and then cut down to a tetrahedron again. In the solved shape only that half can turn (${odd.lead}); once it stands right, everything does. It has one colour and is solved by shape.`,
    body: solid(TETRA_FACES, null, c),
    middle: neg(c),
    colors: ['#2b2d33'],
    pre: [pre(base.grips[0].axis, degrees, [[0, 1]])],
    look: { plastic: '#1fa3dc', border: 0.07, corner: 0.04, round: 0.05 },
    lead: [odd.lead],
    example: `${odd.lead} U L' R`,
  };
};

const mirrorPyraminx = (): Rest => {
  const [u, b, r, l] = FIT.mirrorPyraminx.cuts;
  const own: number[] = [u, l, r, b];
  const cut = own.reduce((s, h) => s + h) / 4;
  const c = TETRA.reduce((sum, t, i) => add(sum, scale(t.v, 0.75 * (own[i] - cut))), O);
  return {
    ...pyraRest, ...tetra((v) => plane(v, cut)),
    name: 'ShengShou Mirror Pyraminx',
    kind: "Jing's Pyraminx",
    meta: 'ShengShou · one colour',
    about: 'A Jing’s Pyraminx whose middle lies off the middle of the tetrahedron, so that all layers have different depths. Every face shows a triangle, three edges and three corners of its own sizes. It has one colour and is solved by shape.',
    body: solid(TETRA_FACES, null, c),
    middle: neg(c),
    colors: [SILVER],
    look: { ...FOIL, border: 0.07, corner: 0.045, round: 0.05 },
  };
};

const penrose = (): Rest => {
  const [d, r, l, f] = TETRA_FACES;
  const round = FIT.penrose.round;
  return {
    ...pyraRest, ...layered(),
    name: 'YuXin Penrose Pyraminx',
    meta: 'YuXin · Black Kylin · two colours',
    about: 'A Pyraminx with only two sides. Two opposite edges are rounded off, and each colour runs over its rounded edge from one face to the next. With two colours many pieces look alike, so there is more than one way to put them back.',
    body: [{ s: wedge(f, d, 1, round), color: 0 }, { s: wedge(l, r, 1, round), color: 1 }],
    colors: ['#d8232a', '#f4f5f6'],
    look: { ...TILES, border: 0.084, rim: 0.04, corner: 0.05, round: 0.045, ridge: 0.07 },
    views: { ...TETRA_VIEWS, corner: { dir: look(-50, 14), up: Y } },
  };
};

const pillowedPyraminx = (): Rest => {
  const r = FIT.pillowedPyraminx.ball;
  return {
    ...pyraRest, ...tetra((v) => plane(v, 1 / 3), (v) => plane(v, FIT.pillowedPyraminx.tip)),
    name: "Meffert's Pillowed Pyraminx",
    meta: "Meffert's · Adam G. Cowan",
    about: 'A Pyraminx with puffed-up faces: each is part of a large ball. The four corner layers and the four tips turn by thirds as on the flat one.',
    body: TETRA.map((t, i): Face => ({ s: ball(scale(t.v, r - 1), r), color: i })),
    colors: ['#1fb84a', '#f0641e', '#2f74d8', '#e6ea2e'],
    // Where the cuts would cross on the sharp edges of the balls there is nothing any more: the edges are round.
    hollow: (sides) => sides.some((v, i) => i > 3 && v > 0 && count(sides) > 1),
    look: { ...TILES, border: 0.06, rim: 0.098, corner: 0.05, round: 0.045, ridge: 0.13 },
  };
};

/** Half section of a layer round the top corner, from points on the face in front of it: x to the right, y up to the corner, from its middle. */
const onFace = (points: ReadonlyArray<readonly [number, number]>): [number, number][] =>
  points.map(([x, y]) => {
    const h = 1 / 3 + ((2 * Math.SQRT2) / 3) * y;
    return [Math.sqrt(1 + x * x + y * y - h * h), h];
  });
const arc = (r: number, from: number, to: number, n = 24): [number, number][] => Array.from({ length: n + 1 }, (_, i) => {
  const a = (from + ((to - from) * i) / n) * D;
  return [r * Math.cos(a), r * Math.sin(a)];
});
const MID_EDGE: readonly [number, number] = [Math.SQRT2 * Math.cos(30 * D), Math.SQRT2 * Math.sin(30 * D)];
const closed = (inside: number, points: [number, number][]): Profile => [[0, inside], ...points, [5, points[points.length - 1][1]], [5, 6], [0, 6]];
const count = (sides: readonly Side[]) => sides.slice(0, 4).filter((s) => s > 0).length;
/** Down, right, left, front of the FanXin photos. */
const FANXIN = { colors: ['#f4ee18', '#1c8fe0', '#e8202c', '#22d02c', '#eceadf'], meta: 'FanXin', look: bare(0.03, 0.006) };
/** From 0 to 1 in n steps, small ones first: a line past the middle of a face is steep there when it is turned about the axis. */
const eased = (n: number) => Array.from({ length: n + 1 }, (_, i) => (i / n) ** 2);

const pagoda = (): Rest => {
  const outline = closed(0.1, onFace(eased(24).map((t): [number, number] => [MID_EDGE[0] * t, 0.012 + (MID_EDGE[1] - 0.012) * t])));
  const top = 3 - 4 * FIT.pagoda.tip;
  const base = tetra((v) => spin(v, outline), (v) => plane(v, top));
  return {
    ...pyraRest, ...base, ...FANXIN,
    name: 'FanXin Pyraminx Mod V1',
    kind: 'Pagoda',
    look: bare(0.016, 0.0025),
    about: 'The “Little Pagoda”. Each of the four corners is a tip with a ring behind it, and the grooves of the rings only just meet in the middles of the faces. So nothing is ever exchanged: every tip and every ring is turned home by itself. It is a puzzle for beginners.',
    body: solid(TETRA_FACES, [0, 1, 2, 3]),
    hollow: (sides) => count(sides) !== 1,
    core: { r: 0.3, color: '#0c0d0f' },
    scramble: 12,
    example: "U l R' b",
  };
};

const windmill = (): Rest => {
  const { circle, arm, tail, post, sunk } = FIT.windmill;
  // The lower side of the right-hand leaf, along the arm that points down to the right, then up along the circle.
  const [c, s] = [Math.cos(-30 * D), Math.sin(-30 * D)];
  const leaf = (t: number): [number, number] => {
    const w = arm + ((tail - arm) * t) / circle;
    return [t * c - w * s, t * s + w * c];
  };
  const start = (arm * s) / (c + ((tail - arm) / circle) * s * -1) ;
  const line = eased(24).map((t) => leaf(start + (circle - start) * t)).map(([x, y]): [number, number] => [Math.max(0, x), y]);
  const end = Math.atan2(line[24][1], line[24][0]) / D;
  const outline = closed(0.3, onFace([...line.slice(0, 24), ...arc(circle, end, 30), MID_EDGE]));
  // A corner ends at the circles; between two leaves there would be a fin of it otherwise.
  const cap = onFace([...arc(circle, 30, 90)].reverse());
  const base = tetra((v) => spin(v, outline));
  return {
    ...pyraRest, ...base, ...FANXIN,
    cuts: [...base.cuts, ...TETRA.map((t) => spin(t.v, [[0, cap[0][1]], ...cap, [5, 1], [5, 6], [0, 6]]))],
    name: 'FanXin Pyraminx Mod V2',
    kind: 'Windmill',
    about: 'The “Little Windmill”. Every face has a round window with three leaves in it and white arms between them. Two leaves on neighbouring faces are one piece, an edge. The arms belong to the corners. A corner takes its three edges along, so it is solved like a Pyraminx without tips.',
    body: solid(TETRA_FACES, [0, 1, 2, 3]),
    hollow: (sides) => {
      const i = sides.findIndex((v) => v > 0);
      const capped = sides.slice(4).filter((v) => v > 0).length;
      return !(count(sides) === 1 ? capped === 1 && sides[4 + i] > 0 : count(sides) === 2 && !capped);
    },
    // The white cones between the leaves point at the corners and go round with them.
    posts: (sides) => {
      const i = sides.findIndex((v) => v > 0);
      if (count(sides) !== 1) return [];
      return TETRA_FACES.flatMap((n) => {
        if (dot(n, TETRA[i].v) < 0) return [];
        const out = normalize(sub(TETRA[i].v, scale(n, dot(n, TETRA[i].v))));
        const at = (along: number, r: number) => add(scale(n, 1 - sunk - r), scale(out, along));
        return [{ from: at(0.1 + post[0], post[0]), to: at(circle + 0.06, post[1]), r: [post[0], post[1]] as const, color: 4 }];
      });
    },
    core: { r: 0.7, color: '#0c0d0f' },
  };
};

const coin = (): Rest => {
  const { circle, dip } = FIT.coin;
  // A hollow side of the middle triangle, from its middle to the circle: an arc through both ends and the lowest point.
  const [ex, ey] = arc(circle, -30, -30, 1)[0];
  const lift = -dip - ey;
  const r = (ex * ex + lift * lift) / (2 * lift);
  const inner = eased(24).map((t): [number, number] => {
    const x = ex * t;
    return [x, -dip - r + Math.sqrt(r * r - x * x)];
  });
  const outline = closed(0, onFace([...inner, ...arc(circle, -30, 30).slice(1), MID_EDGE]));
  return {
    ...pyraRest, ...tetra((v) => spin(v, outline)), ...FANXIN,
    name: 'FanXin Pyraminx Mod V3',
    kind: 'Coin',
    about: 'The “Little Gold Coin”. Every face has a round coin with a hollow-sided triangle in the middle and three leaves round it. The triangle is a centre, two leaves on neighbouring faces are one edge. A corner takes three edges and three centres along, so it is solved like a Jing’s Pyraminx.',
    body: solid(TETRA_FACES, [0, 1, 2, 3]),
    hollow: (sides) => count(sides) < 1 || count(sides) > 3,
    core: { r: 0.3, color: '#eceadf' },
  };
};

const SPECS: Readonly<Record<RemoldId, () => Rest>> = {
  'qj-skewb-diamond': diamond,
  'qj-tetrakaidecahedron': tetrakaidecahedron,
  'qj-skewb-ultimate': ultimate,
  'mefferts-skewb-xtreme': xtreme,
  'qiyi-twisty-skewb': twisty,
  'moyu-fisher-skewb': fisher,
  'lee-mirror-skewb': mirrorSkewb,
  'fangcun-ghost-skewb': ghostSkewb,
  'mf8-skewskewb': skewskewb,
  'qiyi-sail-skewb': sail,
  'z-pillowed-skewb': pillowedSkewb,
  'qj-skewb-dodecahedron': qjDodeca,
  'qj-skewb-megaminx': qjMegaminx,
  'galaxy-icosaminx': icosaminx,
  'ghost-megaminx': ghostMegaminx,
  'ghost-gigaminx': ghostGigaminx,
  'lee-mirror-kilominx': mirrorKilominx,
  'evgeniy-bubbleminx': bubbleminx,
  'calvins-bai-niao': baiNiao,
  'megaminx-barrel-v1': () => barrel(false),
  'megaminx-barrel-v2': () => barrel(true),
  conaminx,
  'ahsoka-megaminx-ball': ahsoka,
  'traiphums-dinomorphix': dinomorphix,
  'lefun-ghost-pyraminx': ghostPyraminx,
  'shengshou-mirror-pyraminx': mirrorPyraminx,
  'yuxin-penrose-pyraminx': penrose,
  'mefferts-pillowed-pyraminx': pillowedPyraminx,
  'fanxin-pyraminx-v1': pagoda,
  'fanxin-pyraminx-v2': windmill,
  'fanxin-pyraminx-v3': coin,
  ...CUBES,
  ...CUBES2,
  ...SOLIDS,
  ...GHOST_SPECS,
};

export const specOf = (id: RemoldId): Spec => ({ id, ...SPECS[id]() });
