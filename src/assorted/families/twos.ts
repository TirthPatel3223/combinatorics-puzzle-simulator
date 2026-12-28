/**
 * Ten puzzles that turn like a 2x2x2, or nearly: three cuts through the middle, square to each other, in other solids (the QiYi
 * 2x2 FTO has the four cuts of a Skewb). Where the numbers come from: docs/twos.md; tools/twos measures them on shop photos.
 */

import { type Vec3, IDENTITY3, add, axisAngleMat3, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { BLACK, BLUE, CUBE, CUBE_GROUP, D, type Draft, FACES, type Family, GREEN, HALVES, ORANGE, RED, SKEWBS, STICKERS, WHITE, X, Y, YELLOW, Z, aim, cutsOf, grip, groupOf, neg } from '../kit';
import type { Cut, Face, Grip, InkCell, Mark, Side, Spec } from '../spec';
import { type P2, type Surf, ball, cylinder, plane } from '../surface';

const THREE = [plane(X, 0), plane(Y, 0), plane(Z, 0)] as const;
/** A ball in the middle, and cuts that end at it. */
const riding = (radius: number, cuts: readonly Surf[]): Cut[] => [{ s: ball([0, 0, 0], radius) }, ...cuts.map((s): Cut => ({ s, within: [[0, 1]] }))];

function sail(): Draft {
  return {
    ...CUBE, name: 'QiYi Sail 2×2', kind: '2×2×2', meta: 'QiYi · 50 mm · black, stickered',
    about: 'The plain 2×2×2 of QiYi’s Sail (启航) series: eight corners, no centres and no edges. The corners are rounded so far that a diamond opens in the middle of every side.',
    colors: [BLUE, GREEN, WHITE, YELLOW, RED, ORANGE],
    cuts: riding(0.45, THREE), grips: HALVES,
    look: { plastic: BLACK, border: 0.052, corner: 0.1, round: 0.03, ridge: 0.06, inner: 0.11 },
    scramble: 12, example: "R U R' U'",
  };
}

// ---------------------------------------------------------------- LevinStone

/** Half the width of the small end (that of the big one is 1), the height, where the cuts meet above the middle, and how far they lean, in radians. */
export const LEVIN = { top: 0.7608, height: 2.0253, center: -0.2098, lean: 1.1405 };
function levinstone(): Draft {
  const { top, height, center, lean } = LEVIN;
  const k = (1 - top) / height;
  /** Towards the green and orange edge, and across it: the mirror plane of the puzzle is one of its cuts. */
  const edge = normalize([1, 0, 1]);
  const front = normalize(sub(scale(edge, Math.sin(lean)), scale(Y, Math.cos(lean))));
  const up = normalize(add(scale(edge, Math.cos(lean)), scale(Y, Math.sin(lean))));
  const right = cross(up, front);
  const side = (n: Vec3): Surf => {
    const l = Math.hypot(1, k);
    return plane(add(n, [0, k, 0]), ((1 + top) / 2 - k * center) / l);
  };
  const axes = [['U', 'top', up], ['D', 'bottom', neg(up)], ['F', 'front', front], ['B', 'back', neg(front)], ['R', 'right', right], ['L', 'left', neg(right)]] as const;
  return {
    name: 'LevinStone 2×2', kind: '2×2×2 mod', meta: 'Xsquared · ZePuzzles · 3D printed, tiled',
    about: 'A 2×2×2 leaning inside a block of stone: a cube that narrows towards one end. One of its cuts runs through two opposite edges of the block, the other two climb at 65° and 25°, and all three meet on the axis. No two turns look alike, and almost every one breaks the block’s shape.',
    body: [plane(Y, height / 2 - center), plane(neg(Y), height / 2 + center), ...[Z, neg(Z), X, neg(X)].map(side)].map((s, color) => ({ s, color })),
    colors: [YELLOW, WHITE, GREEN, BLUE, ORANGE, RED], offset: [0, center, 0],
    cuts: riding(0.3, [plane(right), plane(up), plane(front)]),
    grips: axes.map(([name, label, n]) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2)),
    group: [IDENTITY3],
    look: { ...STICKERS, border: 0.056, corner: 0.03, round: 0.03, ridge: 0.05 },
    views: { corner: { dir: aim(-45, 27), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(45, 12), up: Y } },
    shifts: true, scramble: 14, example: "R U R' U'",
  };
}

// ---------------------------------------------------------------- Square Wheel

/** Half the width of a layer, how high it stands on the cube's side, and the radius of the black disc under it. */
export const WHEEL = { half: 0.692, high: 0.374, disc: 0.97 };
/** Where a layer's cuts run, in degrees from the direction the next side lies in. */
const SQ1 = [15, 75, 105, 165];
/** A hair above the cube, so that its sides stay whole. */
const LIFTED = 1.003;
function squareWheel(): Draft {
  const { half, high, disc } = WHEEL;
  const layers = FACES.map(({ n }) => plane(n, LIFTED));
  /** The two directions along a side. */
  const along = (n: Vec3): readonly [Vec3, Vec3] => (n[1] ? [X, Z] : n[2] ? [X, Y] : [Z, Y]);
  const blocks = FACES.flatMap(({ n }, i): Face[] => [
    { s: plane(n, 1 + high), color: i, part: i + 1 },
    { s: plane(neg(n), 0.4), color: i, part: i + 1, bare: true },
    ...FACES.flatMap(({ n: m }, j): Face[] => (Math.abs(dot(m, n)) < 0.5 ? [{ s: plane(m, half), color: j, part: i + 1 }] : [])),
  ]);
  const parts = FACES.flatMap(({ n }, i): Cut[] => {
    const [u, w] = along(n);
    return SQ1.map((a) => ({ s: plane(add(scale(u, -Math.sin(a * D)), scale(w, Math.cos(a * D)))), within: [[i, 1]] }));
  });
  return {
    ...CUBE, name: 'Square Wheel 2×2', kind: '2×2×2 + Square-1', meta: 'Ji · 3D printed',
    about: 'A 2×2×2 with a layer of a Square-1 on each of its six sides: four corners of 60° and four edges of 30°. In the solved puzzle every edge lies across a cut of the 2×2×2, so nothing but the six layers can turn. A half is free once the four layers it cuts through are turned by 15° (or on to any place where their cuts line up), and it takes half of each along. So the layers trade pieces and lose their shape, as on a Square-1.',
    body: [...FACES.map(({ n }, i): Face => ({ s: plane(n, 1), color: i, trim: [[cylinder([0, 0, 0], n, disc), 1]] })), ...blocks],
    colors: [RED, ORANGE, WHITE, YELLOW, '#7ac70c', BLUE],
    cuts: [...layers.map((s) => ({ s })), ...THREE.map((s): Cut => ({ s, within: layers.map((_, i) => [i, -1] as const) })), ...parts],
    grips: [
      ...HALVES,
      ...FACES.map(({ name, label, n }) => grip(`w${name}`, `${label} Square-1 layer`, 'Square-1 layers', n, [[plane(n, LIFTED), 1]], 15, 3)),
    ],
    look: { ...STICKERS, border: 0.045, corner: 0.02, round: 0.02, ridge: 0.02 },
    shifts: true, bandaged: true, wheels: 'Square-1 layers', scramble: 12, example: "wU wD wF wB R wR3 R'",
  };
}

// ---------------------------------------------------------------- XingLun Star

/** How far out the hollows over the cube's corners lie, where the twelve points lie at (1, 1, 0). */
export const HOLLOW = 0.6;
function star(): Draft {
  const a = (1 - HOLLOW) / HOLLOW;
  // Three crossed blocks with four points each: about the axis `k` the planes a|k| + |other| = 1.
  // It ends at the hollows, inside the other two.
  const body = [X, Y, Z].flatMap((k, i): Face[] =>
    FACES.flatMap(({ n }, color): Face[] => (Math.abs(dot(n, k)) > 0.5 ? [{ s: plane(n, HOLLOW), color, part: i, bare: true }] : [1, -1].map((s): Face => ({ s: plane(add(n, scale(k, s * a)), 1 / Math.hypot(1, a)), color, part: i })))),
  );
  return {
    ...CUBE, name: 'XingLun Star 2×2', kind: '2×2×2 mod', meta: 'XingLun · 62 g · stickerless',
    about: 'A 2×2×2 in the shape of a star with twelve points, close to Escher’s solid: the points stand over the middles of the cube’s edges and the corners are hollow. Each side of the cube is folded into eight triangles of one colour. It keeps its shape and solves like a 2×2×2.',
    body, colors: [WHITE, YELLOW, '#ff9a0a', RED, '#19c22d', '#1479e0'],
    cuts: riding(0.5, THREE), grips: HALVES,
    look: { plastic: '#c93a1c', border: 0, corner: 0, round: 0.03, ridge: 0.03, inner: 0.26, skin: 'paint', through: true, parted: true },
    scramble: 12, example: "R U R' U'",
  };
}

// ---------------------------------------------------------------- QiYi 2x2 FTO

function fto(): Draft {
  // White, purple, blue and orange meet in the point in front, then green, red, grey and yellow behind.
  const signs = [[-1, 1, 1], [1, 1, 1], [-1, -1, 1], [1, -1, 1], [1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]] as const;
  const s3 = 1 / Math.sqrt(3);
  return {
    name: 'QiYi 2×2 FTO', kind: 'Skewb Diamond', meta: 'QiYi · 56 mm between sides · tiled',
    about: 'It looks like a small face-turning octahedron but turns like a Skewb: four cuts through the middle, each parallel to two sides, so half the puzzle turns by 120° about any side. Six points with four tiles and eight triangles in the middles of the sides. Also known as the Skewb Diamond.',
    body: signs.map((v, color) => ({ s: plane([v[0], v[1], v[2]], s3), color })),
    colors: ['#f3f1ea', '#a63cc4', '#1450b4', '#ff7a1f', '#1fae3e', '#dc3a3a', '#5d5f66', '#c3d600'],
    cuts: cutsOf(plane([1, 1, 1]), plane([-1, 1, 1]), plane([1, 1, -1]), plane([-1, 1, -1])),
    grips: SKEWBS.map((g) => ({ ...g, label: g.label.replace('round the', 'on the').replace('corner', 'side'), group: 'Halves' })),
    group: CUBE_GROUP,
    look: { ...STICKERS, border: 0.034, corner: 0.035, round: 0.022, ridge: 0.034, inner: 0.03 },
    views: { corner: { dir: aim(24, 21), up: Y }, face: { dir: normalize([1, 1, 1]), up: Y }, edge: { dir: normalize([1, 0, 1]), up: Y } },
    scramble: 14, example: "UFR UFL' DFR UFR'",
  };
}

// ---------------------------------------------------------------- DianSheng House

/** Half the depth of the roof (half its width is 1) and its height; half the width of the square base, and its height. */
export const HOUSE = { deep: 0.725, high: 1, base: 0.725, low: 0.72 };
/** The side walls are as yellow as the front, but their picture is another one: they count as a colour of their own. */
const [ROOF, WALL, CREAM, NOSE, INK, TONGUE, CHEEK, DOOR, FRAME, GLASS, SILL, KNOB, PURPLE, TILE, BOARD, SIDE] = Array.from({ length: 16 }, (_, i) => i);
const HOUSE_COLORS = ['#1f8fd0', '#f7cf10', '#fdf6da', '#e02a1c', '#1c1c22', '#f0788c', '#f3a878', '#b5541c', '#d9791c', '#8fdcf2', '#f0b40a', '#ffd23a', '#8f4fc0', '#1674ae', '#8a3d12', '#f7cf10'];

/** A picture on a flat side: shapes in (right, up) from the point `o`, each printed on the side of the line right = 0 it is on. */
function printed(o: Vec3, right: Vec3, up: Vec3, split: number | null, shapes: ReadonlyArray<readonly [color: number, outline: readonly P2[]]>): Mark[] {
  const clip = (q: readonly P2[], s: Side): P2[] =>
    q.flatMap((a, i): P2[] => {
      const b = q[(i + 1) % q.length];
      const [x, y] = [s * a[0] - split!, s * b[0] - split!];
      return [...(x >= 0 ? [a] : []), ...(x >= 0 !== y >= 0 ? [[a[0] + ((b[0] - a[0]) * x) / (x - y), a[1] + ((b[1] - a[1]) * x) / (x - y)] as P2] : [])];
    });
  // Later shapes lie over earlier ones; lines of one colour share a level.
  let level = -1;
  let last = -1;
  return shapes.flatMap(([color, outline]) => {
    if (color !== last) level++;
    last = color;
    const own = split === null ? [outline] : [clip(outline, 1), clip(outline, -1)];
    return own.filter((q) => q.length > 2).map((q): Mark => {
      const [x, y] = [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
      return { at: add(o, add(scale(right, x), scale(up, y))), dir: right, up, half: 0, r: 0, color, level, poly: q.map((p): P2 => [p[0] - x, p[1] - y]) };
    });
  });
}
const oval = (x: number, y: number, a: number, b = a, from = 0, to = 360): P2[] => {
  const n = Math.max(6, Math.round((to - from) / 12));
  return Array.from({ length: to - from < 360 ? n + 1 : n }, (_, i): P2 => { const t = (from + ((to - from) * i) / n) * D; return [x + a * Math.cos(t), y + b * Math.sin(t)]; });
};
const box = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function house(): Draft {
  const { deep, high, base, low } = HOUSE;
  const diagonal = [normalize([1, 0, 1]), normalize([1, 0, -1])] as const;
  /** Thin lines from point to point. */
  const line = (color: number, half: number, ...at: P2[]): [number, P2[]][] =>
    at.slice(1).map(([x, y], i): [number, P2[]] => {
      const [u, v] = [x - at[i][0], y - at[i][1]];
      const [s, c] = [(-v * half) / Math.hypot(u, v), (u * half) / Math.hypot(u, v)];
      return [color, [[at[i][0] - s, at[i][1] - c], [x - s, y - c], [x + s, y + c], [at[i][0] + s, at[i][1] + c]]];
    });
  /** Rows of round tiles, as far as the sticker goes. */
  const tiles = (isOn: (x: number, y: number) => boolean): [number, P2[]][] =>
    Array.from({ length: 12 }, (_, row) => Array.from({ length: 14 }, (_, k) => oval((k - 6.5 + (row % 2) / 2) * 0.18, row * 0.14 - 0.72, 0.09, 0.055, 180, 360)))
      .flat()
      .flatMap((arc) => arc.slice(3).filter((_, i) => i % 3 === 0).flatMap((to, i) => (isOn(...to) && isOn(...arc[3 * i]) ? line(TILE, 0.0045, arc[3 * i], to) : [])));
  const clown: [number, readonly P2[]][] = [
    [CREAM, oval(0, 0.56, 0.24, 0.27)], [CREAM, oval(-0.2, 0.42, 0.21, 0.16)], [CREAM, oval(0.2, 0.42, 0.21, 0.16)], [CREAM, oval(0, 0.35, 0.2, 0.13)],
    [CHEEK, oval(-0.29, 0.41, 0.075, 0.055)], [CHEEK, oval(0.29, 0.41, 0.075, 0.055)],
    [INK, oval(-0.105, 0.565, 0.068, 0.092)], [INK, oval(0.105, 0.565, 0.068, 0.092)], [CREAM, oval(-0.105, 0.565, 0.06, 0.084)], [CREAM, oval(0.105, 0.565, 0.06, 0.084)],
    [INK, oval(-0.082, 0.545, 0.036, 0.05)], [INK, oval(0.082, 0.545, 0.036, 0.05)],
    ...line(INK, 0.013, [-0.2, 0.7], [-0.14, 0.735], [-0.08, 0.72]), ...line(INK, 0.013, [0.08, 0.72], [0.14, 0.735], [0.2, 0.7]),
    [TONGUE, [...oval(0, 0.15, 0.085, 0.1, 180, 360), [0.085, 0.31], [-0.085, 0.31]]], ...line(INK, 0.011, ...oval(0, 0.4, 0.23, 0.1, 195, 345)), [NOSE, oval(0, 0.44, 0.078, 0.078)],
  ];
  const window = (x: number, w: number): [number, P2[]][] => {
    const [low, mid, top] = [-0.56, -0.33, -0.13];
    const [r, h] = [w - 0.035, top - mid - 0.03];
    return [
      [FRAME, [...oval(x, mid, w, top - mid, 0, 180), [x - w, low], [x + w, low]]],
      [GLASS, [...oval(x + 0.012, mid + 0.012, r - 0.012, h, 0, 90), [x + 0.012, mid + 0.012]]], [GLASS, [...oval(x - 0.012, mid + 0.012, r - 0.012, h, 90, 180), [x - 0.012, mid + 0.012]]],
      [GLASS, box(x + 0.012, low + 0.02, x + r, mid - 0.012)], [GLASS, box(x - r, low + 0.02, x - 0.012, mid - 0.012)],
      [FRAME, box(x - w - 0.05, low - 0.035, x + w + 0.05, low)],
    ];
  };
  const door = (x: number): [number, P2[]][] => {
    const arch = (w: number, top: number): P2[] => [...oval(x, -0.3, w, top + 0.3, 0, 180), [x - w, -0.655], [x + w, -0.655]];
    return [[SILL, arch(0.245, -0.075)], [DOOR, arch(0.19, -0.125)], ...[-0.095, 0, 0.095].flatMap((u) => line(BOARD, 0.004, [x + u, -0.65], [x + u, u ? -0.17 : -0.135])), [KNOB, oval(x + 0.14, -0.5, 0.03)]];
  };
  const boards = [-0.18, -0.3, -0.42, -0.54].flatMap((y) => line(FRAME, 0.0035, [-0.67, y], [0.67, y]));
  /** The wall that looks this way; its picture is on one piece. */
  const wall = (n: Vec3, shapes: [number, P2[]][]) => printed(scale(n, base), cross(Y, n), Y, null, [...boards, ...shapes]);
  const gable = (n: Vec3) => {
    const o = scale(n, deep);
    const cut = 0.012;
    return [...printed(o, cross(Y, n), Y, 0.04, tiles((x, y) => y > 0.05 && Math.abs(x) < 1 - y - 0.1)), ...printed(o, cross(Y, n), Y, cut, clown)];
  };
  /** The banner on both slopes, across the cut in the middle; heights run along the slope. */
  const slope = (s: Side) => {
    const n = normalize([s * high, 1, 0]);
    const right = cross(Y, [s, 0, 0]);
    const roof = tiles((x, y) => Math.abs(x) < deep - 0.05 && Math.abs(y) < Math.hypot(1, high) / 2 - 0.06);
    return [...printed([s * 0.5, high * 0.5, 0], right, cross(n, right), 0.04, roof), ...printed([s * 0.5, high * 0.5, 0], right, cross(n, right), 0.012, [
      [TONGUE, [[-0.34, -0.5], [0.36, -0.42], [0.36, -0.02], [-0.34, -0.1]]], [CREAM, [[-0.3, -0.46], [0.32, -0.385], [0.32, -0.06], [-0.3, -0.135]]],
      [PURPLE, [[-0.02, -0.28], [0.1, -0.36], [0.22, -0.24], [0.1, -0.14]]], [GLASS, [[-0.28, -0.3], [-0.2, -0.4], [-0.12, -0.28], [-0.2, -0.18]]],
      [KNOB, oval(-0.22, 0.02, 0.1)], [CREAM, oval(-0.22, 0.16, 0.075)], [FRAME, oval(-0.22, 0.24, 0.085, 0.05)], [NOSE, oval(-0.22, 0.155, 0.02)], [PURPLE, oval(-0.33, 0.33, 0.06, 0.075)], [FRAME, oval(-0.22, 0.42, 0.055, 0.07)],
    ])];
  };
  const half = ({ name, label, n }: (typeof FACES)[number]) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2);
  const slanted = high / Math.hypot(high, 1);
  return {
    name: 'DianSheng 2×2 House (Circus)', kind: '2×2×2 mod', meta: 'DianSheng · 2026 · printed stickers',
    about: 'A circus house with a clown’s face in its gables. The roof is cut along the ridge and across it, but the walls below are cut through their corners, 45° away: in the solved house only the roof and the walls can turn. Turn the walls by 45° under the roof (d) and all cuts line up; from then on it is a 2×2×2 that changes its shape with every turn. The same 45° back at the end closes the house again.',
    body: [
      { s: plane([high, 1, 0], slanted), color: ROOF, part: 0 }, { s: plane([-high, 1, 0], slanted), color: ROOF, part: 0 },
      { s: plane(Z, deep), color: ROOF, part: 0 }, { s: plane(neg(Z), deep), color: ROOF, part: 0 }, { s: plane(neg(Y), 0), color: ROOF, part: 0, bare: true },
      ...[Z, neg(Z), X, neg(X)].map((n): Face => ({ s: plane(n, base), color: n[2] ? WALL : SIDE, part: 1 })),
      { s: plane(neg(Y), low), color: SILL, part: 1 }, { s: plane(Y, 0), color: WALL, part: 1, bare: true },
    ],
    colors: HOUSE_COLORS,
    marks: [
      ...gable(Z), ...gable(neg(Z)), ...slope(1), ...slope(-1),
      ...wall(Z, [...door(-0.34), ...window(0.33, 0.23)]), ...wall(neg(Z), [...door(-0.34), ...window(0.33, 0.23)]),
      ...wall(X, window(0, 0.23)), ...wall(neg(X), window(0, 0.23)),
    ],
    cuts: [{ s: plane(Y, 0) }, { s: plane(X, 0), within: [[0, 1]] }, { s: plane(Z, 0), within: [[0, 1]] }, ...diagonal.map((n): Cut => ({ s: plane(n, 0), within: [[0, -1]] }))],
    grips: [...FACES.map(half), grip('d', 'walls by 45°', 'Walls by 45°', neg(Y), [[plane(Y, 0), -1]], 45, 0)],
    group: groupOf([axisAngleMat3(Y, 180 * D)]),
    look: { ...STICKERS, border: 0.036, corner: 0.03, round: 0.024, ridge: 0.034 },
    views: { corner: { dir: aim(-32, 16), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(-45, 30), up: Y } },
    shifts: true, bandaged: true, opening: 'd', scramble: 14, example: "d R U R' U' d'",
  };
}

// ---------------------------------------------------------------- Lefun Dart

/** Where the notches between the points lie (these reach 1), half the thickness, and the radius of the disc. */
export const DART = { notch: Math.sqrt(3) - 1, h: 0.364, disc: 0.326 };
function dart(): Draft {
  const { h, notch } = DART;
  const disc = cylinder([0, 0, 0], Y, DART.disc);
  const ring = (side: Side): Grip['region'] => [[plane(Y, 0), side], [disc, 1]];
  // From a point straight to the notch beside it.
  const lean = Math.atan2(1 - notch * Math.cos(30 * D), notch * Math.sin(30 * D)) / D;
  const reach = Math.cos(lean * D);
  const body = [30, 90, 150].flatMap((t, k): Face[] => [
    ...[0, 180].flatMap((far, j) => [1, -1].map((s): Face => ({ s: plane(aim(t + far + s * lean), reach), color: 2 + k + 3 * j, part: k + 1 }))),
    ...[90, -90].map((s): Face => ({ s: plane(aim(t + s), notch / 2), color: 0, part: k + 1, bare: true })),
    { s: plane(Y, h), color: 0, part: k + 1 }, { s: plane(neg(Y), h), color: 1, part: k + 1 },
  ]);
  // The cuts between the points run from notch to notch; the disc is split along one of them.
  const spokes = [90, 150, 210].map((a) => plane(aim(a), 0));
  const split = aim(30);
  const layer = (name: string, label: string, axis: Vec3, side: Side) => grip(name, label, 'Rings', axis, ring(side), 60, 2);
  return {
    name: 'Lefun 2×2 Dart', kind: 'Cheese', meta: 'Lefun · 61 g · 2018 · stickerless',
    about: 'A two-layer cheese in the shape of a star with six points, round a disc that is split in two. A ring of six points turns in sixths and leaves the disc behind; half the star turns over along the split of the disc, and nowhere else. Every point has its own colour.',
    body,
    // Top, bottom, then the points from front right on.
    colors: ['#b4dc05', '#1f4f9c', '#ff7412', '#a3a196', '#f2f3f0', '#d9222f', '#b80a72', '#e6e600'],
    cuts: [{ s: disc }, { s: plane(Y, 0), within: [[0, 1]] }, ...spokes.map((s): Cut => ({ s, within: [[0, 1]] })), { s: spokes[2], within: [[0, -1]] }],
    grips: [layer('U', 'top ring', Y, 1), layer('D', 'bottom ring', neg(Y), -1), grip('/', 'half beside the split', 'Halves', split, [[plane(split, 0), 1]], 180, 1)],
    group: groupOf([axisAngleMat3(Y, 180 * D), axisAngleMat3(split, 180 * D)]),
    views: { corner: { dir: aim(0, 40), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: aim(0, 10), up: Y } },
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.042, ridge: 0.036, inner: 0.03, skin: 'paint', through: true, parted: true },
    slice: '/', scramble: 13, example: "U / D2 / U' D /",
  };
}

// ---------------------------------------------------------------- Horror Mirror

/** Where the three cuts lie, from the middle of the cube. */
export const HORROR = [0.187, -0.09, 0.387] as const;
/** The stickers of a common 2x2x2 on the wrong corners: per piece the colours of its top or bottom, front or back, and right or left. */
export const HORROR_STICKERS = {
  UFR: 'BYO', UFL: 'OWG', UBR: 'YOG', UBL: 'WBO', DFR: 'BYR', DFL: 'WRB', DBR: 'RWG', DBL: 'YGR',
} as const;
function horror(): Draft {
  const letters = 'WYGBRO';
  const ink = Object.entries(HORROR_STICKERS).flatMap(([corner, three]): InkCell[] =>
    [...corner].map((c, i): InkCell => ({
      face: FACES.findIndex((f) => f.name === c),
      color: letters.indexOf(three[i]),
      sides: [...corner].filter((_, j) => j !== i).map((o) => [plane(FACES.find((f) => f.name === o)!.n, 0), 1] as const),
    })),
  );
  return {
    ...CUBE, name: "Calvin's Horror Mirror 2×2", kind: 'Mirror cube', meta: "SuperSede · Calvin's Puzzle · 57 mm",
    about: 'A mirror cube with two solutions. The three cuts miss the middle, so all eight pieces differ in size and the cube loses its shape with the first turn. It also has the six colours of a common 2×2×2, but on the wrong pieces: while the shape is a cube the colours are mixed, and while every side has one colour the shape is not a cube. The model starts, and counts as solved, as a cube.',
    body: FACES.map(({ n }, i) => ({ s: plane(n, 1 - dot(n, HORROR)), color: i })), offset: [HORROR[0], HORROR[1], HORROR[2]],
    colors: ['#eceef0', '#e6b800', '#12803a', '#1259c0', '#c0202a', '#f0641c'], ink,
    cuts: riding(0.3, THREE), grips: HALVES, group: [IDENTITY3],
    look: { ...STICKERS, border: 0.045, corner: 0.05, round: 0.024, ridge: 0.03 },
    shifts: true, scramble: 14, example: "R U R' U'",
  };
}

// ---------------------------------------------------------------- dodecahedra

const PHI = (1 + Math.sqrt(5)) / 2;
/** The sides of a dodecahedron whose three cuts through the middle are the planes of the axes: every side is halved by one of them. */
const SIDES = ([[0, 1, PHI], [0, -1, PHI], [-PHI, 0, 1], [-1, PHI, 0], [1, PHI, 0], [PHI, 0, 1], [1, -PHI, 0], [-1, -PHI, 0], [-PHI, 0, -1], [0, 1, -PHI], [PHI, 0, -1], [0, -1, -PHI]] as Vec3[]).map(normalize);
const MINX_GROUP = groupOf([axisAngleMat3(X, 180 * D), axisAngleMat3(Y, 180 * D), axisAngleMat3(normalize([1, 1, 1]), 120 * D)]);
const MINX_VIEWS = (n: Vec3, up: Vec3): Spec['views'] => ({ corner: { dir: normalize(add(n, scale(up, 0.45))), up }, face: { dir: n, up }, edge: { dir: normalize(add(SIDES[0], SIDES[1])), up: Y } });

function lanlan(): Draft {
  return {
    name: 'LanLan 2×2 Dodecahedron', kind: '2×2×2 mod', meta: 'LanLan · black, stickered',
    about: 'A 2×2×2 inside a dodecahedron. The three cuts halve all twelve sides, so every one of the eight corners carries three half pentagons, three narrow ones and a whole vertex. A dodecahedron looks the same after half a turn but not after a quarter, so a quarter turn of a half breaks the shape.',
    body: SIDES.map((n, color) => ({ s: plane(n, 1), color })),
    colors: ['#4a1a8c', '#8fc4f0', '#f07cc0', '#dfe600', '#fbfbfb', '#8fd8b4', '#d02030', '#ff8a1a', '#1f8f3a', '#2340b0', '#8a8f96', '#7a3a1a'],
    cuts: riding(0.35, THREE), grips: HALVES, group: MINX_GROUP, views: MINX_VIEWS(SIDES[0], normalize([-0.35, 1, 0])),
    look: { ...STICKERS, border: 0.06, corner: 0.06, round: 0.03, ridge: 0.055 },
    shifts: true, scramble: 14, example: "R U R' U'",
  };
}

/** How far from the middle the twelve sides are cut off, where they lie at 1, and the radius of the ring on every centre. */
export const MINX = { cut: 0.694, ring: 0.148 };
function witeden(): Draft {
  const { cut, ring } = MINX;
  const caps = SIDES.map((n) => plane(n, cut));
  /** The fifteen mirror planes of the solid: through the middle, square to the line between two sides that touch, or along it. */
  const mirrors: Vec3[] = [];
  SIDES.forEach((a, i) => SIDES.slice(i + 1).forEach((b) => {
    if (dot(a, b) < 0.4) return;
    const n = normalize(sub(a, b));
    if (!mirrors.some((m) => Math.abs(dot(m, n)) > 0.9999)) mirrors.push(n);
  }));
  const over = (p: Vec3) => SIDES.reduce((k, n) => k + (dot(n, p) > cut ? 1 : 0), 0);
  // Corners and edges are cut by every mirror plane that meets them, a centre only by the one of the 2x2x2.
  const where = (n: Vec3) => (p: Vec3): boolean => {
    const k = over(p);
    if (k > 1) return true;
    return k === 1 && [X, Y, Z].some((a) => Math.abs(dot(a, n)) > 0.9999 && Math.abs(dot(a, SIDES.find((s) => dot(s, p) > cut)!)) < 1e-6);
  };
  const colors = ['#1a7a2e', '#1f86d6', '#7a2fa6', '#f1f2f0', '#c01818', '#f3df3a', '#686c70', '#f2571c', '#fbb80c', '#1c35a8', '#f48fd0', '#5fcf2a'];
  const shade = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.72).toString(16).padStart(2, '0')).join('')}`;
  // The ring moulded round the middle of every side, half of it on each half of the centre.
  const rings = SIDES.flatMap((n, i): Mark[] => {
    const line = [X, Y, Z].find((a) => Math.abs(dot(a, n)) < 1e-6)!;
    const w = cross(n, line);
    const thick = 0.008;
    return [0, 180].flatMap((from) => Array.from({ length: 14 }, (_, k): Mark => {
      const at = (t: number, r: number): P2 => [r * Math.cos(t * D), r * Math.sin(t * D)];
      const [a, b] = [from - 87 + (174 * k) / 14, from - 87 + (174 * (k + 1)) / 14];
      const quad = [at(a, ring - thick), at(a, ring + thick), at(b, ring + thick), at(b, ring - thick)];
      const [mx, my] = at((a + b) / 2, ring);
      return { at: add(scale(n, 1), add(scale(line, mx), scale(w, my))), dir: line, up: w, half: 0, r: 0, color: 12 + i, poly: quad.map(([x, y]): P2 => [x - mx, y - my]) };
    }));
  });
  return {
    name: 'WitEden 2×2 Megaminx', kind: 'Megaminx + 2×2×2', meta: 'WitEden · after Greg’s and Felix’s 2×2 Megaminx · stickerless',
    about: 'A Megaminx that is also a 2×2×2 Dodecahedron. Its twelve sides turn by 72°, and half the puzzle turns by 90° along any of three cuts, as long as the lines on the centres it runs through match up. For that every corner is cut into six pieces and every edge into four, while each centre has just one line. A quarter turn of a half leaves the dodecahedron out of shape, and only the sides that do not reach across it can still turn.',
    body: SIDES.map((n, color) => ({ s: plane(n, 1), color })), colors: [...colors, ...colors.map(shade)], marks: rings,
    cuts: [...caps.map((s): Cut => ({ s })), ...mirrors.map((n): Cut => ({ s: plane(n, 0), where: where(n) }))],
    grips: [
      ...HALVES.map((g) => ({ ...g, rank: 1 })),
      ...PLACES.map(({ name, label, n }) => grip(name, label, 'Sides', n, [[plane(n, cut), 1]], 72, 2)),
    ],
    group: MINX_GROUP, views: MINX_VIEWS(SIDES[0], normalize([1, 0.12, 0])),
    look: { plastic: BLACK, border: 0, corner: 0, round: 0.018, ridge: 0.02, inner: 0.012, skin: 'paint', through: true },
    shifts: true, bandaged: true, wheels: 'Sides', scramble: 24, example: "R RU R' UR FU2",
  };
}
/**
 * Where a side can be: the twelve of the solid, then the twelve a quarter turn of a half takes them to. Each is named after the two
 * sides of a cube it looks to, first the one it looks to more.
 */
const PLACES = [PHI, -PHI].flatMap((first) =>
  FACES.flatMap(({ name, label, n }) =>
    FACES.flatMap((to) => {
      // Of a cube's twenty-four such directions a dodecahedron has every other one.
      const m = normalize(add(scale(n, PHI), to.n));
      return Math.abs(dot(n, to.n)) < 0.5 && SIDES.some((s) => dot(s, m) > 0.9999) === first > 0 ? [{ name: name + to.name, label: `side at the ${label}, towards the ${to.label}`, n: m }] : [];
    }),
  ),
);

export const TWOS: Family = {
  'qiyi-sail-2x2': sail,
  'zepuzzles-levinstone-2x2': levinstone,
  'square-wheel-2x2-ji-mod': squareWheel,
  'xinglun-star-2x2': star,
  'qiyi-2x2-fto': fto,
  'diansheng-2x2-house-circus': house,
  'lefun-2x2-dart': dart,
  'calvins-horror-mirror-2x2': horror,
  'witeden-2x2-megaminx': witeden,
  'lanlan-2x2-dodecahedron': lanlan,
};
