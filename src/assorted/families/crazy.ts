/**
 * Crazy cubes: a circle is cut into the faces of an ordinary cube. On a "0" face the parts inside the circle stay where they are
 * when the face turns, on a "1" face they go along; when a neighbour turns, its share of the circle goes with it either way.
 *
 *   3x3x3: what stays, stays with the middle layer, so a middle layer takes the circles of the 0 faces beside it along.
 *   4x4x4, 5x5x5: the circles belong to the second layer.
 *   2x2x2, 3x3x2: there is no middle layer; one corner is glued to the mechanism and the circles stay with it (carry.ts).
 */

import { type Vec3, add, axisAngleMat3, cross, scale } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, COLORS, CUBE, CUBE_GROUP, CUBE_VIEWS, D, FACES, PLAIN, STICKERS, X, Y, Z, at, cutsOf, diagonal, grip, groupOf, neg } from '../kit';
import type { AssortedId } from '../ids';
import type { Cut, Face, Grip, InkCell, Mark } from '../spec';
import { type Part, type Surf, allOf, anyOf, ball, cone, cylinder, plane } from '../surface';

/**
 * Fitted to the photos (tools/assorted/crazyfit.py), half an edge being 1. `r`: radius of the circle on the face. `cuts`: the layers'
 * cuts under a face, outermost first. `bulge`: how far the middle of a puffed-up face stands out.
 */
export interface CrazySize {
  r: number;
  cuts: readonly number[];
  bulge?: number;
  /** Half the thickness of the 3x3x2. */
  half?: number;
}
const third = [1 / 3];
export const CRAZY_SIZES: Partial<Record<AssortedId, CrazySize>> = {
  'mf8-crazy-2x2-plus-type-000': { r: 0.774, cuts: [0] },
  'mf8-crazy-2x2-plus-type-001': { r: 0.774, cuts: [0] },
  'mf8-crazy-2x2-plus-type-011': { r: 0.774, cuts: [0] },
  'shengshou-crazy-2x2': { r: 0.825, cuts: [0] },
  'shengshou-full-function-crazy-2x2': { r: 0.567, cuts: [0] },
  'super-crazy-2x2': { r: 0.741, cuts: [0] },
  'dayan-mf8-crazy-3x3-2-faces': { r: 0.785, cuts: third },
  'dayan-mf8-crazy-3x3-4-faces': { r: 0.785, cuts: third },
  'dayan-mf8-crazy-3x3-plus-mercury': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-venus': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-earth': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-mars': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-jupiter': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-saturn': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-uranus': { r: 0.78, cuts: third },
  'dayan-mf8-crazy-3x3-plus-neptune': { r: 0.78, cuts: third },
  'shengshou-crazy-3x3': { r: 0.55, cuts: [0.357], bulge: 0.08 },
  'calvins-full-function-crazy-3x3-center-locking': { r: 0.537, cuts: [0.36], bulge: 0.063 },
  'diansheng-crazy-3x3x2': { r: 0.762, cuts: third, half: 2 / 3 },
  'shengshou-crazy-4x4': { r: 0.433, cuts: [0.5, 0] },
  'shengshou-crazy-4x4-v2': { r: 0.775, cuts: [0.525, 0], bulge: 0.06 },
  'shengshou-crazy-4x4-v3': { r: 0.85, cuts: [0.444, 0], bulge: 0.08 },
  'shengshou-crazy-5x5-v1': { r: 0.423, cuts: [0.62, 0.255], bulge: 0.055 },
  'shengshou-crazy-5x5-v2': { r: 0.485, cuts: [0.62, 0.213], bulge: 0.055 },
  'shengshou-crazy-5x5-v3': { r: 0.75, cuts: [0.515, 0.172], bulge: 0.067 },
  'shengshou-crazy-5x5-v4': { r: 0.82, cuts: [0.452, 0.151], bulge: 0.045 },
};

type Name = (typeof FACES)[number]['name'];
const ALL: readonly Name[] = FACES.map((f) => f.name);

/** The puffed-up face n: its edges still meet at 1, its middle stands `bulge` further out. */
const dome = (n: Vec3, bulge: number): Surf => {
  const r = (1 + bulge * bulge) / (2 * bulge);
  return ball(scale(n, 1 + bulge - r), r);
};
/** Round the axis of a face; it meets the face in a circle of the radius r. */
function circleOf(n: Vec3, { r, bulge }: CrazySize): Surf {
  const R = bulge ? (1 + bulge * bulge) / (2 * bulge) : 0;
  const height = bulge ? 1 + bulge - R + Math.sqrt(R * R - r * r) : 1;
  return cone(n, Math.atan(r / height) / D);
}

interface Plan {
  readonly size: CrazySize;
  /** Faces with a circle; all of them if not given. */
  readonly round?: readonly Name[];
  /** Those whose circle stays when the face turns. */
  readonly still: readonly Name[];
}

function cutsFor({ size, round = ALL }: Plan): Cut[] {
  const planes = FACES.flatMap(({ n }) => size.cuts.map((d) => ({ n, d }))).filter(({ n, d }) => d > 0 || n[0] + n[1] + n[2] > 0);
  const cuts: Cut[] = cutsOf(...planes.map(({ n, d }) => plane(n, d)));
  // A circle only goes through the outermost layer.
  for (const { n } of FACES.filter((f) => round.includes(f.name))) {
    const own = planes.findIndex((p) => p.d === size.cuts[0] && Math.abs(p.n[0] * n[0] + p.n[1] * n[1] + p.n[2] * n[2]) > 0.5 && (p.d === 0 || p.n[0] * n[0] + p.n[1] * n[1] + p.n[2] * n[2] > 0));
    const same = planes[own].n[0] + planes[own].n[1] + planes[own].n[2] === n[0] + n[1] + n[2];
    cuts.push({ s: circleOf(n, size), within: [[own, same ? 1 : -1]] });
  }
  return cuts;
}

const beyond = (n: Vec3, d: number): Part => [plane(n, d), 1];
const before = (n: Vec3, d: number): Part => [plane(n, d), -1];

function gripsFor({ size, still, round = ALL }: Plan): Grip[] {
  const [outer, inner] = size.cuts;
  const circle = (n: Vec3) => circleOf(n, size);
  const stays = (n: Vec3) => still.some((f) => at(f).every((x, i) => x === n[i]));
  const two = size.cuts.length === 1 && outer === 0;
  const faces = FACES.map(({ name, label, n }) =>
    grip(name, two ? `${label} half` : `${label} layer`, two ? 'Halves' : round.length === 6 ? 'Faces' : round.includes(name) ? 'Faces with a circle' : 'Faces without a circle', n, two || !stays(n) ? [beyond(n, outer)] : [beyond(n, outer), [circle(n), 1]], 90, 2),
  );
  if (two) return faces;
  /** A slab, with the circles that lie on it. */
  const slab = (slabs: readonly Part[], circles: readonly Vec3[]): Grip['region'] => (circles.length ? [[anyOf([allOf(...slabs), -1], ...circles.map((n): Part => [circle(n), -1])), -1]] : slabs);
  const second = inner === undefined ? [] : FACES.map(({ name, label, n }) => grip(`2${name}`, `second layer from the ${label}`, 'Second layers', n, slab([before(n, outer), beyond(n, inner)], stays(n) ? [n] : []), 90, 1));
  const mid = size.cuts[size.cuts.length - 1];
  const middle =
    mid === 0
      ? []
      : ([['M', 'left', X], ['E', 'bottom', Y], ['S', 'front', Z]] as const).map(([name, side, n]) => ({
          ...grip(name, `middle layer, turning like the ${side}`, 'Middle layers', name === 'S' ? n : neg(n), slab([before(n, mid), before(neg(n), mid)], size.cuts.length === 1 ? [n, neg(n)].filter(stays) : []), 90, 1),
          ...(round.length < 6 ? { among: stays(n) ? 'middles with circles' : 'middles without' } : {}),
        }));
  return [...faces, ...second, ...middle];
}

const puffed = (bulge: number): readonly Face[] => FACES.map(({ n }, i) => ({ s: dome(n, bulge), color: i }));
/** The rotations that take the top and bottom of a box to themselves or each other. */
const BOX_GROUP = groupOf([axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 180 * D)]);

type Texts = Pick<Draft, 'name' | 'meta' | 'about' | 'example'>;
function crazy(plan: Plan, texts: Texts, more: Partial<Draft> = {}): Draft {
  const { size } = plan;
  return {
    ...CUBE,
    ...(size.bulge ? { body: puffed(size.bulge) } : {}),
    group: plan.round && plan.round.length < 6 ? BOX_GROUP : CUBE_GROUP,
    kind: 'Crazy cube',
    cuts: cutsFor(plan),
    grips: gripsFor(plan),
    look: PLAIN,
    // Where a circle just clears a crossing of two cuts, the real pieces leave the sliver out: a small hole.
    crumb: 5e-4,
    scramble: size.cuts.length > 1 ? 60 : 40,
    ...texts,
    ...more,
  };
}

// ---------------------------------------------------------------- printed signs

const shade = (hex: string, by: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('')}`;

const INKED = [...COLORS, BLACK, '#c51c28', '#0f8f41'];
const DARK = 6;
/** The digits 0 and 1 in a row on the white face, the red side upwards as on the real signs; `colors` = the ink of each. */
function digits(text: string, middle: Vec3, height: number, colors: readonly number[]): Mark[] {
  const [up, right] = [X, Z];
  return [...text].flatMap((c, i): Mark[] => {
    const p = add(middle, scale(right, (i - (text.length - 1) / 2) * height * 0.78));
    const color = colors[i % colors.length];
    const [half, r, line] = [height * 0.2, height * 0.3, height * 0.11];
    return c === '1'
      ? [{ at: p, dir: up, half: height / 2 - line, r: line, color }]
      : [
          { at: p, dir: up, half, r, color },
          { at: p, dir: up, half, r: r - 1.7 * line, color: 0, level: 1 },
        ];
  });
}
/** A planet's sign: its code over a block in its colour, the last of the inks. */
const sign = (code: string): Mark[] => [
  ...digits(code, [0.14, 1, 0], 0.13, [DARK]),
  ...[-3, -1, 1, 3].map((k): Mark => ({ at: [-0.08, 1, k * 0.028], dir: X, half: 0.09, r: 0.032, color: INKED.length })),
];
/** The padlock printed on a middle, upright beside `up`. */
function lock(n: Vec3, up: Vec3, height: number, own: number): Mark[] {
  const right = cross(up, n);
  const p = (x: number, y: number) => add(scale(n, height), add(scale(right, x), scale(up, y)));
  return [
    { at: p(0, 0.045), dir: up, half: 0.02, r: 0.052, color: DARK },
    { at: p(0, 0.045), dir: up, half: 0.02, r: 0.03, color: own, level: 1 },
    ...[-0.032, 0, 0.032].map((y): Mark => ({ at: p(0, y - 0.06), dir: right, half: 0.058, r: 0.024, color: DARK, level: 2 })),
    { at: p(0, -0.052), dir: up, half: 0, r: 0.016, color: own, level: 3 },
    { at: p(0, -0.072), dir: up, half: 0.016, r: 0.007, color: own, level: 3 },
  ];
}

// ---------------------------------------------------------------- the 2x2x2s

/** The corner across from the three faces whose circles can stay. */
const GLUED = {
  /** mf8: blue, orange and yellow; the code stands for white, red and green. */
  mf8: { corner: at('DBL'), codes: ['U', 'R', 'F'] as const },
  /** ShengShou, Calvin: yellow, red and green; white, orange and blue stay. */
  shengshou: { corner: at('DFR'), codes: ['U', 'L', 'B'] as const },
};
const halves = (id: AssortedId, make: keyof typeof GLUED, code: string, texts: Texts, more: Partial<Draft> = {}): Draft => {
  const { corner, codes } = GLUED[make];
  const still = codes.filter((_, i) => code[i] === '0');
  return crazy({ size: CRAZY_SIZES[id]!, still }, texts, { carry: { corner, still: still.map(at) }, ...more });
};

const listed = (faces: readonly Name[]): string => {
  const names = faces.map((f) => ({ U: 'white', D: 'yellow', F: 'green', B: 'blue', R: 'red', L: 'orange' })[f]);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};
const plus = (id: AssortedId, code: '000' | '001' | '011'): Draft => {
  const still = GLUED.mf8.codes.filter((_, i) => code[i] === '0');
  return halves(
    id, 'mf8', code,
    {
      name: `Crazy 2×2 Plus · ${code}`, meta: 'mf8 + DaYan', example: "R U R' F2",
      about: `When solved, the circle${still.length > 1 ? 's' : ''} of the ${listed(still)} face${still.length > 1 ? 's' : ''} stay${still.length > 1 ? '' : 's'} behind when the face turns. The blue, orange and yellow corner is glued to the mechanism: wherever it goes, the faces across from it are the ones whose circles can stay.`,
    },
    // The real sign shows the code on a small cube: white in black, red and green in their own colours.
    { colors: INKED, marks: digits(code, [0.3, 1, 0.33], 0.13, [DARK, 7, 8]) },
  );
};

/** Calvin's stickers: every sticker has a rim that shows the colour of the side it lies beside. */
function rimmed(size: CrazySize, look: { rim: number; band: number; border: number }): InkCell[] {
  const { rim, band, border } = look;
  const round = (n: Vec3, r: number) => circleOf(n, { ...size, r });
  return FACES.flatMap(({ n }, face): InkCell[] => {
    const sides = FACES.flatMap((f, color) => (Math.abs(f.n[0] * n[0] + f.n[1] * n[1] + f.n[2] * n[2]) < 0.5 ? [{ t: f.n, color }] : []));
    const inner = size.r - border - band;
    const edge = 1 - border - rim;
    /** Between the two diagonals beside a side. */
    const wedge = (t: Vec3, wide: number): Part[] => {
      const u = cross(n, t);
      return [1, -1].map((k): Part => [plane(diagonal(t, 1, u, k), -wide), 1]);
    };
    return [
      { face, sides: [[round(n, inner), -1]], drawn: [[round(n, inner + border), -1]] },
      ...sides.map(({ t, color }): InkCell => ({ face, color, sides: [[round(n, inner), 1], [round(n, size.r), -1], ...wedge(t, 0)], drawn: [[round(n, inner - border), 1], ...wedge(t, border)] })),
      { face, sides: [[round(n, size.r), 1], ...sides.map(({ t }): Part => [plane(t, edge), -1])], drawn: sides.map(({ t }): Part => [plane(t, edge + border), -1]) },
      ...sides.map(({ t, color }): InkCell => ({ face, color, sides: [[round(n, size.r), 1], [plane(t, edge), 1], ...wedge(t, 0)], drawn: [[plane(t, edge - border), 1], ...wedge(t, border)] })),
    ];
  });
}

const superCrazy = (): Draft => {
  const size = CRAZY_SIZES['super-crazy-2x2']!;
  const border = 0.045;
  return halves(
    'super-crazy-2x2', 'shengshou', '000',
    { name: 'Super Crazy 2×2', meta: "Calvin's Puzzle", example: "R U R' F2", about: 'Every sticker has a rim in the colours of the sides beside it, so each part of a circle has one right place. Three circles stay behind when their faces turn; one corner is glued to the mechanism and decides which.' },
    { look: { ...STICKERS, border, corner: 0.012 }, ink: rimmed(size, { rim: 0.1, band: 0.09, border }) },
  );
};

const freeCircles = (): Draft => {
  const id = 'shengshou-crazy-2x2';
  const size = CRAZY_SIZES[id]!;
  const draft = crazy({ size, still: [] }, {
    name: 'ShengShou Crazy 2×2', meta: 'ShengShou', example: "R u R' U2", about: 'A 2×2×2 with a disc in every face. The discs turn by themselves too: hollows for the fingertips help. A half takes its own disc along.',
  });
  const discs = FACES.map(({ name, label, n }) => grip(name.toLowerCase(), `${label} disc`, 'Discs', n, [[circleOf(n, size), -1]], 90, 3));
  // A hollow for a fingertip in every part of a disc: its raised rim, drawn as two thin rings.
  const colors = [...COLORS, ...COLORS.map((c) => shade(c, 0.78))];
  const hollows = FACES.flatMap(({ n }, i): Mark[] => {
    const [u, w] = [X, Y, Z].filter((v) => Math.abs(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) < 0.5);
    return [1, -1].flatMap((a) => [1, -1].flatMap((b): Mark[] => {
      const p = add(n, add(scale(u, a * 0.41), scale(w, b * 0.41)));
      return [0.2, 0.186, 0.14, 0.126].map((r, level): Mark => ({ at: p, dir: u, half: 0, r, color: level % 2 ? i : i + 6, level }));
    }));
  });
  return { ...draft, colors, marks: hollows, grips: [...draft.grips, ...discs], look: { ...STICKERS, border: 0.024, corner: 0.02 } };
};

// ---------------------------------------------------------------- the 3x3x3s

const PLANETS = {
  mercury: { ink: '#e0a01e', code: '1', turning: ['U'] },
  venus: { ink: '#e87722', code: '101', turning: ['U', 'D'] },
  earth: { ink: '#3f9b35', code: '11', turning: ['U', 'F'] },
  mars: { ink: '#e8502a', code: '111', turning: ['U', 'F', 'D'] },
  jupiter: { ink: '#3c8fc4', code: '0', still: ['U'] },
  saturn: { ink: '#8a6bb0', code: '010', still: ['U', 'D'] },
  uranus: { ink: '#45b3a8', code: '00', still: ['U', 'F'] },
  neptune: { ink: '#35a7cf', code: '000', still: ['U', 'F', 'R'] },
} as const satisfies Record<string, { readonly ink: string; readonly code: string; readonly turning?: readonly Name[]; readonly still?: readonly Name[] }>;

const planet = (key: keyof typeof PLANETS): Draft => {
  const p: { ink: string; code: string; turning?: readonly Name[]; still?: readonly Name[] } = PLANETS[key];
  const still = p.still ?? ALL.filter((f) => !p.turning!.includes(f));
  const turning = ALL.filter((f) => !still.includes(f));
  const few = still.length <= turning.length ? still : turning;
  return crazy(
    { size: CRAZY_SIZES[`dayan-mf8-crazy-3x3-plus-${key}`]!, still },
    {
      name: `Crazy 3×3 Plus · ${key[0].toUpperCase()}${key.slice(1)}`, meta: 'DaYan + mf8', example: "R U R' U'",
      about: `One of eight Crazy 3×3 Plus cubes named after the planets. ${few === still ? `The circle${few.length > 1 ? 's' : ''} of the ${listed(few)} side${few.length > 1 ? 's' : ''} stay${few.length > 1 ? '' : 's'} behind when the side turns; all others go along.` : `The circle${few.length > 1 ? 's' : ''} of the ${listed(few)} side${few.length > 1 ? 's go' : ' goes'} along when the side turns; all others stay behind.`} The white middle shows its code.`,
    },
    { colors: [...INKED, p.ink], marks: sign(p.code), scramble: few === still && still.length < 3 ? 40 + 40 / still.length : 40 },
  );
};

const fewFaces = (id: AssortedId, round: readonly Name[], example: string, about: string): Draft =>
  crazy({ size: CRAZY_SIZES[id]!, round, still: round }, { name: `Crazy 3×3 · ${round.length} Faces`, meta: 'DaYan + mf8', example, about }, { bandaged: true });

const locking = (): Draft => {
  const size = CRAZY_SIZES['calvins-full-function-crazy-3x3-center-locking']!;
  // White, blue and orange as on the photo, the others across from them alike.
  const ups: Record<Name, Vec3> = { U: neg(X), D: neg(X), F: Y, B: Y, R: Z, L: Z };
  return crazy(
    { size, still: ALL },
    { name: "Calvin's Crazy 3×3 · Centre-Locking", meta: "Calvin's Puzzle", example: "R U R' U'", about: 'A puffed-up 3×3×3 whose six circles never turn with their faces: the middles are locked, as the padlocks on them say.' },
    { colors: INKED, marks: FACES.flatMap(({ name, n }, i) => lock(n, ups[name], 1 + size.bulge!, i)), look: { ...STICKERS, border: 0.042, corner: 0.045 } },
  );
};

/** The two big faces are up and down; everything else is a layer of a 3x3x2. */
const domino = (): Draft => {
  const size = CRAZY_SIZES['diansheng-crazy-3x3x2']!;
  const [c] = size.cuts;
  const h = size.half!;
  const walls = FACES.filter(({ n }) => !n[1]);
  const cylinderOf = cylinder([0, 0, 0], Y, size.r);
  return {
    ...CUBE,
    name: 'DianSheng Crazy 3×3×2', kind: 'Crazy cuboid', meta: 'DianSheng', example: "M U2 M'",
    about: 'A 3×3×2 with a circle through both big faces. The circles always go with the layer that holds one glued corner. With a middle slice turned up by a quarter, the top can still make half a turn: that parts the two circles.',
    body: FACES.map(({ n }, i) => ({ s: plane(n, n[1] ? h : 1), color: i })),
    // Top and bottom are yellow and white, as in the shop's photo.
    colors: [COLORS[1], COLORS[0], COLORS[4], COLORS[5], COLORS[3], COLORS[2]],
    group: BOX_GROUP,
    cuts: cutsOf(plane(Y, 0), ...walls.map(({ n }) => plane(n, c)), cylinderOf),
    grips: [
      ...FACES.filter(({ n }) => n[1]).map(({ name, label, n }) => grip(name, `${label} layer`, 'Big layers', n, [beyond(n, 0)], 90, 2)),
      ...walls.map(({ name, label, n }) => grip(name, `${label} side`, 'Sides', n, [beyond(n, c)], 180, 2)),
      { ...grip('M', 'middle slice, turning like the left', 'Slices', neg(X), [before(X, c), before(neg(X), c)], 90, 1), slice: true },
      { ...grip('S', 'middle slice, turning like the front', 'Slices', Z, [before(Z, c), before(neg(Z), c)], 90, 1), slice: true },
    ],
    carry: { corner: at('DBL'), still: 'all' },
    look: { ...STICKERS, border: 0.052, corner: 0.03 },
    shifts: true,
    scramble: 30,
    algorithms: ["M U2 M'", "M U2 M' R U2"],
    rounds: 8,
    views: CUBE_VIEWS,
  };
};

// ---------------------------------------------------------------- the 4x4x4s and 5x5x5s

const big = (id: AssortedId, name: string, inside: string): Draft =>
  crazy(
    { size: CRAZY_SIZES[id]!, still: ALL },
    {
      name, meta: 'ShengShou', example: name.includes('4×4') ? "R 2U R' 2U'" : "R 2U M' 2U'",
      about: `${inside} No circle turns with its face: all of them belong to the layer below.`,
    },
  );

export const CRAZY: Family = {
  'mf8-crazy-2x2-plus-type-000': () => plus('mf8-crazy-2x2-plus-type-000', '000'),
  'mf8-crazy-2x2-plus-type-001': () => plus('mf8-crazy-2x2-plus-type-001', '001'),
  'mf8-crazy-2x2-plus-type-011': () => plus('mf8-crazy-2x2-plus-type-011', '011'),
  'shengshou-crazy-2x2': freeCircles,
  'shengshou-full-function-crazy-2x2': () =>
    halves('shengshou-full-function-crazy-2x2', 'shengshou', '000', {
      name: 'ShengShou Full-Function Crazy 2×2', meta: 'ShengShou', example: "L U L' B2",
      about: 'The circles of the white, orange and blue faces stay behind when the face turns, the other three go along. The corner they do not touch is glued to the mechanism and takes that rule with it.',
    }),
  'super-crazy-2x2': superCrazy,
  'dayan-mf8-crazy-3x3-2-faces': () =>
    fewFaces('dayan-mf8-crazy-3x3-2-faces', ['U', 'D'], "R2 U R2 U'", 'Only the white and the yellow side have a circle, and it stays behind when the side turns. A quarter turn of an uncut side brings whole pieces under the circles: then white and yellow are blocked until they are gone again.'),
  'dayan-mf8-crazy-3x3-4-faces': () =>
    fewFaces('dayan-mf8-crazy-3x3-4-faces', ['F', 'B', 'R', 'L'], "U R2 U' F2", 'The four sides round the white and the yellow one have a circle, and it stays behind when the side turns. A quarter turn of a side with a circle brings whole pieces under its neighbours’ circles and blocks them.'),
  'dayan-mf8-crazy-3x3-plus-mercury': () => planet('mercury'),
  'dayan-mf8-crazy-3x3-plus-venus': () => planet('venus'),
  'dayan-mf8-crazy-3x3-plus-earth': () => planet('earth'),
  'dayan-mf8-crazy-3x3-plus-mars': () => planet('mars'),
  'dayan-mf8-crazy-3x3-plus-jupiter': () => planet('jupiter'),
  'dayan-mf8-crazy-3x3-plus-saturn': () => planet('saturn'),
  'dayan-mf8-crazy-3x3-plus-uranus': () => planet('uranus'),
  'dayan-mf8-crazy-3x3-plus-neptune': () => planet('neptune'),
  'shengshou-crazy-3x3': () =>
    crazy({ size: CRAZY_SIZES['shengshou-crazy-3x3']!, still: ALL }, { name: 'ShengShou Crazy 3×3', meta: 'ShengShou', example: "R U R' U'", about: 'A puffed-up 3×3×3 with a ring round every middle. The rings stay behind when their faces turn.' }),
  'calvins-full-function-crazy-3x3-center-locking': locking,
  'diansheng-crazy-3x3x2': domino,
  'shengshou-crazy-4x4': () => big('shengshou-crazy-4x4', 'ShengShou Crazy 4×4', 'A small circle in every face, of four parts. The three parts at a corner always move together, like a 2×2×2 inside the 4×4×4.'),
  'shengshou-crazy-4x4-v2': () => big('shengshou-crazy-4x4-v2', 'ShengShou Crazy 4×4 V2', 'A circle of twelve parts in every puffed-up face, through the middles and the edges.'),
  'shengshou-crazy-4x4-v3': () => big('shengshou-crazy-4x4-v3', 'ShengShou Crazy 4×4 V3', 'A circle of sixteen parts in every puffed-up face, through the corners as well.'),
  'shengshou-crazy-5x5-v1': () => big('shengshou-crazy-5x5-v1', 'ShengShou Crazy 5×5 V1', 'A small circle in every puffed-up face: the middle and four slim parts beside it, like a 3×3×3 inside the 5×5×5.'),
  'shengshou-crazy-5x5-v2': () => big('shengshou-crazy-5x5-v2', 'ShengShou Crazy 5×5 V2', 'A circle of eight parts and the middle in every puffed-up face.'),
  'shengshou-crazy-5x5-v3': () => big('shengshou-crazy-5x5-v3', 'ShengShou Crazy 5×5 V3', 'A circle of 21 parts in every puffed-up face, out to the edges.'),
  'shengshou-crazy-5x5-v4': () => big('shengshou-crazy-5x5-v4', 'ShengShou Crazy 5×5 V4', 'A circle of 25 parts in every puffed-up face, through the corners as well.'),
};

