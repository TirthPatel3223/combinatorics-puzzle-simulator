/**
 * 3×3s and their kin with something odd about them: curved cuts (MFJS Pandora Cube, ShengShou Phoenix Cube, Meffert's Venus Cube), stickers
 * of several colours (Super Triangle Cube, Sloping Frame Cube, Bastinazo Cube), a cube inside a cube (LimCube Hollow XO Cube), a Skewb that
 * became a pyramid (Lee) and a flat Christmas tree. Where the numbers and colours come from: docs/cubicle-3x3-oddities.md.
 */

import { type Vec3, IDENTITY3, dot, normalize, scale } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, BLUE, CORNERS, CUBE, CUBE_GROUP, CUBE_VIEWS, D, EDGES, FACES, GREEN, ORANGE, PLAIN, RED, STICKERS, WHITE, X, Y, YELLOW, Z, aim, at, cubeBody, cutsOf, grip, keptBy, layers, neg, word } from '../kit';
import type { Face, Grip, InkCell, Side } from '../spec';
import { type P2, type Part, type Surf, allOf, anyOf, ball, cylinder, gap, lathe, plane } from '../surface';

// ------------------------------------------------------------------------------------------------ the nine stickers of a side

/** For each side of FACES the way to the right and up on it, seen from outside: on U the back is up, on D the front. */
const GRID: ReadonlyArray<{ readonly right: Vec3; readonly up: Vec3 }> = [
  { right: X, up: neg(Z) }, { right: X, up: Z }, { right: X, up: Y }, { right: neg(X), up: Y }, { right: neg(Z), up: Y }, { right: Z, up: Y },
];
type Sides = ReadonlyArray<readonly [s: Surf, side: Side]>;
interface Cell {
  /** Index into FACES. */
  readonly face: number;
  /** Row from the top, column from the left. */
  readonly row: number;
  readonly col: number;
  /** The way to its middle from that of the side. */
  readonly mid: Vec3;
  /** The part of the side it takes up. */
  readonly sides: Sides;
  readonly right: Vec3;
  readonly up: Vec3;
}
const THIRD = 1 / 3;
const NINE: readonly Cell[] = GRID.flatMap(({ right, up }, face) => [0, 1, 2].flatMap((row) => [0, 1, 2].map((col): Cell => {
  const along = (v: Vec3, k: number): Sides => (k ? [[plane(scale(v, k), THIRD), 1]] : [[plane(v, THIRD), -1], [plane(neg(v), THIRD), -1]]);
  const [x, y] = [col - 1, 1 - row];
  return { face, row, col, right, up, mid: scale([x * right[0] + y * up[0], x * right[1] + y * up[1], x * right[2] + y * up[2]], 2 / 3), sides: [...along(right, x), ...along(up, y)] };
})));
/** A direction on a side: a to the right and b up. */
const on = ({ right, up }: Pick<Cell, 'right' | 'up'>, a: number, b: number): Vec3 => [a * right[0] + b * up[0], a * right[1] + b * up[1], a * right[2] + b * up[2]];
const FLAT = (n: Vec3) => plane(n, THIRD);
const THREE = { cuts: cutsOf(...FACES.map(({ n }) => FLAT(n))), grips: layers(FLAT), scramble: 30 } as const;
const ANY = 'Every turn is possible at any time.';

/** The Super Triangle Cube: the dark and the light half of every sticker, and on each side the way to the dark one. */
const SHADES: ReadonlyArray<readonly [dark: string, light: string, toDark: P2]> = [
  ['#f5842e', '#ffb566', [1, 1]], ['#c21f28', '#ef6a63', [-1, -1]], ['#0a6fe0', '#74bdec', [-1, 1]], ['#14664a', '#5fae1e', [1, -1]], ['#f2c600', '#fbe837', [-1, 1]], ['#c9cdd2', '#f8f8f6', [1, -1]],
];
const triangles = (): Draft => ({
  ...CUBE, ...THREE, name: 'Super Triangle Cube 3×3', kind: '3×3', meta: 'Calvin’s Puzzle · 5.6 cm', example: "R U R' U'",
  about: `A 3×3 whose stickers are halved along a diagonal into a dark and a light shade of the side's colour. Every sticker shows which way up it is, so the centres have to be turned right as well. ${ANY}`,
  colors: SHADES.flatMap(([dark, light]) => [light, dark]), body: cubeBody.map((f, i): Face => ({ ...f, color: 2 * i })),
  ink: NINE.flatMap((c) => {
    const { face, mid, sides } = c;
    const n = normalize(on(c, ...SHADES[face][2]));
    const half = plane(n, dot(n, mid));
    // One sticker: its two colours meet without a border.
    return ([1, -1] as const).map((k): InkCell => ({ face, color: 2 * face + (k > 0 ? 1 : 0), sides: [...sides, [half, k]], drawn: sides, crop: [[half, k]] }));
  }),
  look: { ...STICKERS, border: 0.064, corner: 0.045, round: 0.045, ridge: 0.05 },
});

/**
 * The Sloping Frame Cube: a square line on every side, turned by `lean` degrees, parts an inner picture from an outer one. `outer` and
 * `inner` are half the sizes of the line's two edges, `cap` that of the sticker in the middle.
 */
export const FRAME = { lean: 9.9, outer: 0.723, inner: 0.598, cap: 0.261 };
/** What the inner part of every piece shows on the sides its name lists. */
const WITHIN: Readonly<Record<string, string>> = {
  URF: 'BOY', UFL: 'RBY', ULB: 'OGY', UBR: 'RGW', DFR: 'YGR', DLF: 'WBR', DBL: 'GOW', DRB: 'OBW',
  UR: 'GO', UF: 'RW', UL: 'BY', UB: 'GW', DR: 'WO', DF: 'OY', DL: 'BR', DB: 'OB', FR: 'WB', FL: 'RY', BL: 'GR', BR: 'YG',
};
/** The colours by their letters, in the order of FACES. */
const LETTERS = 'WYGBRO';
const NAMES = FACES.map(({ name }) => name).join('');
/** The sides whose layers a sticker is in, its own first. */
const layersOf = ({ face, mid }: Cell): string[] => [NAMES[face], ...FACES.filter(({ n }) => dot(n, mid) > 0.1).map(({ name }) => name)];
const slopingFrame = (): Draft => {
  const { lean, outer, inner, cap } = FRAME;
  const look = { plastic: '#3a373b', border: 0.072, corner: 0.03, round: 0.03, ridge: 0.05 };
  const [c, s] = [Math.cos(lean * D), Math.sin(lean * D)];
  return {
    ...CUBE, ...THREE, name: 'VK 3×3 Sloping Frame Cube (2 Solutions)', kind: '3×3', meta: 'VK · 5.6 cm', example: "R U R' U'",
    about: `A 3×3 with a slanting frame printed on every side. It has two solutions: either all that lies outside the frames matches the centres, as here, or all that lies inside them does; never both at once. ${ANY} The shops only show it scrambled, so some of the inner colours are worked out.`,
    colors: [WHITE, YELLOW, '#1fa04a', '#2360c4', RED, '#ff7f27'],
    ink: NINE.flatMap((cell): InkCell[] => {
      const { face, row, col, sides } = cell;
      const four = [on(cell, c, s), on(cell, -s, c), on(cell, -c, -s), on(cell, s, -c)];
      const square = (half: number) => four.map((n) => plane(n, half));
      const mid = (outer + inner) / 2;
      if (row === 1 && col === 1) return [{ face, sides, color: face, drawn: [cell.right, neg(cell.right), cell.up, neg(cell.up)].map((n) => [plane(n, cap + look.border), -1] as const) }];
      const names = layersOf(cell);
      const [piece, colours] = Object.entries(WITHIN).find(([name]) => name.length === names.length && names.every((k) => name.includes(k)))!;
      return [
        { face, color: face, sides: [...sides, [anyOf(...square(mid).map((p): Part => [p, 1])), -1]], drawn: [...sides, [anyOf(...square(outer - look.border).map((p): Part => [p, 1])), -1]] },
        { face, color: LETTERS.indexOf(colours[piece.indexOf(NAMES[face])]), sides: [...sides, ...square(mid).map((p) => [p, -1] as const)], drawn: [...sides, ...square(inner + look.border).map((p) => [p, -1] as const)] },
      ];
    }),
    look,
  };
};

/**
 * The Bastinazo Cube. A sticker is half as wide as `half` twice, with a disc, a square or a diamond in it. The 54 stickers side by side, rows
 * from the top: outer colour (Red, Orange, Green), inner colour (White, Grey, blacK), shape (Circle, Square, Diamond).
 */
export const BASTINAZO = { half: 0.217, disc: 0.123, square: 0.115, diamond: 0.107 };
const SIGNS: readonly string[] = [
  'Okd Ogs Rgc Rgd Rwc Gwc Rkc Gwc Ggs', 'Rks Ogd Gwd Okd Ogs Gkc Ows Ggc Gws', 'Gwc Rwd Rwc Owc Rgd Owd Owd Rwd Oks',
  'Rkd Rwd Rkc Rks Gkc Oks Okc Rkd Rws', 'Rgd Gks Ogd Rgs Gks Ggs Okc Owc Gws', 'Ggc Rgs Ggs Gkc Owd Gks Ggd Ogc Ogd',
];
const bastinazo = (): Draft => {
  const { half, disc, square, diamond } = BASTINAZO;
  const border = THIRD - half;
  const [blue, pink, yellow] = [0, 1, 2];
  const outer = 'ROG';
  const inner = 'wgk';
  return {
    ...CUBE, ...THREE, name: 'Grey Matter 3×3 Bastinazo Cube', kind: '3×3', meta: 'Calvin’s Puzzle · 5.6 cm', example: "R U R' U'",
    about: `Antonio Rodríguez Pérez's 3×3 with several puzzles in one. It can be solved by the colour of the plastic, as here, by the frames of the stickers, by the shapes in them or by the colours of the shapes, each in patterns of its own. ${ANY}`,
    colors: ['#35a7e6', '#f0459a', '#f3e63c', '#e0262b', '#ff8a1c', '#0d9150', '#f7f7f5', '#8b8f98', '#141214'],
    body: cubeBody.map((f, i): Face => ({ ...f, color: [blue, pink, pink, yellow, yellow, blue][i] })),
    ink: NINE.flatMap((cell): InkCell[] => {
      const { face, row, col, mid, sides } = cell;
      const [a, b, shape] = SIGNS[face].split(' ')[3 * row + col];
      const round = (list: readonly Vec3[], size: number): Surf[] => list.map((n) => plane(n, dot(n, mid) + size));
      const straight = [on(cell, 1, 0), on(cell, -1, 0), on(cell, 0, 1), on(cell, 0, -1)];
      const slanted = [on(cell, 1, 1), on(cell, -1, -1), on(cell, -1, 1), on(cell, 1, -1)].map(normalize);
      const n = FACES[face].n;
      const drawn = (by: number) => (shape === 'c' ? [cylinder(mid, n, disc + by)] : shape === 's' ? round(straight, square + by) : round(slanted, diamond + by));
      const edge = drawn(0);
      return [
        { face, color: 6 + inner.indexOf(b), sides: [...sides, ...edge.map((s) => [s, -1] as const)], drawn: [...sides, ...drawn(border).map((s) => [s, -1] as const)], level: 1, corner: 0.022 },
        { face, color: 3 + outer.indexOf(a), sides: [...sides, [allOf(...edge.map((s): Part => [s, -1])), 1]], drawn: sides },
      ];
    }),
    look: { plastic: '#2a2d33', border, corner: 0.065, round: 0.06, ridge: 0.05, inner: 0.03, through: true },
  };
};

// --------------------------------------------------------------------------------------------------------------- curved cuts

/**
 * The Pandora Cube's cut under a side. The slanting lines from the middle of one edge of the cube to that of the next are straight, and so are
 * the sides of the square in the middle: 1 - √(r² - 1) for a line x + y = 1 on a side, `flat` nearer the axis.
 */
export const PANDORA = { flat: 0.5 };
const pandoraCut = (a: Vec3): Surf => {
  const { flat } = PANDORA;
  const from = Math.hypot(1, 1 - flat);
  const line = Array.from({ length: 25 }, (_, i): P2 => {
    const x = 1 - flat + (flat * i) / 24;
    return [Math.hypot(1, x), 1 - x];
  });
  return { kind: 'lathe', a, line: [[0, flat], [from * 0.5, flat], ...line], by: 0 };
};
const pandora = (): Draft => ({
  ...CUBE, name: 'MFJS Pandora Cube', kind: '3×3', meta: 'MoFang JiaoShi · MoYu', example: "R U R' U'",
  about: `A 3×3 whose layers are not flat: their edges run aslant from the middle of one edge of the cube to the next. Every side shows four triangles in the corners, four more between them, and a square. ${ANY}`,
  colors: [BLUE, GREEN, RED, ORANGE, YELLOW, WHITE], cuts: cutsOf(...FACES.map(({ n }) => pandoraCut(n))), grips: layers(pandoraCut), scramble: 30,
  look: { ...STICKERS, border: 0.036, corner: 0.03, round: 0.02, ridge: 0.045 },
});

/** The Phoenix Cube: one profile, turned round the upright axis and the two diagonals of the top, makes all six cuts. Distance from the axis, height. */
export const PHOENIX: readonly P2[] = [[0, 0.505], [0.93, 0.507], [1.02, 0.53], [1.27, 0.72], [1.33, 0.62], [1.42, 0.6]];
const phoenix = (): Draft => {
  const r = Math.SQRT1_2;
  /** The mechanism's sides: the front one looks over the front left edge, the right one over the front right. */
  const turned: Readonly<Record<string, Vec3>> = { U: Y, D: neg(Y), F: [-r, 0, r], B: [r, 0, -r], R: [r, 0, r], L: [-r, 0, -r] };
  const sideways = (v: Vec3): Vec3 => [r * v[0] - r * v[2], v[1], r * v[0] + r * v[2]];
  const cut = (a: Vec3): Surf => lathe(a, PHOENIX);
  const cuts = cutsOf(...FACES.map(({ name }) => cut(turned[name])));
  const where: Readonly<Record<string, string>> = { F: 'front left', B: 'back right', R: 'front right', L: 'back left' };
  const grips = layers((n) => cut(sideways(n))).map((g): Grip => ({ ...g, axis: sideways(g.axis), label: where[g.name] ? `layer over the ${where[g.name]} edge` : g.label }));
  return {
    ...CUBE, name: 'ShengShou Phoenix Cube', kind: '3×3 shape mod', meta: 'ShengShou · 5.7 cm', example: "R U R' U'",
    about: `Bai Niao Chao Feng: a Fisher Cube with cuts that sweep like wings. The mechanism stands at 45° in the cube, so a turn of an upright layer changes the shape. It has only three colours, one for each layer. ${ANY}`,
    body: cubeBody.map((f): Face => ({ ...f, color: 1 })), colors: ['#f7d40a', '#6fcf4c', '#d0112b'],
    dye: (p) => (gap(cuts[0].s, p) > 0 ? 0 : gap(cuts[1].s, p) > 0 ? 2 : 1),
    cuts, grips, group: keptBy(CUBE_GROUP, cuts), shifts: true, scramble: 40,
    views: { ...CUBE_VIEWS, edge: { dir: aim(45), up: Y } },
    look: { ...PLAIN, round: 0.03, ridge: 0.05, inner: 0.03 },
  };
};

/** The Venus Cube, 1 from its centre to the middle of a side: the radius of the balls its sides are cut from, and the profile of its cuts. */
export const VENUS: { readonly r: number; readonly line: readonly P2[] } = { r: 5.63, line: [[0, 0.33], [0.94, 0.33], [1.02, 0.398], [1.06, 0.45], [1.18, 0.233], [1.23, 0.278], [1.36, 0.535]] };
const venusCut = (a: Vec3): Surf => lathe(a, VENUS.line);
const venus = (): Draft => ({
  ...CUBE, name: 'Meffert’s Venus Cube', kind: '3×3', meta: 'Meffert’s · 2011', example: "R U R' U'",
  about: `Evgeniy Grigoriev's Fluffy Cube: a puffed-up 3×3 whose layers end in waves, so that the edges have waists and the centres are stars. ${ANY}`,
  body: FACES.map(({ n }, i): Face => ({ s: ball(scale(n, 1 - VENUS.r), VENUS.r), color: i })), colors: ['#c2e01c', '#f03da5', '#1546c8', '#23b04c', '#fb4a1c', '#ff951c'],
  cuts: cutsOf(...FACES.map(({ n }) => venusCut(n))), grips: layers(venusCut), scramble: 30,
  look: { ...STICKERS, border: 0.05, corner: 0.024, round: 0.026, ridge: 0.05 },
});

// ------------------------------------------------------------------------------------------------------- a cube in a cube

/**
 * The Hollow XO Cube: the ball-shaped hollow that opens as a round hole in every side, the ball the parts inside are rounded to, how far the
 * stickers of the frame stay from a hole, how far from the middle those inside reach, and the holes in the parts, their floor from the centre.
 */
export const XO = { hollow: 1.268, ball: 1.256, petal: 0.677, brim: 0.018, pin: 0.12, floor: 0.6 };
const hollowXo = (): Draft => {
  const { hollow, ball: size, petal, brim, pin, floor } = XO;
  const border = 0.052;
  const shell = ball([0, 0, 0], hollow);
  const corner = (c: string) => plane(at(c), 1 / Math.sqrt(3));
  return {
    ...CUBE, name: 'LimCube Hollow XO Cube', kind: 'Dino Cube', meta: 'LimCube · 2022 · 6 cm', example: "UFR UFL UFR' UFL'",
    about: `Guan Yang's cube in a cube. The outer one never moves; through its round holes one sees the twelve parts of a Dino Cube, each with a petal on two sides. They are turned with a finger or a pen: three at a time, round a corner, by 120 degrees. ${ANY}`,
    body: [...cubeBody, ...cubeBody.map((f, i): Face => ({ ...f, inner: true, trim: [[cylinder([0, 0, 0], FACES[i].n, petal + border), -1]] })), { s: ball([0, 0, 0], size), color: 0, inner: true, bare: true }],
    colors: [WHITE, '#ffe81a', '#0fa336', '#0b46a8', '#c9283a', '#f58a2c'],
    // Between the parts, in the corners, are the feet the three round a corner turn on.
    hidden: true,
    shell, cuts: [{ s: shell }, ...CORNERS.map((c) => ({ s: corner(c), within: [[0, -1]] as const }))],
    windows: EDGES.map((e) => ({ s: allOf([cylinder([0, 0, 0], at(e), pin), -1], [plane(at(e), floor), 1]), at: scale(normalize(at(e)), size - 0.1), inner: true })),
    grips: CORNERS.map((c) => grip(c, `the three parts round the ${word(c)} corner`, 'Corners', at(c), [[corner(c), 1], [shell, -1]], 120)),
    look: { ...STICKERS, border, brim, corner: 0.02, round: 0.02, ridge: 0.04 }, scramble: 30,
  };
};

// ------------------------------------------------------------------------------------------------------------- other shapes

/** The pyramid: its height, and that of the point where the four cuts of the Skewb meet, half an edge of the base being 1. */
export const TOWER = { height: 95 / 42.5, middle: Math.SQRT2 / 3 };
const tower = (): Draft => {
  const { height, middle } = TOWER;
  const lean = Math.SQRT2;
  const round: ReadonlyArray<readonly [name: string, label: string, n: Vec3]> = [['F', 'front', Z], ['R', 'right', X], ['B', 'back', neg(Z)], ['L', 'left', neg(X)]];
  const axis = (n: Vec3, up: number): Vec3 => normalize([lean * n[0], up, lean * n[2]]);
  return {
    name: 'Lee Pyramid Pentahedron Tower (3×3)', kind: 'Skewb', meta: 'Lee · 2022 · 8.5 cm', example: "UF UR UF' UR'",
    about: `Lee Zhen Xing's pyramid looks like a 3×3 from below, but it is a Skewb: four cuts go through one point, and eight halves turn by 120 degrees. Most turns change the shape. ${ANY}`,
    body: [...round.map(([, , n], i): Face => ({ s: plane([height * n[0], 1, height * n[2]], (height - middle) / Math.hypot(height, 1)), color: i })), { s: plane(neg(Y), middle), color: 4 }],
    colors: ['#ffd21a', '#ff7a2e', '#16934f', '#e3322f', '#1c3fb0'],
    cuts: cutsOf(...round.map(([, , n]) => plane(axis(n, 1), 0))),
    grips: ([[1, 'U', 'upper', 'Upper halves'], [-1, 'D', 'lower', 'Lower halves']] as const).flatMap(([up, k, where, group]) =>
      round.map(([name, label, n]) => grip(k + name, `${where} ${label} half`, group, axis(n, up), [[plane(axis(n, up), 0), 1]], 120))),
    group: CUBE_GROUP.filter((m) => m[4] > 0.5), offset: [0, middle - height / 2, 0],
    views: { corner: { dir: aim(32, 16), up: Y }, face: { dir: aim(0, 5), up: Y }, edge: { dir: aim(45, 5), up: Y } },
    look: { ...STICKERS, border: 0.034, corner: 0.03, round: 0.024, ridge: 0.035 }, shifts: true, scramble: 22,
  };
};

/**
 * The Christmas tree, half as wide as its lowest branches being 1. Each tier: half its width at the top and at the bottom, and where those are;
 * then the trunk, half its thickness, and the ring for a string: its middle, its outer and inner radius and half its width.
 */
export const TREE = {
  tiers: [[0.113, 0.44, 0.963, 0.336], [0.324, 0.681, 0.336, -0.336], [0.548, 1, -0.336, -1.187]], trunk: [0.216, -1.412], thick: 0.4,
  ring: { at: [0.062, 1.045, 0] as Vec3, out: 0.115, hole: 0.06, wide: 0.032 },
} as const;
const tree = (): Draft => {
  const { tiers, trunk, thick, ring } = TREE;
  const [front, back, right, left, below] = [0, 1, 2, 3, 4];
  const box = (part: number, top: number, bottom: number, bare: boolean): Face[] => [
    { s: plane(Z, thick), color: front, part, bare }, { s: plane(neg(Z), thick), color: back, part, bare },
    { s: plane(Y, top), color: front, part, bare: true }, { s: plane(neg(Y), -bottom), color: below, part, bare: part !== 2 },
  ];
  const cuts = [plane(X, 0), plane(Y, tiers[0][3]), plane(Y, tiers[1][3])];
  const flip = (name: string, label: string, group: string, axis: Vec3, region: Grip['region']) => grip(name, label, group, axis, region, 180, name === 'E' ? 1 : 2);
  return {
    name: 'Z Christmas Tree 3×2×1', kind: 'Cuboid', meta: 'ZCube · 2016 · 7.2 cm', example: 'U R D R',
    about: `Laura Plourde's Christmas tree: a 1×2×3 whose three tiers and two halves turn over by 180 degrees. Turning a half over puts wide branches on top, so the shape changes with almost every scramble. ${ANY}`,
    body: [
      ...tiers.flatMap(([a, b, top, bottom], part): Face[] => [
        ...box(part, top, bottom, false),
        ...([[X, right], [neg(X), left]] as const).map(([n, color]): Face => {
          const v: Vec3 = [n[0] * (top - bottom), b - a, 0];
          return { s: plane(v, ((top - bottom) * a + (b - a) * top) / Math.hypot(top - bottom, b - a)), color, part };
        }),
      ]),
      ...box(3, tiers[2][3] + 0.001, trunk[1], true), { s: plane(X, trunk[0]), color: right, part: 3, bare: true }, { s: plane(neg(X), trunk[0]), color: left, part: 3, bare: true },
      { s: cylinder(ring.at, X, ring.out), color: front, part: 4, bare: true, loose: true }, { s: plane(X, ring.at[0] + ring.wide), color: front, part: 4, bare: true, loose: true }, { s: plane(neg(X), ring.wide - ring.at[0]), color: front, part: 4, bare: true, loose: true },
    ],
    holes: [allOf([cylinder(ring.at, X, ring.hole), -1], [plane(Y, tiers[0][2]), 1])],
    colors: ['#8fd61c', '#f4461e', '#1a93e0', '#f4f4f1', '#f6e02a'], cuts: cutsOf(...cuts),
    grips: [
      flip('U', 'top tier', 'Tiers', Y, [[cuts[1], 1]]),
      flip('E', 'middle tier', 'Tiers', Y, [[cuts[1], -1], [cuts[2], 1]]),
      flip('D', 'bottom tier', 'Tiers', neg(Y), [[cuts[2], -1]]),
      flip('R', 'right half', 'Halves', X, [[cuts[0], 1]]),
      flip('L', 'left half', 'Halves', neg(X), [[cuts[0], -1]]),
    ],
    group: [IDENTITY3], views: { corner: { dir: aim(32, 20), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(90), up: Y } },
    look: { ...STICKERS, plastic: BLACK, border: 0.068, corner: 0.045, round: 0.03, ridge: 0.045 }, shifts: true, scramble: 24,
  };
};

export const ODDITIES: Family = {
  'mfjs-pandora-cube': pandora,
  'super-triangle-cube-3x3': triangles,
  'vk-3x3-sloping-frame-cube-2-solutions': slopingFrame,
  'grey-matter-3x3-bastinazo-cube': bastinazo,
  'lee-pyramid-pentahedron-tower-3x3': tower,
  'z-christmas-tree-3x2x1': tree,
  'shengshou-phoenix-cube': phoenix,
  'limcube-hollow-xo-cube': hollowXo,
  'mefferts-venus-cube': venus,
};
