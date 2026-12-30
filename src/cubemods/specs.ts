/**
 * The twenty-five puzzles. A cube is [-1, 1]^3 (one unit = half an edge) with white up, green in front and red on the
 * right; where the numbers come from is told in docs/cubemods.md, and tools/cubemods measures them on the photos.
 */

import { type Mat3, type Vec3, IDENTITY3, add, axisAngleMat3, dot, mat3Equal, mat3Mul, mat3Vec, normalize, scale } from '../puzzle/vec';
import { SILVER, silver } from '../render/silver';
import { CLOVER_ALGORITHMS } from './algorithms';
import { CUBEMODS, type CubeModId } from './ids';
import type { Bonds, Cut, Face, Grip, InkCell, Look, Mark, Side, Spec } from './spec';
import { type P2, type Surf, allOf, anyOf, ball, cone, cylinder, gap, lathe, plane } from './surface';

const D = Math.PI / 180;
const S3 = Math.sqrt(3);
const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];
const neg = (v: Vec3): Vec3 => [-v[0] || 0, -v[1] || 0, -v[2] || 0];
const aim = (azimuth: number, elevation = 0): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

/** Every rotation some of them make together. */
function groupOf(gens: readonly Mat3[]): Mat3[] {
  const all: Mat3[] = [IDENTITY3];
  for (let i = 0; i < all.length; i++) {
    for (const g of gens) {
      const m = mat3Mul(g, all[i]);
      if (!all.some((q) => mat3Equal(q, m, 1e-6))) all.push(m);
    }
  }
  return all;
}
/** The 24 rotations of the cube, and the 12 that keep every other corner. */
const CUBE_GROUP = groupOf([axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 90 * D)]);
const TETRA_GROUP = groupOf([axisAngleMat3(Y, 180 * D), axisAngleMat3(normalize([1, 1, 1]), 120 * D)]);

type Region = Grip['region'];
const grip = (name: string, label: string, group: string, axis: Vec3, region: Region, degrees: number, rank = 1, hold?: Region): Grip => ({ name, label, group, axis: normalize(axis), region, degrees, rank, ...(hold ? { hold } : {}) });

const FACES = [
  { name: 'U', label: 'top', n: Y },
  { name: 'D', label: 'bottom', n: neg(Y) },
  { name: 'F', label: 'front', n: Z },
  { name: 'B', label: 'back', n: neg(Z) },
  { name: 'R', label: 'right', n: X },
  { name: 'L', label: 'left', n: neg(X) },
] as const;
const at = (name: string): Vec3 => [...name].reduce((v, c) => add(v, FACES.find((f) => f.name === c)!.n), [0, 0, 0] as Vec3);
const word = (name: string): string => [...name].map((c) => FACES.find((f) => f.name === c)!.label).join(' ');
const CORNERS = ['UFR', 'UFL', 'UBL', 'UBR', 'DFR', 'DFL', 'DBL', 'DBR'] as const;
const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;
/** The four corners that turn where only every other one does. */
const FOUR = ['UFL', 'UBR', 'DFR', 'DBL'] as const;

const BLACK = '#17181b';
const WHITE = '#f6f6f3';
const YELLOW = '#ffd60a';
const GREEN = '#14a44d';
const BLUE = '#1667d9';
const RED = '#d9222f';
const ORANGE = '#ff7a14';
/** Top, bottom, front, back, right, left. */
const COLORS = [WHITE, YELLOW, GREEN, BLUE, RED, ORANGE];
const STICKERS: Look = { plastic: BLACK, border: 0.05, corner: 0.045, round: 0.026, ridge: 0.05 };
/** The Clover Cubes' stickers come closer to the cuts. */
const PETALS: Look = { ...STICKERS, border: 0.047, corner: 0.036 };
const PLAIN: Look = { plastic: BLACK, border: 0, corner: 0, round: 0.03, ridge: 0.05, inner: 0.02, skin: 'paint' };

const cubeBody: readonly Face[] = FACES.map(({ n }, i) => ({ s: plane(n, 1), color: i }));
const CUBE_VIEWS: Spec['views'] = {
  corner: { dir: aim(38, 27), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: aim(45), up: Y },
};
type Frame = Pick<Spec, 'body' | 'colors' | 'group' | 'views'>;
const CUBE: Frame = { body: cubeBody, colors: COLORS, group: CUBE_GROUP, views: CUBE_VIEWS };
const TETRA: Frame = { ...CUBE, group: TETRA_GROUP };
const cutsOf = (...s: Surf[]): Cut[] => s.map((q) => ({ s: q }));

/** The six halves of a 2x2x2. */
const HALVES = FACES.map(({ name, label, n }) => grip(name, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 90, 2));
/** The eight halves of a Skewb, named by the corner in their middle. */
const SKEWBS = CORNERS.map((c) => grip(c, `half round the ${word(c)} corner`, 'Skewb halves', at(c), [[plane(at(c), 0), 1]], 120, 1));
const HALF_CUTS = cutsOf(plane(X), plane(Y), plane(Z));
const SKEWB_CUTS = cutsOf(...['UFR', 'UFL', 'UBL', 'UBR'].map((c) => plane(at(c))));

// ------------------------------------------------------------------------------------------------------- Clover Cubes

/** The cut of an edge: a ball round its middle, through the two corners beside it and the middles of its two faces. */
const CLOVER_R = 1;
const cloverBall = (e: string): Surf => ball(at(e), CLOVER_R);
const CLOVER_EDGES = EDGES.map((e) => grip(e, `${word(e)} edge`, 'Edges', at(e), [[cloverBall(e), -1]], 180, 3));
/** Lee's cut round the middle of a face. */
const TIPS_R = 0.416;
const tips = (n: Vec3): Surf => ball(n, TIPS_R);

// --------------------------------------------------------------------------------------------------------- 3x3x3 mods

/** The layers of a 3x3x3 whose cut under a face is `make` of its axis. */
function layers(make: (n: Vec3) => Surf, slice = 90, hold?: (n: Vec3) => Surf): Grip[] {
  const outer = FACES.map(({ name, label, n }) => grip(name, `${label} layer`, 'Faces', n, [[make(n), 1]], 90, 2, hold && [[hold(n), 1]]));
  const middle = ([['M', 'left', X], ['E', 'bottom', Y], ['S', 'front', Z]] as const).map(([name, side, n]) => {
    const axis = name === 'S' ? n : neg(n);
    return grip(name, `middle layer, turning like the ${side}`, 'Middle layers', axis, [[make(n), -1], [make(neg(n)), -1]], slice, 1, hold && [[hold(n), -1], [hold(neg(n)), -1]]);
  });
  return [...outer, ...middle];
}
/** The curved layer cut of the MeiLong Clover: from beside the middle of a face out to the cube's corners. */
const PETAL_EDGE = 0.05;
const meilong = (n: Vec3): Surf => lathe(n, [[0, 0.04], [0.9, 0.04], ...[1, 1.03, 1.08, 1.14, 1.2, 1.26, 1.32, 1.37, 1.4, 1.4142].map((r): P2 => [r, PETAL_EDGE + (1 - PETAL_EDGE) * (1 - Math.sqrt(Math.max(0, 2 - r * r)))]), [1.5, 1.6]]);
/** The curved layer cut of the Crucis cubes: narrowest at the middles of the edges. */
const crucisCut = (n: Vec3): Surf => lathe(n, [[0, 0.172], [0.96, 0.172], ...[1.02, 1.08, 1.15, 1.23, 1.32, 1.4142].map((r): P2 => [r, 0.172 - 0.168 * ((r - 1) / 0.4142) ** 1.28]), [1.7, -0.14]]);
const CRUCIS = layers(crucisCut);
const LAYER_CUTS = FACES.map(({ n }) => ({ s: crucisCut(n) }));

/** A corner bound to the middle layers: a layer that holds it cannot turn, nor could a middle layer. */
const boundBy = (...corners: string[]): Bonds => ({
  at: corners.map(at),
  blocks: ({ group }, n) => group === 'Faces' && n > 0,
});
/** The short slots beside a marked corner, across each of its three stickers. */
function slots(corner: string, away: number, apart: number, half: number, r: number, along = false): Mark[] {
  const c = at(corner);
  return FACES.filter(({ n }) => dot(n, c) > 0).flatMap(({ n }) => {
    const out = add(c, scale(n, -1));
    const mid = add(n, scale(out, away));
    const side: Vec3 = [n[1] * out[2] - n[2] * out[1], n[2] * out[0] - n[0] * out[2], n[0] * out[1] - n[1] * out[0]];
    return (apart ? [-1, 1] : [0]).map((k): Mark => ({ at: add(mid, scale(side, k * apart)), dir: along ? out : side, half, r, color: -1 }));
  });
}

// --------------------------------------------------------------------------------------------- four corners that turn

/** The cut of the Ivy Cube: a ball far out on a corner's axis, through the three corners next to it. */
const IVY_T = 1.133;
const ivyBall = (c: string, t = IVY_T): Surf => ball(scale(at(c), t), Math.hypot(1 + t, 1 - t, 1 - t));
/** The Maple Leaf Cube has the same leaves, a little flatter. */
const mapleBall = (c: string): Surf => ivyBall(c, 1.118);

/** Outside a ball a corner is cut off by the plane through its three neighbours, inside it by the plane through the middle. */
const eyeCut = (c: string, r: number): Surf => {
  const b = ball([0, 0, 0], Math.hypot(1, r));
  return anyOf([allOf([b, 1], [plane(at(c), 1 / S3), 1]), -1], [allOf([b, -1], [plane(at(c), 0), 1]), -1]);
};
const eyeCube = (r: number) => ({
  cuts: cutsOf(...FOUR.map((c) => eyeCut(c, r))),
  grips: FOUR.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[eyeCut(c, r), -1]], 120)),
  hidden: true,
});

// ------------------------------------------------------------------------------------------------------ Fission Skewb

/** Half the side of the square centres. */
const FISSION = 0.515;
/** An edge of the Fission Skewb: a wedge between the faces' diagonals and the square centres. */
const rotor = (e: string): Surf => {
  const v = at(e);
  const across = [X, Y, Z].find((a) => dot(a, v) === 0)!;
  return allOf([plane(add(v, across), 1 / S3), 1], [plane(add(v, neg(across)), 1 / S3), 1], [plane(v, (1 + FISSION) / Math.SQRT2), 1]);
};
const near = (p: Vec3) => EDGES.reduce((best, e) => Math.max(best, dot(normalize(p), normalize(at(e)))), -1);

// -------------------------------------------------------------------------------------------------------------- RexO

/** The discs stand 0.02 proud of the frame; a black groove runs round each. */
const REXO = { t: 0.88, r: 1.429, window: 0.72, sink: -0.02, ball: 1.237 };
const rexBall = (c: string): Surf => ball(scale(at(c), REXO.t), REXO.r);
const hollow = anyOf([ball([0, 0, 0], REXO.ball + 0.015), -1], ...FACES.map(({ n }) => [allOf([cylinder([0, 0, 0], n, REXO.window), -1], [plane(n, 0), 1]), -1] as const));

// ----------------------------------------------------------------------------------------------- Mixup Skewb Prism

/** Half the height for a distance of 1 from the middle to a side, and the depth of the level cuts. */
const PRISM = { high: Math.sqrt(2 / 3), d: Math.sqrt(2 / 3) / 2 };
/** The upper three of the slanted corners; each has its opposite below. */
const PRISM_ENDS = [
  { name: 'U', label: 'top', n: Y },
  { name: 'F', label: 'upper front', n: aim(0, Math.asin(1 / 3) / D) },
  { name: 'R', label: 'upper right', n: aim(120, Math.asin(1 / 3) / D) },
  { name: 'L', label: 'upper left', n: aim(240, Math.asin(1 / 3) / D) },
  { name: 'D', label: 'bottom', n: neg(Y) },
  { name: 'DB', label: 'lower back', n: neg(aim(0, Math.asin(1 / 3) / D)) },
  { name: 'DL', label: 'lower left', n: neg(aim(120, Math.asin(1 / 3) / D)) },
  { name: 'DR', label: 'lower right', n: neg(aim(240, Math.asin(1 / 3) / D)) },
] as const;
function prismCuts(): Cut[] {
  const { d } = PRISM;
  const tilt = [0, 120, 240];
  const slope = Math.asin(1 / 3) / D;
  const a = tilt.map((z) => aim(z, slope));
  const cuts: Cut[] = [{ s: plane(Y, 0) }, ...a.map((n) => ({ s: plane(n, 0) })), { s: plane(Y, d) }, { s: plane(Y, -d) }];
  for (const up of [1, -1] as const) {
    a.forEach((n, i) => {
      // The centre between the end `up` and the corner across from it: before cut i, past the other two.
      const [j, k] = [(i + 1) % 3, (i + 2) % 3];
      const cell: [number, Side][] = [[0, up], [1 + i, -up as Side], [1 + j, up], [1 + k, up]];
      const own = cuts.push({ s: plane(scale(n, -up), d), within: cell }) - 1;
      const level = up > 0 ? 4 : 5;
      // The slanted cuts turned half round the upright axis, and the same seen from the corner across.
      const half = axisAngleMat3(normalize(add(scale(Y, up), scale(n, -up))), Math.PI);
      for (const m of [j, k]) {
        const w: Vec3 = [-a[m][0], a[m][1], -a[m][2]];
        cuts.push({ s: plane(w, 0), within: [...cell, [level, -up as Side], [own, 1]] });
        cuts.push({ s: plane([dot([half[0], half[1], half[2]], w), dot([half[3], half[4], half[5]], w), dot([half[6], half[7], half[8]], w)], 0), within: [...cell, [level, up], [own, -1]] });
      }
    });
  }
  return cuts;
}

// ------------------------------------------------------------------------------------------------------------ the list

const Z_ABOUT = 'The three cuts of a 2x2x2 and the four of a Skewb all go through the middle, so every half turns at any time.';

function build(id: CubeModId): Omit<Spec, 'id' | 'name'> {
  switch (id) {
    case 'qiyi-clover-cube':
      return {
        ...CUBE, look: PETALS,
        cuts: cutsOf(...EDGES.map(cloverBall)), grips: CLOVER_EDGES,
        jumbles: true, scramble: 18, algorithms: CLOVER_ALGORITHMS, rounds: 6, walk: 24,
        kind: 'Edge turner', meta: 'QiYi · Yukang Wu', example: 'UF UR UF UR',
        about: 'Twelve edges turn, as on a Curvy Copter. The curved cuts run from corner to corner and meet in the middle of each face, which leaves four petals and four edge halves there and no corners.',
      };
    case 'qiyi-clover-cube-plus':
    case 'four-leaf-clover-plus-6-color': {
      const mod = id !== 'qiyi-clover-cube-plus';
      const quarter = [ORANGE, BLUE, GREEN, RED];
      const columns: InkCell[] = [
        { face: 0, color: 0, sides: [] },
        { face: 1, color: 1, sides: [] },
        // Each upright edge has a colour of its own, on both sides of it.
        ...([['FR', 0], ['FL', 1], ['BR', 2], ['BL', 3]] as const).flatMap(([e, k]) => FACES.flatMap(({ n }, face): InkCell[] => (dot(n, at(e)) > 0 && Math.abs(n[1]) < 0.5 ? [{ face, color: 2 + k, sides: [[plane(add(at(e), neg(n)), 0), 1]] }] : []))),
      ];
      return {
        ...CUBE, look: PETALS,
        ...(mod ? { colors: [WHITE, YELLOW, ...quarter], ink: columns } : {}),
        cuts: [...cutsOf(...EDGES.map(cloverBall)), ...HALF_CUTS], grips: [...HALVES, ...CLOVER_EDGES],
        jumbles: true, scramble: 28, walk: 30,
        kind: 'Edge and face turner', meta: mod ? 'QiYi mechanism, restickered' : 'QiYi · Yukang Wu', example: 'U UF R UR',
        about: mod
          ? 'The Clover Cube Plus with other colours: white and yellow keep their faces, and each of the other four belongs to one upright edge of the cube.'
          : 'The Clover Cube with three more cuts through the middle: its halves turn by quarter turns like those of a 2x2x2, besides the twelve edges, which turn and jumble.',
      };
    }
    case 'lee-super-clover-plus':
      return {
        ...CUBE, look: { ...PETALS, border: 0.042, corner: 0.033 },
        cuts: [...cutsOf(...EDGES.map(cloverBall)), ...HALF_CUTS, ...cutsOf(...FACES.map(({ n }) => tips(n)))],
        grips: [...HALVES, ...CLOVER_EDGES, ...FACES.map(({ name, label, n }) => grip(`C${name}`, `petal tips of the ${label} face`, 'Petal tips', n, [[tips(n), -1]], 90, 4))],
        // Between the petals nothing reaches into the ball round the middle: the edges end before it.
        empty: (p) => FACES.some(({ n }) => gap(tips(n), p) < 0) && EDGES.filter((e) => gap(cloverBall(e), p) < 0).length < 2,
        jumbles: true, scramble: 34, walk: 30,
        kind: 'Edge and face turner', meta: 'Lee · modified by hand', example: 'U UF CF R UR',
        about: 'A Clover Cube Plus in which Lee cut the petals once more, round the middle of every face: the four tips there turn by themselves by quarter turns.',
      };
    case 'meilong-clover-3x3':
      return {
        ...CUBE, look: PLAIN,
        cuts: FACES.map(({ n }) => ({ s: meilong(n) })), grips: layers(meilong),
        scramble: 25, kind: 'Face turner', meta: 'MoFang JiaoShi · MeiLong', example: "(R U R' U')x3",
        about: 'A plain 3x3x3 in disguise. The curved cuts leave the corners as petals and the edges as leaves between them; the centres are only small stars.',
      };
    case 'diansheng-corner-turning-3x3': {
      const p = 0.34;
      const far = 1.0;
      const orb = (c: string): Surf => ball(scale(at(c), far), Math.hypot(far - p, far - p, 1 - far) - 0.004);
      const cut = (n: Vec3) => plane(n, p);
      return {
        ...CUBE, look: PLAIN,
        cuts: cutsOf(...FACES.map(({ n }) => cut(n)), ...CORNERS.map(orb)),
        grips: [...layers(cut), ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[orb(c), -1]], 120, 3))],
        crumb: 0.0004, hidden: true, scramble: 30,
        kind: 'Face and corner turner', meta: 'DianSheng · Galaxy, magnetic core', example: "(R UFR U')x2",
        about: 'A 3x3x3 with a ball cut round every corner. A corner twists by 120° and takes a sliver of each of the three edges beside it along.',
      };
    }
    case 'limcube-fission-skewb':
      return {
        ...CUBE, look: STICKERS,
        cuts: [...SKEWB_CUTS, ...cutsOf(...EDGES.map(rotor))],
        grips: [
          ...SKEWBS,
          ...EDGES.map((e) => grip(e, `${word(e)} edge`, 'Edges', at(e), [[rotor(e), -1]], 180, 3, [[cone(at(e), 13), -1]])),
        ],
        hub: (p) => (EDGES.some((e) => gap(rotor(e), p) < 0) ? near(p) > Math.cos(12 * D) : near(p) < Math.cos(14 * D)),
        hidden: true, crumb: 0.0006, jumbles: true, scramble: 26, walk: 26,
        kind: 'Corner and edge turner', meta: 'LimCube · 61 mm', example: 'UF UFR FR DFR',
        about: 'It turns like a Skewb, and each of the twelve edges turns by itself as well. A Skewb cut goes through six edges, and each edge is cut twice, 70.53° apart: turned by that angle it lets one cut pass and blocks the other.',
      };
    case 'limcube-rexo-cube':
      return {
        ...CUBE, look: { ...STICKERS, border: 0.034, corner: 0.03, round: 0.018 },
        body: [...cubeBody, ...FACES.map(({ n }, i) => ({ s: plane(n, 1 - REXO.sink), color: i, inner: true })), { s: ball([0, 0, 0], REXO.ball), color: 0, inner: true }],
        cuts: [{ s: hollow }, ...CORNERS.map((c) => ({ s: rexBall(c), within: [[0, -1]] as const }))],
        grips: CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[rexBall(c), -1], [hollow, -1]], 120)),
        shell: hollow, crumb: 0.002, scramble: 22,
        kind: 'Corner turner', meta: 'LimCube · 66 mm', example: "(UFR UFL')x3",
        about: 'A Rex Cube inside a frame that never moves. Its eight corners turn by 120°, and only the round windows in its faces show what lies where.',
      };
    case 'limcube-mixup-skewb-prism': {
      const { high, d } = PRISM;
      return {
        body: [{ s: plane(Y, high), color: 0 }, { s: plane(neg(Y), high), color: 1 }, ...[30, 90, 150, 210, 270, 330].map((z, i) => ({ s: plane(aim(z), 1), color: 2 + i }))],
        colors: [WHITE, YELLOW, BLUE, '#f58cc0', '#7d45b8', ORANGE, GREEN, RED],
        group: groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(aim(30), Math.PI)]),
        views: { corner: { dir: aim(20, 30), up: Y }, face: { dir: aim(30), up: Y }, edge: { dir: aim(0), up: Y } },
        look: { ...STICKERS, border: 0.032, corner: 0.026, round: 0.018, ridge: 0.03 }, cuts: prismCuts(),
        grips: [
          ...PRISM_ENDS.map(({ name, label, n }) => grip(name, `${label} layer`, 'Outer layers', n, [[plane(n, d), 1]], 120, 1)),
          ...PRISM_ENDS.map(({ name, label, n }) => grip(`2${name}`, `second ${label} layer`, 'Second layers', n, [[plane(n, d), -1], [plane(n, 0), 1]], 60, 2)),
          ...PRISM_ENDS.map(({ name, label, n }) => grip(`H${name}`, `${label} half`, 'Halves', n, [[plane(n, 0), 1]], 120, 0)),
        ],
        shifts: true, bandaged: true, hidden: true, yields: true, scramble: 72,
        kind: 'Corner turner', meta: 'LimCube · 98 × 85 × 70 mm', example: "U 2U HF HR'",
        about: 'A hexagonal prism that turns like a Skewb about four axes. Two more level cuts part each half, and the middle layers also stop at 60°, where other slanted cuts take the place of the first ones.',
      };
    }
    case 'mf8-skewby-2x2-octahedron': {
      const signs: readonly Vec3[] = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
      return {
        body: signs.map((n, i) => ({ s: plane(n, 1), color: i })),
        colors: [WHITE, '#ff9a14', '#2f7fd0', GREEN, '#ff63c0', '#7a3fa0', RED, YELLOW],
        group: CUBE_GROUP, look: { ...STICKERS, border: 0.055 },
        views: { corner: { dir: aim(22, 20), up: Y }, face: { dir: [1, 1, 1], up: Y }, edge: { dir: aim(45), up: Y } },
        cuts: [...HALF_CUTS, ...SKEWB_CUTS],
        grips: [...HALVES.map((g) => ({ ...g, label: g.label.replace('half', 'corner half') })), ...SKEWBS.map((g) => ({ ...g, label: g.label.replace('corner', 'face') }))],
        scramble: 25, kind: 'Octahedron', meta: 'mf8', example: "(U UFR R')x2",
        about: `An octahedron with the mechanism of the SuperZ. ${Z_ABOUT} Every face has four triangles.`,
      };
    }
    case 'shattered-eye-cube': {
      const r = 0.778;
      const disc = (n: Vec3): Surf => allOf([cylinder([0, 0, 0], n, r), -1], [plane(n, 0.8), 1]);
      return {
        ...TETRA, look: STICKERS,
        cuts: cutsOf(...FOUR.map((c) => plane(at(c), 1 / S3)), ...FACES.map(({ n }) => disc(n))),
        grips: [
          ...FOUR.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[plane(at(c), 1 / S3), 1]], 120, 1)),
          ...FACES.map(({ name, label, n }) => grip(name, `${label} centre`, 'Centres', n, [[disc(n), -1]], 180, 2)),
        ],
        scramble: 24, kind: 'Corner and centre turner', meta: 'ZePuzzles · Jacob Keener', example: "(UFL F)x3",
        about: 'Four corners turn, each cut off by the plane through its three neighbours. The round centres are cut by the same planes, and each turns half round by itself, which passes its two halves from one corner to the other.',
      };
    }
    case 'limcube-2x2-maple-leaf-cube':
      return {
        ...TETRA, look: STICKERS,
        cuts: [...HALF_CUTS, ...cutsOf(...FOUR.map(mapleBall))],
        grips: [...HALVES, ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[mapleBall(c), -1]], 120, 3))],
        bandaged: true, hidden: true, scramble: 34, kind: 'Face and corner turner', meta: 'LimCube · 66 mm', example: "(UFL R2 UBR U2)x2",
        about: 'A 2x2x2 that also has the four curved corner cuts of a Maple Leaf Cube. After a half turn of a layer the leaves still fit; after a quarter turn the arcs no longer meet, and the corners wait until they do.',
      };
    case 'limcube-cakez':
      return cake();
    case 'limcube-superz':
      return {
        ...CUBE, look: STICKERS, cuts: [...HALF_CUTS, ...SKEWB_CUTS], grips: [...HALVES, ...SKEWBS],
        scramble: 25, kind: '2x2 + Skewb', meta: 'LimCube', example: "(U UFR R')x2",
        about: `${Z_ABOUT} The halves of the 2x2x2 turn by 90°, those of the Skewb by 120°, and the shape never changes.`,
      };
    case 'limcube-wonderz':
      return {
        ...CUBE, look: STICKERS, cuts: [...HALF_CUTS, ...SKEWB_CUTS], grips: [...HALVES, ...SKEWBS],
        marks: FOUR.flatMap((c) => slots(mirrored(c), 0.7, 0, 0.13, 0.036)),
        bonds: { at: FOUR.map((c) => at(mirrored(c))), blocks: ({ group }, n) => group === 'Skewb halves' && n !== 0 && n !== 4 },
        bandaged: true, scramble: 42, kind: '2x2 + Skewb', meta: 'LimCube', example: "(R U R' U')x3",
        about: 'A SuperZ in which only the four corners with a slot let the cut of a Skewb pass. Such a turn is free only while all four sit in the same Skewb half, and at the start no such half exists: the turns of the 2x2x2 have to bring them there first.',
      };
    case 'limcube-ghostz-cube':
      return { ...ghostz() };
    case 'limcube-hyperv': {
      const d = HYPERV;
      return {
        ...TETRA, look: { ...STICKERS, border: 0.042, corner: 0.035 },
        cuts: [...HALF_CUTS, ...cutsOf(...FOUR.map((c) => plane(at(c), d)))],
        grips: [...HALVES, ...CORNERS.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[plane(at(c), d), 1]], 120, 3))],
        bandaged: true, scramble: 34, kind: '2x2 + offset Skewb', meta: 'LimCube', example: "(UFL R2 UBR U2)x2",
        about: 'A 2x2x2 with the cuts of a Master Skewb round every other corner only. A half turn keeps those cuts in line; a quarter turn brings them to the wrong corners, and the corner turns wait until all four parts of a cut meet again.',
      };
    }
    case 'limcube-crucis-cube-v1':
    case 'limcube-crucis-cube-v2':
    case 'limcube-crucis-cube-v3':
    case 'limcube-crucis-cube-v4': {
      const version = Number(id.slice(-1));
      const bound = [[], ['DBL'], ['UFL', 'DBR'], ['UFL', 'UBL', 'DFL', 'DBL']][version - 1];
      const rule = 'A bound corner is tied to the middle layers: no layer that holds one can turn, and a middle layer never turns by itself. The Skewb halves are always free, and they carry the bound corners about.';
      return {
        ...CUBE, look: { ...STICKERS, border: 0.042, corner: 0.04 },
        cuts: [...LAYER_CUTS, ...SKEWB_CUTS], grips: [...CRUCIS.filter((g) => version === 1 || g.group !== 'Middle layers'), ...SKEWBS],
        ...(version > 1 ? { bonds: boundBy(...bound), bandaged: true } : {}),
        ...(version > 2 ? { marks: bound.flatMap((c) => slots(c, 0.72, 0.16, 0.035, 0.026)) } : {}),
        scramble: version > 1 ? 40 : 30, kind: '3x3 + Skewb', meta: `LimCube · version ${version}`, example: version === 1 ? "(R UFR U' M)x2" : "(UFR DFL')x3",
        about: [
          'The curved layers of a 3x3x3 and the four cuts of a Skewb in one cube. Every layer, middle layer and Skewb half turns at any time.',
          `The Crucis Cube with one bound corner, which bears no mark. ${rule}`,
          `The Crucis Cube with two bound corners across from each other, marked by slots: no layer can turn at first. ${rule}`,
          `The Crucis Cube with the four corners of one face bound, marked by slots: at first only the layer across from them turns. ${rule}`,
        ][version - 1],
      };
    }
    case 'limcube-crucis-mixup-cube': {
      const hold = (n: Vec3) => cone(neg(n), 180 - 67.5);
      return {
        ...CUBE, look: { ...STICKERS, border: 0.042, corner: 0.04 },
        cuts: LAYER_CUTS, grips: layers(crucisCut, 45, hold), slots: true, shifts: true, scramble: 32,
        kind: 'Mixup cube', meta: 'LimCube · 56 mm · PETG', example: "(M U' M R)x2",
        about: 'A 3x3x3 with the curved cuts of the Crucis Cube whose middle layers also stop at 45°. There an edge sits in the place of a centre and the other way round, so the cube changes its shape and the two kinds of pieces mix.',
      };
    }
    case 'z-hawkeye-cube': {
      const iris = ['#d3413a', '#e8b13a', '#a04fc4', '#4a7fe0', '#6cb544', '#e07a35'];
      const dark = '#24262c';
      return {
        ...TETRA, look: { ...STICKERS, border: 0.026, corner: 0.03, plastic: '#050507' },
        colors: [...Array.from({ length: 6 }, () => dark), ...iris, ...iris.map((c) => blend(c, '#000000', 0.5)), '#050507', '#f4f6ff', ...iris.map((c) => blend(c, dark, 0.8))],
        cuts: cutsOf(...FOUR.map((c) => ivyBall(c))),
        grips: FOUR.map((c) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[ivyBall(c), -1]], 120)),
        marks: FACES.flatMap(({ n }, i): Mark[] => {
          const c = FOUR.map(at).filter((v) => dot(v, n) > 0);
          const lens = add(c[0], scale(c[1], -1));
          const across = normalize(lens);
          const along: Vec3 = [n[1] * across[2] - n[2] * across[1], n[2] * across[0] - n[0] * across[2], n[0] * across[1] - n[1] * across[0]];
          const mark = (r: number, half: number, color: number, level: number, off: Vec3 = [0, 0, 0]): Mark => ({ at: add(n, off), dir: along, half, r, color, level });
          return [mark(0.45, 0, 20 + i, 0), mark(0.34, 0, 12 + i, 1), mark(0.29, 0, 6 + i, 2), mark(0.17, 0, 12 + i, 3), mark(0.07, 0.07, 18, 4), mark(0.03, 0, 19, 5, scale(add(along, across), 0.07))];
        }),
        scramble: 14, kind: 'Corner turner', meta: 'Z · printed Ivy Cube', example: "(UFL UBR')x2",
        about: 'An Ivy Cube with an eye printed on each of its six leaves. Four corners turn by 120°, and each carries the three leaves round it.',
      };
    }
    case 'qiyi-six-spot-cube':
      return {
        ...TETRA, look: { ...STICKERS, border: 0.055 }, ...eyeCube(0.674),
        scramble: 14, kind: 'Corner turner', meta: 'QiYi · David Pitcher', example: "(UFL UBR')x2",
        about: 'Four corners turn, and each takes along the round centres of the three faces beside it, as on the Ivy Cube. A slit joins each circle to the two corners that never turn.',
      };
    case 'shengshou-eye-cube':
      return {
        ...TETRA, look: { ...PLAIN, round: 0.022 }, ...eyeCube(0.594),
        scramble: 14, kind: 'Corner turner', meta: 'ShengShou', example: "(UFL UBR')x2",
        about: 'The puzzle of the Six Spot Cube without stickers. Four corners turn by 120°, and each takes along the round centres of the three faces beside it. On the real one the circles are hollowed like small bowls; here they are flat.',
      };
  }
}

const HYPERV = 0.276;
/** The corner next to one across the front-back edge: from one set of four to the other. */
const mirrored = (c: string): string => c.replace(/[UD]/, (x) => (x === 'U' ? 'D' : 'U'));
const blend = (a: string, b: string, t: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

/**
 * The CakeZ: a SuperZ standing on a corner in a round cake of radius 1. The cuts of the 2x2x2 meet on the rims of both
 * flat faces, which makes the cake 2 * CAKE high; six corners of cuts lie round the middle.
 */
const CAKE = Math.SQRT1_2;
const CAKE_SIDES = [['F', 'front'], ['FR', 'front right'], ['BR', 'back right'], ['B', 'back'], ['BL', 'back left'], ['FL', 'front left']] as const;
function cake(): Omit<Spec, 'id' | 'name'> {
  // The axes of the 2x2x2 point at the sides, by turns down and up; the Skewb's stand upright and, the other way about, at the sides.
  const low = (Math.asin(1 / S3) * 180) / Math.PI;
  const flat = (Math.asin(1 / 3) * 180) / Math.PI;
  const sides = CAKE_SIDES.map(([name, label], i) => ({ name, label, half: aim(60 * i, i % 2 ? low : -low), skewb: aim(60 * i, i % 2 ? -flat : flat) }));
  const wall = (i: number): readonly [Surf, Side] => [plane(sides[(i + 6) % 6].skewb), 1];
  return {
    body: [{ s: plane(Y, CAKE), color: 0 }, { s: plane(neg(Y), CAKE), color: 1 }, { s: cylinder([0, 0, 0], Y, 1), color: 2 }],
    colors: [YELLOW, WHITE, RED, BLUE, GREEN, ORANGE, '#7d45b8', '#f58cc0'],
    ink: [{ face: 0, color: 0, sides: [] }, { face: 1, color: 1, sides: [] }, ...sides.map((_, i): InkCell => ({ face: 2, color: 2 + i, sides: [wall(i - 1), wall(i + 1)] }))],
    group: groupOf([axisAngleMat3(Y, 120 * D), axisAngleMat3(aim(30), Math.PI)]),
    views: { corner: { dir: aim(20, 32), up: Y }, face: { dir: Z, up: Y }, edge: { dir: aim(30), up: Y } },
    look: STICKERS, cuts: cutsOf(plane(Y), ...sides.slice(0, 3).flatMap((q) => [plane(q.half), plane(q.skewb)])),
    grips: [
      ...FACES.slice(0, 2).map(({ name, label, n }) => grip(name, `${label} half`, 'Level halves', n, [[plane(n), 1]], 120, 3)),
      ...sides.map((q) => grip(q.name, `half at the ${q.label}, a quarter turn,`, 'Quarter turns', q.half, [[plane(q.half), 1]], 90, 2)),
      ...sides.map((q) => grip(`S${q.name}`, `half at the ${q.label}, a third of a turn,`, 'Third turns', q.skewb, [[plane(q.skewb), 1]], 120, 1)),
    ],
    shifts: true, scramble: 25, kind: 'Round 2x2 + Skewb', meta: 'LimCube · FDM print', example: "(F U F')x2",
    about: `The mechanism of the SuperZ standing on a corner in a round cake. ${Z_ABOUT} All but the level turns change its shape.`,
  };
}

/**
 * The GhostZ: a SuperZ lying askew in its cube, its middle beside the cube's, one half turned by a quarter of a quarter
 * turn before the cube was cut. Measured on the white and the red one (tools/cubemods/ghostfit.py).
 */
const GHOST = { turn: [-1.9882, 0.9263, 0.4934] as Vec3, middle: [0.135, 0.016, 0.133] as Vec3, twist: 22.5 };
function ghostz(): Omit<Spec, 'id' | 'name'> {
  const lies = axisAngleMat3(normalize(GHOST.turn), Math.hypot(...GHOST.turn));
  // Our F looks against the second axis of the fit, U along its third.
  const own = ([x, y, z]: Vec3): Vec3 => mat3Vec(lies, [x, -z, y]);
  const r = own(X);
  const twisted = (v: Vec3) => mat3Vec(axisAngleMat3(r, GHOST.twist * D), own(v));
  const others: Vec3[] = [Y, Z, ...['UFR', 'UFL', 'UBL', 'UBR'].map(at)];
  const half = (g: Grip): Grip => ({ ...g, axis: own(g.axis), region: [[plane(own(g.axis), 0), 1]] });
  return {
    body: FACES.map(({ n }) => ({ s: plane(n, 1 - dot(n, GHOST.middle)), color: 0 })),
    colors: [SILVER],
    group: [IDENTITY3], views: CUBE_VIEWS, look: silver(0.045),
    cuts: [{ s: plane(r) }, ...others.map((v): Cut => ({ s: plane(own(v)), within: [[0, -1]] })), ...others.map((v): Cut => ({ s: plane(twisted(v)), within: [[0, 1]] }))],
    grips: [grip('T', 'half that stands askew', 'The way in', r, [[plane(r), 1]], GHOST.twist, 4), ...HALVES.map(half), ...SKEWBS.map(half)],
    offset: GHOST.middle, shifts: true, bandaged: true, opening: 'T', scramble: 25,
    kind: 'Ghost cube', meta: 'FangShi · LimCube', example: "T U R' T'",
    about: 'A SuperZ hidden askew in a cube of one colour, so only the shape tells where a piece belongs. One half stands 22.5° out of line: nothing else turns until T has brought it back, and the last move of a solution puts it askew again.',
  };
}

const known = new Map<CubeModId, Spec>();
export function specOf(id: CubeModId): Spec {
  let s = known.get(id);
  if (!s) known.set(id, (s = { id, name: CUBEMODS.find((p) => p.id === id)!.title, ...build(id) }));
  return s;
}
