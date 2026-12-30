/**
 * Shape mods of the 2x2x2, and three relatives with more cuts: tetrahedra (Pyramorphix, Transform, Frame), stars, twisted,
 * squashed and round cubes, LimCube's rhombohedra, and Meffert's Pyraminx Diamond, a 3x3x3 without its edges.
 * Where the numbers come from: docs/cubicle-2x2-mods.md.
 */

import { type Mat3, type Vec3, add, axisAngleMat3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { BLACK, BLUE, CORNERS, CUBE, CUBE_GROUP, D, type Draft, FACES, type Family, GREEN, HALVES, ORANGE, PLAIN, RED, S3, STICKERS, TETRA_GROUP, WHITE, X, Y, YELLOW, Z, aim, at, cutsOf, grip, groupOf, neg, word } from '../kit';
import type { Cut, Face, Grip, Spec } from '../spec';
import { tipped } from './copters';
import { type Part, type Surf, allOf, anyOf, ball, bend, cone, cylinder, plane, twist } from '../surface';

/** What the photos settled. A cube is [-1, 1]^3, a tetrahedron has its tips on four corners of it. */
export const POCKET_SIZES = {
  /** The round cuts are cones: how far their tips are from the middle, and how much they rise for every step away from their axis. */
  'fangshi-limcube-2x2-transform-pyraminx': { tip: 0.3, slope: 1.26 },
  /** Half the angle of the round layers; at 54.7 degrees they would meet in the tips of the octahedron in the middle, where the photos show holes. */
  'limcube-2x2-transform-rhombohedron-ii': { half: 52 },
  /** x + y + z on the cut under a corner, where the octahedron's sides have 1. */
  'limcube-rhombohedron-iii': { cap: 1 / 3 },
  /** How thick the frames are, how wide their bars and half the gap between two of them, where their inner ends stop (from the middle of a side), how round the windows' corners are and how wide their sloping rims, how near a side's middle a foot comes (share of the way to the tip), and the ball. */
  'fangshi-limcube-2x2-frame-pyraminx': { thick: 0.09, bar: 0.11, gap: 0.025, end: 0.22, bend: 0.06, lip: 0.02, foot: 0.15, ball: 0.5 },
  /** Radius of the three round edges: 2 would be a whole edge of the cube. */
  'diansheng-galaxy-penrose-2x2': { r: 1 },
  /** How much shorter the cube is along one of its long diagonals. */
  'diansheng-galaxy-squished-2x2': { flat: 0.53 },
  /** Half the height, where the radius is 1. */
  'diansheng-galaxy-barrel-2x2': { high: 0.98 },
  /** How far the holes and the triangles in them are from the edges of a side (its height is 1), how thick the arms of the tips are, and the radius of the holes' corners and of the triangles' points. */
  'mefferts-pyraminx-diamond': { hole: 0.2, tri: 0.225, arm: 0.14, bend: 0.05, point: 0.05 },
};

const ZERO = [X, Y, Z].map((n) => plane(n, 0));
const HALF = { cuts: cutsOf(...ZERO), grips: HALVES } as const;
const SOLID = { ...PLAIN, through: true } as const;
const D4 = groupOf([axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 180 * D)]);

// ---------------------------------------------------------------- tetrahedra

/** Its sides look away from the tips UFR, UBL, DBR, DFL. */
const SIDES = ['DBL', 'DFR', 'UFL', 'UBR'] as const;
const TETRA = {
  kind: 'Tetrahedron', group: TETRA_GROUP, shifts: true, scramble: 25, example: "U R' F2",
  body: SIDES.map((c, i): Face => ({ s: plane(at(c), 1 / S3), color: i })),
  views: { corner: { dir: aim(-9, 9), up: Y }, face: { dir: at('DFR'), up: Y }, edge: { dir: Z, up: Y } },
} as const;

const qiyi = (): Draft => ({
  ...TETRA, ...HALF, name: 'QiYi Pyramorphix', meta: 'QiYi', colors: [RED, '#f5e60f', '#8fd01c', BLUE], look: { ...SOLID, round: 0.03, ridge: 0.07, inner: 0.02 },
  about: 'A 2×2×2 in the shape of a tetrahedron: four tips and four pieces in the middles of the sides. The cuts run through the middle, so a quarter turn changes the shape.',
});
const mozhi = (): Draft => ({
  ...TETRA, ...HALF, name: 'MoZhi Pyramorphinx', meta: 'MoZhi', colors: [GREEN, YELLOW, RED, BLUE], look: { ...STICKERS, border: 0.075, corner: 0.03, round: 0.03, ridge: 0.06 },
  about: 'A 2×2×2 in the shape of a tetrahedron, with stickers on black plastic. The four pieces in the middles of the sides have one colour each; which way round they are does not show until the shape is lost.',
});

const FACE_NAMES = FACES.map((f) => f.name.toLowerCase());
const transform = (): Draft => {
  const { tip, slope } = POCKET_SIZES['fangshi-limcube-2x2-transform-pyraminx'];
  const round = (n: Vec3) => tipped(n, tip, slope);
  return {
    ...TETRA, name: 'LimCube 2×2 Transform Pyraminx', meta: 'LimCube · 2017', example: "U f R' u2", colors: ['#fb3a20', YELLOW, GREEN, '#1a96e0'], look: { ...SOLID, round: 0.022, ridge: 0.05, inner: 0.014 }, scramble: 40,
    about: 'A Pyramorphix with a round layer about the middle of each of its six edges, cut into four petals. The halves turn by 90 degrees and so do the circles; both change the shape, and nothing ever locks.',
    cuts: cutsOf(...ZERO, ...FACES.map(({ n }) => round(n))),
    grips: [...HALVES.map((g): Grip => ({ ...g, rank: 1 })), ...FACES.map(({ label, n }, i) => grip(FACE_NAMES[i], `${label} circle`, 'Circles', n, [[round(n), 1]], 90, 2))],
  };
};

/** The mirror planes of the tetrahedron, each through one edge and square to the opposite one, where it does not run along a bar's ridge. */
const splits = (outside: Cut['within']): Cut[] =>
  ([[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const).flatMap(([i, j, k]) =>
    [1, -1].map((s): Cut => {
      const n: Vec3 = [0, 1, 2].map((q) => (q === i ? 1 : q === j ? -s : 0)) as unknown as Vec3;
      // The ridge on the side +k joins the tips with x·y·z > 0, that on -k the other way.
      return { s: plane(n, 0), within: outside, where: (p) => !(s * p[k] > Math.max(Math.abs(p[i]), Math.abs(p[j]))) };
    }),
  );
/** The sides of a flat window, given in order by what is inside (n · p > d), with round corners. */
const rounded = (rims: readonly (readonly [Vec3, number])[], r: number): (readonly [Vec3, number])[] =>
  rims.flatMap(([a, da], i) => {
    const [b, db] = rims[(i + 1) % rims.length];
    const half = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / 2;
    const steps = Math.max(2, Math.round(half / (12 * D)));
    // The middle of the round corner is r away from both sides; every flat touches the circle.
    return Array.from({ length: steps }, (_, k): readonly [Vec3, number] => {
      const u = ((k + 0.5) / steps) * 2 * half;
      const [x, y] = [Math.sin(2 * half - u) / Math.sin(2 * half), Math.sin(u) / Math.sin(2 * half)];
      return [add(scale(a, x), scale(b, y)), x * (da + r) + y * (db + r) - r];
    }).concat([[b, db]]);
  });
const frame = (): Draft => {
  const { thick, bar, gap, end, bend: soft, lip, foot, ball: r } = POCKET_SIZES['fangshi-limcube-2x2-frame-pyraminx'];
  const inside = 1 / S3 - thick;
  const shell = anyOf([allOf(...SIDES.map((c): Part => [plane(at(c), inside), -1])), -1], [ball([0, 0, 0], r + 0.02), -1]);
  const windows: { s: Surf; at: Vec3 }[] = [];
  const ends: Surf[] = [];
  for (const side of SIDES) {
    const n = normalize(at(side));
    /** Through the plate on this side only: the folds along the ridges bound it. */
    const through: Part[] = [[plane(n, inside - 0.05), 1], ...SIDES.filter((c) => c !== side).map((c): Part => [plane(sub(n, normalize(at(c))), 0), 1])];
    const middle = scale(n, 1 / S3);
    const tips = CORNERS.filter((c) => !(SIDES as readonly string[]).includes(c)).map(at).filter((t) => dot(t, n) > 0);
    const lines: Part[] = [];
    for (const tip of tips) {
      const along = normalize(sub(tip, middle));
      for (const other of tips.filter((t) => t !== tip)) {
        const mid = scale(add(tip, other), 0.5);
        const out = normalize(sub(mid, middle));
        // Square to the seam along the tip's axis, to the outer edge, and to the seam across the edge.
        const aside = normalize(sub(out, scale(along, dot(out, along))));
        const across = normalize(sub(tip, mid));
        const low = normalize(add(along, out));
        // In the side's plane, from its middle: what the window keeps clear of, in order round it.
        const rims: readonly (readonly [Vec3, number])[] = [[aside, bar], [neg(out), bar - dot(mid, out)], [across, bar], [low, end + bar]];
        const walls = rounded(rims, soft);
        const at = add(middle, scale(add(add(tip, mid), scale(middle, -2)), 0.4));
        windows.push(
          { s: allOf(...walls.map(([m, d]): Part => [plane(m, d), 1]), ...through), at },
          // Its rim outside is a slope.
          { s: allOf(...walls.map(([m, d]): Part => [plane(add(m, n), (d + 1 / S3 - lip) / Math.SQRT2), 1]), ...through), at },
        );
        lines.push([plane(normalize(add(along, out)), end), -1]);
      }
    }
    const seams = tips.flatMap((tip): Surf[] => {
      const along = sub(tip, middle);
      const aside = normalize(cross(n, along));
      // Both ways from the middle: to a tip, and to the edge across from it.
      return [allOf([plane(aside, gap), -1], [plane(neg(aside), gap), -1], [plane(n, inside - 0.05), 1], ...SIDES.filter((c) => c !== side).map((c): Part => [plane(sub(n, normalize(at(c))), -0.004), 1]))];
    });
    ends.push(allOf(...lines, ...through), ...seams);
  }
  return {
    ...TETRA, name: 'LimCube 2×2 Frame Pyraminx', meta: 'LimCube · 2018', example: "u r u' r'", colors: [YELLOW, '#fb4a1c', '#2aa0d4', '#74d61e', BLACK], look: { ...SOLID, round: 0.02, ridge: 0.03, inner: 0.01 },
    about: 'Twelve open frames round a black ball that is a 2×2×2. The six edges turn by 45 degrees. A half of the ball turns by 90 degrees and takes the frames above it along, but only once the four edges beside it all point along its axis; and the frames reach so far that one edge often has to step aside for another.',
    body: [...TETRA.body, { s: ball([0, 0, 0], r), color: 4, inner: true }], shell, holes: ends, windows, hidden: true,
    cuts: [{ s: shell }, ...ZERO.map((s): Cut => ({ s, within: [[0, -1]] })), ...splits([[0, 1]])],
    grips: [
      ...HALVES.map((g): Grip => ({ ...g, label: `${g.label} of the ball`, group: 'Halves of the ball', rank: 1 })),
      ...FACES.map(({ label, n }, i): Grip => ({ ...grip(FACE_NAMES[i], `${label} edge`, 'Edges', n, [X, Y, Z].filter((a) => !dot(a, n)).flatMap((a) => [a, neg(a)].map((b) => [plane(sub(n, b), 0), 1] as const)), 45, 3), middle: true })),
    ],
    bars: { foot }, bandaged: true, scramble: 9,
  };
};

// ---------------------------------------------------------------- stars

const TIPS = ['UFR', 'UBL', 'DFL', 'DBR'] as const;
/** Two tetrahedra through each other. Parallel sides have the same colour. */
const star = (name: string, meta: string, colors: readonly string[], about: string): Draft => ({
  name, kind: '2x2x2', meta, about, colors, ...HALF, example: "U R2 F'", group: CUBE_GROUP, scramble: 20,
  body: [1, -1].flatMap((s, part) => TIPS.map((c, i): Face => ({ s: plane(scale(at(c), s), 1 / S3), color: i, part }))),
  views: { corner: { dir: aim(28, 20), up: Y }, face: { dir: at('UFR'), up: Y }, edge: { dir: Z, up: Y } },
  look: { ...STICKERS, border: 0.07, corner: 0.025, round: 0.022, ridge: 0.05 },
});

// ---------------------------------------------------------------- cubes and round ones

const penrose = (): Draft => {
  const { r } = POCKET_SIZES['diansheng-galaxy-penrose-2x2'];
  return {
    name: 'Galaxy Penrose 2×2', kind: '2x2x2', meta: 'DianSheng · 56 mm', example: "U R' F2", ...HALF, shifts: true, scramble: 25,
    about: 'A cube with three of its edges rounded off, none of which touch. Two sides run into each other over every round edge, so there are only three colours. Turns change the shape.',
    body: [{ s: bend(Y, Z, r), color: 0 }, { s: bend(X, neg(Z), r), color: 1 }, { s: bend(neg(X), neg(Y), r), color: 2 }], colors: ['#1a62e8', '#e02a18', '#ffe20a'],
    group: groupOf([axisAngleMat3(normalize([1, -1, 1]), 120 * D), axisAngleMat3(normalize([1, 1, 0]), 180 * D)]), look: { ...SOLID, round: 0.03, ridge: 0.03 },
    views: { corner: { dir: aim(38, 27), up: Y }, face: { dir: X, up: Y }, edge: { dir: aim(45), up: Y } },
  };
};

const squished = (): Draft => {
  const { flat } = POCKET_SIZES['diansheng-galaxy-squished-2x2'];
  const c = normalize(FLAT);
  // Sides of a cube squashed along c: their directions stretch by as much as the cube shrinks.
  const side = (n: Vec3): Surf => {
    const m = add(n, scale(c, (1 / flat - 1) * dot(n, c)));
    return plane(m, 1 / length(m));
  };
  const about = Math.abs(c[0] - c[1]) < 1e-9 ? normalize([1, -1, 0]) : normalize([1, 1, 0]);
  return {
    name: 'Galaxy Squished 2×2', kind: '2x2x2', meta: 'DianSheng', example: "U R' F2", ...HALF, shifts: true, scramble: 25, look: SOLID, colors: [WHITE, YELLOW, RED, ORANGE, '#2f7ff5', GREEN], views: CUBE.views,
    about: 'A cube squashed along one of its long diagonals, so that every side is a rhombus. The cuts stayed square to each other: they run askew over the sides, and a quarter turn changes the shape.',
    body: FACES.map(({ n }, i): Face => ({ s: side(n), color: i })), group: groupOf([axisAngleMat3(c, 120 * D), axisAngleMat3(about, 180 * D)]),
  };
};
/** The corner it is squashed towards. */
const FLAT: Vec3 = [1, 1, 1];

const QUARTERS = [
  { x: 1, z: 1, name: 'FR', label: 'front right' }, { x: 1, z: -1, name: 'BR', label: 'back right' }, { x: -1, z: -1, name: 'BL', label: 'back left' }, { x: -1, z: 1, name: 'FL', label: 'front left' },
] as const;
const barrel = (): Draft => {
  const { high } = POCKET_SIZES['diansheng-galaxy-barrel-2x2'];
  return {
    name: 'Galaxy Barrel 2×2', kind: '2x2x2', meta: 'DianSheng · 55 mm', example: "U R' F2", ...HALF, shifts: true, scramble: 25, look: { ...SOLID, round: 0.035, ridge: 0.05 }, group: D4,
    about: 'A 2×2×2 in the shape of a barrel. Every quarter of its side has a colour of its own, which ends where the pieces do. The top and the bottom turn as they are; a turn of a side changes the shape.',
    body: [{ s: plane(Y, high), color: 0 }, { s: plane(neg(Y), high), color: 1 }, { s: cylinder([0, 0, 0], Y, 1), color: 2 }], colors: [WHITE, YELLOW, '#1a62e8', ORANGE, GREEN, '#e02a18'],
    ink: [{ face: 0, color: 0, sides: [] }, { face: 1, color: 1, sides: [] }, ...QUARTERS.map(({ x, z }, i) => ({ face: 2, color: 2 + i, sides: [[ZERO[0], x], [ZERO[2], z]] as const }))],
    views: { corner: { dir: aim(20, 24), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(45), up: Y } },
  };
};

const x2 = (): Draft => ({
  name: 'Galaxy X2 Cube', kind: '2x2x2', meta: 'DianSheng · 55 mm', example: "U FR' FL2", shifts: true, scramble: 25, look: SOLID, group: D4, body: CUBE.body, colors: [WHITE, YELLOW, RED, ORANGE, BLUE, GREEN],
  about: 'A cube that turns like a 2×2×2 set at 45 degrees to its sides: the cuts draw an X on the white and the yellow side and one line round the middle of the others. A turn of an upright half changes the shape.',
  cuts: cutsOf(ZERO[1], plane([1, 0, 1], 0), plane([1, 0, -1], 0)),
  grips: [...HALVES.slice(0, 2), ...QUARTERS.map(({ x, z, name, label }) => grip(name, `${label} half`, 'Upright halves', [x, 0, z], [[plane([x, 0, z], 0), 1]], 90, 2))],
  views: { corner: { dir: aim(38, 32), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: aim(45), up: Y } },
});

const twisted = (): Draft => ({
  name: "Calvin's Twisted 2×2", kind: '2x2x2', meta: "Calvin's Puzzle", example: "U R' F2", ...HALF, shifts: true, scramble: 25, group: D4, colors: [WHITE, YELLOW, ORANGE, GREEN, RED, BLUE], look: { ...STICKERS, border: 0.075, corner: 0.05 },
  about: 'A 2×2×2 twisted by a quarter turn between top and bottom. The top and the bottom turn as they are; a turn of a side changes the shape.',
  body: [{ s: plane(Y, 1), color: 0 }, { s: plane(neg(Y), 1), color: 1 }, ...([[X, Z], [neg(Z), X], [neg(X), neg(Z)], [Z, neg(X)]] as const).map(([x, z], i): Face => ({ s: twist(x, z), color: 2 + i }))],
  views: { corner: { dir: aim(24, 24), up: Y }, face: { dir: aim(45), up: Y }, edge: { dir: Z, up: Y } },
});

// ---------------------------------------------------------------- rhombohedra: an octahedron with a tetrahedron on two opposite sides

const RHOMB = ['UFL', 'DFR', 'UBR', 'DBR', 'UBL', 'DFL'] as const;
const RHOMBOHEDRON = {
  kind: 'Rhombohedron', shifts: true, scramble: 35, body: RHOMB.map((c, i): Face => ({ s: plane(at(c), 1 / S3), color: i })),
  group: groupOf([axisAngleMat3(normalize([1, 1, 1]), 120 * D), axisAngleMat3(normalize([1, -1, 0]), 180 * D)]) as readonly Mat3[],
  views: { corner: { dir: aim(-15, 5), up: Y }, face: { dir: at('UFL'), up: Y }, edge: { dir: aim(-45), up: Y } },
} as const;
const corners = (rank: number, region: (c: string) => Grip['region'], what: string, group: string): Grip[] => CORNERS.map((c) => grip(c, `${word(c)} ${what}`, group, at(c), region(c), 120, rank));

const rhombohedronII = (): Draft => {
  const round = (c: string) => cone(at(c), POCKET_SIZES['limcube-2x2-transform-rhombohedron-ii'].half);
  return {
    ...RHOMBOHEDRON, name: 'LimCube 2×2 Transform Rhombohedron II', meta: 'LimCube', example: "U UFR R' UFL", colors: ['#22a0dc', '#ff4a14', WHITE, GREEN, RED, YELLOW], look: { ...SOLID, round: 0.028, ridge: 0.04, inner: 0.016 }, crumb: 1.5e-3,
    about: 'A 2×2×2 whose eight corners turn as well, each with the six petals beside it, in the shape of a rhombohedron. The halves turn by 90 degrees, the corners by 120 degrees. Nothing ever locks, but almost every turn changes the shape.',
    holes: [allOf(...CORNERS.map((c): Part => [round(c), 1]))], cuts: cutsOf(...ZERO, ...CORNERS.map(round)), grips: [...HALVES.map((g): Grip => ({ ...g, rank: 1 })), ...corners(2, (c) => [[round(c), -1]], 'corner', 'Corners')],
  };
};

const rhombohedronIII = (): Draft => {
  const cap = (c: string) => plane(at(c), POCKET_SIZES['limcube-rhombohedron-iii'].cap / S3);
  /** The two tips: in their eighth of the puzzle the caps of the three corners beside them are not cut. */
  const inTip = (p: Vec3) => p.every((x) => x > 0) || p.every((x) => x < 0);
  return {
    ...RHOMBOHEDRON, name: 'LimCube Rhombohedron III', meta: 'LimCube · 100 mm', example: 'UFR U UFL U2', colors: ['#f294d6', '#ffc813', '#2c7d4a', '#a81a33', WHITE, '#0f3fb5'], look: { ...SOLID, round: 0.02, ridge: 0.04, inner: 0.012 },
    about: 'A Trefoil Pyraminx in the shape of a rhombohedron: the halves of a 2×2×2 turn by 90 degrees, and eight layers under its corners by 120 degrees. The two long tips are one large piece each. They lie across six of the eight layers and lock them, until a half turns them out of the way.',
    cuts: [...cutsOf(...ZERO), ...CORNERS.map((c): Cut => ({ s: cap(c), where: (p) => !(inTip(p) && at(c).filter((x, i) => x * p[i] < 0).length === 1) }))],
    grips: [...HALVES.map((g): Grip => ({ ...g, rank: 1 })), ...corners(2, (c) => [[cap(c), 1]], 'corner', 'Corners')], bandaged: true, scramble: 45,
  };
};

// ---------------------------------------------------------------- Pyraminx Diamond

/** Half the octahedron's height. */
const HIGH = 1.5;
/** Clockwise round the top from the front right, then the same below. */
const DIAMOND: readonly (readonly [string, string])[] = [['UFR', '#8fd400'], ['UFL', '#ffdc1e'], ['UBL', RED], ['UBR', '#1c3fae'], ['DFR', '#5b2a86'], ['DFL', '#1f9ae8'], ['DBL', ORANGE], ['DBR', WHITE]];
const diamond = (): Draft => {
  const { hole, tri, arm, bend: turn, point } = POCKET_SIZES['mefferts-pyraminx-diamond'];
  const wedge = (v: Vec3, d: number): Part[] => [X, Y, Z].map((a) => [plane(scale(a, dot(a, v)), d * HIGH), 1]);
  /** The hole in a side, its three corners rounded. */
  const opening = (v: Vec3): Part[] => [...wedge(v, hole), ...[0, 1, 2].map((k): Part => {
    const from = (hole + turn) * HIGH;
    const axis = [X, Y, Z][k];
    const beyond = [X, Y, Z].filter((_, i) => i !== k).map((a): Part => [plane(scale(a, dot(a, v)), from), 1]);
    return [anyOf(...beyond, [cylinder([0, 1, 2].map((i) => (i === k ? 0 : v[i] * from)) as unknown as Vec3, axis, turn * HIGH), -1]), -1];
  })];
  const under = allOf(...CORNERS.map((c): Part => [plane(at(c), ((1 - arm) * HIGH) / S3), -1]), ...FACES.map(({ n }): Part => [plane(n, 0.62 * HIGH), -1]));
  // Inside: a ball in eight parts with a triangle on each, that pass below the arms. Outside: the six tips.
  const shell = anyOf([under, -1], ...DIAMOND.map(([c]): Part => [allOf(...opening(at(c))), -1]));
  const plastic = DIAMOND.length;
  const triangles = DIAMOND.flatMap(([c], i): Face[] => {
    const v = at(c);
    const low = tri * HIGH;
    const far = HIGH - 2 * low;
    const from = scale(v, -0.04 * HIGH);
    const tips = [0, 1, 2].map((k): Vec3 => [0, 1, 2].map((q) => v[q] * (q === k ? far : low)) as unknown as Vec3);
    /** A side of the triangle, down to where all of them meet. */
    const side = (a: Vec3, b: Vec3): Face => {
      const m = normalize(cross(sub(a, from), sub(b, from)));
      const n = dot(m, sub(scale(v, HIGH / 3), from)) > 0 ? neg(m) : m;
      return { s: plane(n, dot(n, from)), color: plastic, part: 1 + i, inner: true, bare: true };
    };
    return [
      { s: plane(v, HIGH / S3), color: i, part: 1 + i, inner: true },
      ...tips.map((t, k) => side(t, tips[(k + 1) % 3])),
      // Its points are round, as far from the sticker as its sides.
      ...tips.flatMap((t) => {
        const out = normalize(sub(t, scale(v, HIGH / 3)));
        const along = normalize(cross(v, out));
        const middle = sub(t, scale(out, 2 * point));
        return [-30, 0, 30].map((a) => {
          const [c, s] = [Math.cos(a * D), Math.sin(a * D)];
          const q = add(middle, add(scale(out, point * c), scale(along, point * s)));
          return side(q, add(q, sub(scale(along, c), scale(out, s))));
        });
      }),
    ];
  });
  return {
    name: 'Pyraminx Diamond', kind: 'Octahedron', meta: "Meffert's · 2015", example: "U R' F2", group: CUBE_GROUP, colors: [...DIAMOND.map(([, c]) => c), BLACK],
    about: 'An octahedron by Oskar van Deventer that turns about its six tips. Every tip takes the triangles in the four sides round it along by 90 degrees and stays where it is itself, like a 3×3×3 without its edges on which the centres show which way round they are.',
    body: [...DIAMOND.map(([c], i): Face => ({ s: plane(at(c), HIGH / S3), color: i })), { s: ball([0, 0, 0], 0.49 * HIGH), color: plastic, inner: true, bare: true }, ...triangles], shell,
    cuts: [{ s: shell }, ...ZERO.map((s): Cut => ({ s, within: [[0, -1]] })), ...([[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const).flatMap(([i, j, k]) => [1, -1].map((s): Cut => ({ s: plane([0, 1, 2].map((q) => (q === i ? 1 : q === j ? -s : 0)) as unknown as Vec3, 0), within: [[0, 1]], where: (p) => Math.abs(p[k]) < Math.max(Math.abs(p[i]), Math.abs(p[j])) })))],
    grips: FACES.map(({ name, label, n }): Grip => ({ ...grip(name, `${label} tip`, 'Tips', n, [[plane(n, 0), 1]], 90), middle: true })),
    views: { corner: { dir: aim(28, 24), up: Y }, face: { dir: at('UFR'), up: Y }, edge: { dir: aim(45), up: Y } } satisfies Spec['views'],
    look: { ...STICKERS, border: 0.05, corner: 0.02, round: 0.03, ridge: 0.06, stops: true }, scramble: 25,
  };
};

export const POCKET: Family = {
  'qiyi-pyramorphix': qiyi,
  'mozhi-pyramorphinx': mozhi,
  'mefferts-pyraminx-diamond': diamond,
  'calvins-pyraminx-star-2x2': () => star("Calvin's Pyraminx Star 2×2", "Calvin's Puzzle", [BLUE, YELLOW, GREEN, RED], 'A 2×2×2 in the shape of two tetrahedra through each other: every piece is one of the eight points. Sides that are parallel have the same colour, so there are four. The points are alike, and no turn changes the shape.'),
  'mefferts-pyrastar': () => star("Meffert's PyraStar", "Meffert's", [YELLOW, GREEN, BLUE, ORANGE], "Meffert's version of the eight-pointed star: a 2×2×2 whose pieces are the points of two tetrahedra through each other. The three stickers of a point have three of the four colours, and no turn changes the shape."),
  'fangshi-limcube-2x2-transform-pyraminx': transform,
  'limcube-2x2-transform-rhombohedron-ii': rhombohedronII,
  'limcube-rhombohedron-iii': rhombohedronIII,
  'fangshi-limcube-2x2-frame-pyraminx': frame,
  'diansheng-galaxy-penrose-2x2': penrose,
  'calvins-twisted-2x2': twisted,
  'diansheng-galaxy-squished-2x2': squished,
  'diansheng-galaxy-barrel-2x2': barrel,
  'diansheng-x2-cube': x2,
};
