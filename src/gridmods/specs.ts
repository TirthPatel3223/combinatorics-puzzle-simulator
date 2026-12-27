/**
 * The puzzles. Lengths are in units of half the body's width; `u` is the thickness of an inner layer. Where the numbers
 * come from is told in docs/gridmods.md, and tools/gridmods measures them on the photos.
 */

import { type Mat3, type Vec3, axisAngleMat3, cross, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { recipeFor } from './algorithms';
import { GRID_MODS, type GridModId } from './ids';
import { frameOf } from './model';
import type { Block, Body, Face, Grip, Look, Spec, Triple } from './spec';
import { type Surf, ball, cylinder, plane, puffed } from './surface';

const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];
const SIDES: readonly Vec3[] = [X, [-1, 0, 0], Y, [0, -1, 0], Z, [0, 0, -1]];
const D = Math.PI / 180;
const neg = (v: Vec3): Vec3 => scale(v, -1);
const turned = (axis: Vec3, degrees: number, v: Vec3): Vec3 => mat3Vec(axisAngleMat3(normalize(axis), degrees * D), v);
/** The direction at an azimuth from the front round to the right, and a height. */
const look = (azimuth: number, elevation: number): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

type Views = Spec['views'];
type Frame = readonly [Vec3, Vec3, Vec3];
type Cuts = Spec['cuts'];

const BOX_VIEWS: Views = {
  corner: { dir: look(38, 24), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: look(0, 45), up: Y },
};
/** For bodies whose upright edges matter more than the slanted one over the front. */
const TALL_VIEWS: Views = { ...BOX_VIEWS, edge: { dir: look(45, 0), up: Y } };

const STRAIGHT: Frame = [X, Y, Z];
const about = (axis: Vec3, degrees: number): Frame => [turned(axis, degrees, X), turned(axis, degrees, Y), turned(axis, degrees, Z)];
const FISHER = about(Y, -45);

/** n even layers of thickness u, the outer ones open. */
const even = (n: number, u: number): number[] => Array.from({ length: n - 1 }, (_, i) => (i - (n - 2) / 2) * u);
const cube = (n: number, u: number): Cuts => [even(n, u), even(n, u), even(n, u)];
const times = (u: number, ...list: number[]): number[] => list.map((v) => v * u);

// ---------------------------------------------------------------------------------------------------------- bodies

/** A box by half its sizes, seen from the mechanism's centre c. Colours: right, left, up, down, front, back. */
function boxBody(half: Triple, colors: readonly number[] = [0, 0, 0, 0, 0, 0], c: Triple = [0, 0, 0]): Face[] {
  return SIDES.map((n, i) => ({ s: plane(n, half[i >> 1] - dot(n, c)), color: colors[i] }));
}
const SIX = [0, 1, 2, 3, 4, 5] as const;

const TETRA: readonly Vec3[] = ([[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]] as Vec3[]).map(normalize);
/** A surface shared by several colours: each has it where its own direction is the nearest. */
const shared = (s: Surf, dirs: readonly Vec3[], colors: readonly number[]): Face[] =>
  dirs.map((to, i) => ({ s, color: colors[i], to, only: dirs.filter((o) => o !== to).map((o) => plane(sub(o, to))) }));
/** The domed tetrahedron: h from its middle to a face, m and ball as in surface.ts. */
const morphix = (h: number, m: number, limit: number, colors: readonly number[]): Face[] =>
  shared(puffed(TETRA.map((n) => scale(n, 1 / h)), m, limit), TETRA, colors);

// ------------------------------------------------------------------------------------------------- layers and turns

const LETTERS = [['L', 'R'], ['D', 'U'], ['B', 'F']] as const;
const MIDDLES = ['M', 'E', 'S'] as const;
const SIDE_NAMES = [['left', 'right'], ['bottom', 'top'], ['back', 'front']] as const;
const GROUPS = ['Left & right', 'Up & down', 'Front & back'] as const;
const nth = (i: number): string => ['', '2nd ', '3rd ', '4th ', '5th '][i];

/** The layers between two cuts of an axis, from the lowest up. */
const slabs = (cuts: readonly number[]): [number, number][] => [-Infinity, ...cuts].map((lo, i) => [lo, cuts[i] ?? Infinity]);

interface Turning {
  /** Quarter turns by themselves, or half turns only, for each axis. */
  readonly degrees?: Triple;
  /** Turns of all the layers beyond a cut: a bandaged puzzle often allows these where a single layer is stuck. */
  readonly wide?: boolean;
  /** Cuts that pieces are glued across; no layer ends there alone, but turns may open them. */
  readonly within?: (k: 0 | 1 | 2) => readonly number[];
}

const layerName = (k: 0 | 1 | 2, i: number, n: number): { name: string; up: 0 | 1; deep: number } => {
  if (n % 2 && i === (n - 1) / 2) return { name: MIDDLES[k], up: k === 2 ? 1 : 0, deep: -1 };
  const up = i >= n / 2 ? 1 : 0;
  const deep = up ? n - 1 - i : i;
  return { name: `${deep ? deep + 1 : ''}${LETTERS[k][up]}`, up, deep };
};

function gripsOf(axes: Frame, cuts: Cuts, { degrees = [90, 90, 90], wide = false, within }: Turning = {}): Grip[] {
  const out: Grip[] = [];
  ([1, 0, 2] as const).forEach((k) => {
    const all = within ? within(k) : cuts[k];
    const n = all.length + 1;
    const list = slabs(all).map(([lo, hi], i): Grip & { rank: number } => {
      const { name, up, deep } = layerName(k, i, n);
      const label = deep < 0 ? 'middle layer' : deep ? `${nth(deep)}layer from the ${SIDE_NAMES[k][up]}` : `${SIDE_NAMES[k][up]} layer`;
      return { name, label, group: GROUPS[k], k, lo, hi, axis: up ? axes[k] : neg(axes[k]), degrees: degrees[k], rank: deep < 0 ? 99 : deep + (up ? 0 : 50) };
    });
    out.push(...list.sort((a, b) => a.rank - b.rank).map(({ rank: _, ...g }) => g));
    if (!wide) return;
    // Beyond a cut that is not the outermost: seen from the side with fewer layers.
    for (const up of [1, 0] as const) {
      for (let deep = 1; deep < n / 2; deep++) {
        const cut = up ? all[n - 2 - deep] : all[deep];
        out.push({ name: `${deep + 1}${LETTERS[k][up]}w`, label: `${deep + 1} ${SIDE_NAMES[k][up]} layers`, group: 'Several layers', k, lo: up ? cut : -Infinity, hi: up ? Infinity : cut, axis: up ? axes[k] : neg(axes[k]), degrees: degrees[k], wide: true });
      }
    }
  });
  return out.sort((a, b) => Number(!!a.wide) - Number(!!b.wide));
}

/** Every cell of a grid as a block. */
function cells(cuts: Cuts, body: number | ((x: number, y: number, z: number) => number | null) = 0, turns: readonly number[] = [], main: 0 | 1 | 2 = 1): Block[] {
  const [xs, ys, zs] = cuts.map(slabs);
  return xs.flatMap((x, i) =>
    ys.flatMap((y, j) =>
      zs.flatMap((z, l): Block[] => {
        const b = typeof body === 'number' ? body : body(i, j, l);
        if (b === null) return [];
        const turn = turns[[i, j, l][main]];
        return [{ lo: [x[0], y[0], z[0]], hi: [x[1], y[1], z[1]], body: b, ...(turn ? { turn } : {}) }];
      }),
    ),
  );
}

/**
 * Layers that stand askew by `turns` (counter-clockwise about the main axis, from the lowest layer up). The frame is
 * laid along the layer that leaves the others the least to turn; the lead lines them up. `fold`: the layers look the
 * same again after so many degrees.
 */
function askew(axes: Frame, cuts: Cuts, main: 0 | 1 | 2, turns: readonly number[], fold = 90, turning: Turning = {}): Pick<Spec, 'axes' | 'cuts' | 'main' | 'blocks' | 'grips' | 'lead'> {
  const near = (a: number) => a - fold * Math.round(a / fold - 1e-9);
  const rel = (ref: number) => turns.map((t) => near(t - ref));
  const cost = (ref: number) => Math.max(...rel(ref).map(Math.abs)) + 1e-3 * rel(ref).filter((a) => Math.abs(a) > 1e-6).length;
  const ref = [...turns].reverse().reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
  const frame = frameOf({ axes, main }, ref) as Frame;
  const own = rel(ref).map((a) => (Math.abs(a) < 1e-6 ? 0 : a));
  const grips = gripsOf(frame, cuts, turning);
  const lead: string[] = [];
  const odd: Grip[] = [];
  own.forEach((a, i) => {
    if (!a) return;
    const { name, up } = layerName(main, i, own.length);
    const back = up ? a < 0 : a > 0;
    if (Math.abs(Math.abs(a) - (turning.degrees?.[main] ?? 90)) < 1e-6) {
      lead.push(name + (back ? "'" : ''));
      return;
    }
    const plain = grips.find((g) => g.name === name)!;
    odd.push({ ...plain, name: name.toLowerCase(), group: 'Line up', degrees: Math.abs(a), odd: true });
    lead.push(name.toLowerCase() + (back ? "'" : ''));
  });
  return { axes: frame, cuts, main, blocks: cells(cuts, 0, own, main), grips: [...odd.reverse(), ...grips], lead: lead.reverse() };
}

/** Names a tilted mechanism's axes by the body's sides they lie nearest to. */
function settled(rotation: Triple, cuts: Cuts, main: 0 | 1 | 2, turns: readonly number[]): { axes: Frame; cuts: Cuts; main: 0 | 1 | 2; turns: number[] } {
  const m: Mat3 = axisAngleMat3(normalize(rotation), length(rotation));
  const old = [X, Y, Z].map((v) => mat3Vec(m, v));
  let best: { pick: readonly [number, number][]; score: number } | null = null;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (i === j) continue;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = scale(old[i], a);
        const y = scale(old[j], b);
        const z = cross(x, y);
        const l = 3 - i - j;
        const score = x[0] + y[1] + z[2];
        if (!best || score > best.score) best = { pick: [[i, a], [j, b], [l, dot(z, old[l]) > 0 ? 1 : -1]], score };
      }
    }
  }
  const { pick } = best!;
  const at = pick.findIndex(([k]) => k === main) as 0 | 1 | 2;
  const over = pick[at][1] < 0;
  const flip = (list: readonly number[], s: number) => (s < 0 ? list.map((v) => -v).reverse() : [...list]);
  return {
    axes: pick.map(([k, s]) => scale(old[k], s)) as unknown as Frame,
    cuts: pick.map(([k, s]) => flip(cuts[k], s)) as unknown as Cuts,
    main: at,
    turns: over ? turns.map((t) => -t).reverse() : [...turns],
  };
}

// ---------------------------------------------------------------------------------------------------------- looks

const COLOR = { white: '#ecebe6', yellow: '#f0d021', red: '#c4202b', orange: '#f07c1f', blue: '#1687c9', green: '#1e9c42', silver: '#c3c6cb', foil: '#dfe1e4' };
/** Right, left, up, down, front, back. */
const CALVIN = [COLOR.blue, COLOR.green, COLOR.orange, COLOR.red, COLOR.white, COLOR.yellow];
const sticker = (border: number, corner = 0.035, round = 0.026): Look => ({ plastic: '#17181b', border, corner, round });
const foil = (border: number, corner = 0.03, round = 0.022): Look => ({ ...sticker(border, corner, round), metal: true });
const bare = (round = 0.035): Look => ({ plastic: '#23252a', border: 0, corner: 0, round, skin: 'paint' });

type Draft = Omit<Spec, 'id' | 'name' | 'recipe' | 'kind' | 'views' | 'scramble' | 'lead' | 'middle' | 'main' | 'axes'> & Partial<Pick<Spec, 'views' | 'scramble' | 'lead' | 'middle' | 'main' | 'axes'>>;

const LEADS = 'In the solved shape the layers stand askew, so nothing else can turn until the small letters have lined them up.';
const SHOP = (handle: string, name = 'TheCubicle') => `Modelled on the photo${name === 'TheCubicle' ? '' : 's'} at <a href="https://www.thecubicle.com/products/${handle}" target="_blank" rel="noopener">TheCubicle</a>.`;

/** An n-layer cube mechanism in one body. */
const plain = (axes: Frame, cuts: Cuts, turning?: Turning): Pick<Draft, 'axes' | 'cuts' | 'blocks' | 'grips'> => ({ axes, cuts, blocks: cells(cuts), grips: gripsOf(axes, cuts, turning) });

// ---------------------------------------------------------------------------------------------------- puzzle by puzzle

/** Lee's ghosts: the fitted tilt, centre and cuts, and the angle of every layer (tools/gridmods/ghost2.py). */
export function ghost(n: string, rotation: Triple, c: Triple, cuts: Cuts, turns: readonly number[], half: Triple, border: number, colors?: readonly string[], turning?: (main: number) => Turning): Draft {
  // The fit counts turns about its second axis clockwise.
  const s = settled(rotation, cuts, 1, turns.map((t) => -t / D));
  const own = askew(s.axes, s.cuts, s.main, s.turns, turning ? 180 : 90, turning?.(s.main));
  return {
    ...own,
    meta: 'Lee',
    about: `A ${n} mechanism, tilted and off the middle of ${n === '3×3×2' ? 'a box' : 'a cube'}, whose layers all stand at angles of their own. ${LEADS} ${colors ? 'Six colours, but shape alone tells where a piece belongs.' : 'One colour: solved by shape.'} The tilt, the cuts and the angles are fitted to the shop's photo.`,
    bodies: [{ faces: boxBody(half, colors ? SIX : undefined, c) }],
    colors: colors ?? [COLOR.foil],
    look: colors ? sticker(border, 0.03, 0.022) : foil(border),
    middle: neg(c),
    example: `${own.lead.join(' ')} [R, U]`,
  };
}

/** Adam Cowan's 3×3 ghosts: tilt, cuts and the angle of every layer, fitted to photos from all round (dev notes in docs/twists.md). */
export const GHOSTS = {
  cube: { tilt: [1.0245, -1.5649, -0.1758], cut: 0.34, turns: [0.146, -0.3373, 0.6128], border: 0.07 },
  barrel: { tilt: [-0.3654, 0.696, -2.2732], cut: 0.329, turns: [0.4469, -0.122, -0.6701], high: 60 / 59, border: 0.042 },
} as const;
/**
 * The Ninja's stickers (orange, magenta, green, blue, smoke; right, left, up, down, front, back) for every block, along the
 * front axis first. The shop's photo shows those on the right, on top and in front; the others are filled in so that
 * neighbours differ.
 */
const NINJA = '-o---s -g-b-m -s-g-- -m---g -b-o-- -o-sg- -gs--b -bm--- -s---- s----b b--s-g ---o-- --b--m ------ ---mb- --b--- -mo-s- -g-mo- o-m--s g----- o--bm- s-g--o g-o--- m---o- o-m-b- b-s-g- ----m-'.split(' ');
/** Tony Fisher's Pineapple: the thickness of a layer and the radius of the ball. */
export const PINEAPPLE = { u: 0.3267, ball: 0.991 };

function ghost3({ tilt, cut, turns }: { readonly tilt: Triple; readonly cut: number; readonly turns: Triple }) {
  const s = settled(tilt, [[-cut, cut], [-cut, cut], [-cut, cut]], 1, turns.map((t) => -t / D));
  return askew(s.axes, s.cuts, s.main, s.turns);
}

/** Hunter's 2×4×6: its two wide layers are twice as thick as the others. The half sizes and the roundness are fitted. */
export function pillowed(half: Triple, m: number, border: number, corner = 0.04): Draft {
  const u = 0.5;
  const cuts: Cuts = [[0], times(u, -2, -1, 0, 1, 2), times(u, -1, 0, 1)];
  const s = puffed(SIDES.map((n, i) => scale(n, 1 / half[i >> 1])), m);
  // Each side has the part of the surface that lies nearest to it, counted in halves of the box.
  const faces = SIDES.map((to, i): Face => ({ s, color: i, to, only: SIDES.flatMap((o, j) => (j >> 1 === i >> 1 ? [] : [plane(sub(scale(o, 1 / half[j >> 1]), scale(to, 1 / half[i >> 1])))])) }));
  return {
    ...plain(STRAIGHT, cuts, { wide: true }),
    meta: "Hunter Palshook · Calvin's Puzzle",
    about: `The first fully functional 2×4×6 made in numbers, with pillowed sides. ${SIX_SHIFT}`,
    bodies: [{ faces }],
    colors: [COLOR.white, COLOR.yellow, '#e4552a', COLOR.red, '#0f8f35', COLOR.blue],
    look: { ...sticker(border, corner, 0.024), skin: 'paint' },
    views: { ...BOX_VIEWS, corner: { dir: look(45, 22), up: Y } },
    example: '[R2, U]',
  };
}

const SHENGSHOU = { h: 1.69, m: 2.18, ball: 2.8 };
/** The 5×5 has thicker inner layers than the others, and a slightly different dome (tools/gridmods/giga.py). */
const GIGA = { h: 1.804, m: 1.936, ball: 2.845 };
const GIGA_CUTS = [-0.8018, -0.2645, 0.2645, 0.8018] as const;
const LEFUN = { h: 1.128, m: 1.8, ball: 4.48 };
/** Looks at the edge between two faces, as the shops do. */
const MORPHIX_VIEWS: Views = {
  corner: { dir: normalize([1, 0.06, -0.24]), up: normalize([0, 1, -1]) },
  face: { dir: TETRA[0], up: normalize([1, 1, -2]) },
  edge: { dir: X, up: normalize([0, 1, -1]) },
};
function dome(n: number, maker: string, shape: typeof LEFUN, colors: readonly string[], round = 0.024, cuts = cube(n, 2 / n)): Draft {
  return {
    ...plain(STRAIGHT, cuts),
    meta: maker,
    about: `A ${n}×${n} whose three axes run through the middles of a tetrahedron's edges. Corners, edges and centres of the cube become tips, sides and faces of four domed sides, so every turn changes the shape, and a face's middle pieces must also point the right way. The dome is one formula fitted to photos of the 4×4, 5×5, 8×8 and 10×10.`,
    bodies: [{ faces: morphix(shape.h, shape.m, shape.ball, [0, 1, 2, 3]) }],
    colors,
    look: bare(round),
    views: MORPHIX_VIEWS,
    example: '(R U)3',
  };
}

/** Layers of a 4×4 that lean by 30° one way or the other, seen from the back forward. */
function windmill(about: string, turns: readonly number[]): Draft {
  const own = askew(STRAIGHT, cube(4, 0.5095), 2, turns);
  return { ...own, meta: "Calvin's Puzzle", about: `${about} ${LEADS}`, bodies: [{ faces: boxBody([1, 1, 1], SIX) }], colors: [COLOR.red, COLOR.orange, COLOR.blue, COLOR.green, COLOR.white, COLOR.yellow], look: sticker(0.05), example: `${own.lead.join(' ')} [R, U]` };
}
const OVERHANG = 0.036;
function halfish(top: string, turns: readonly number[]): Draft {
  const own = askew(STRAIGHT, cube(4, 0.5), 1, turns);
  // The Fisher layers stand out a little.
  const wide = 1 + OVERHANG;
  const blocks = own.blocks.map((b) => (turns[own.cuts[1].filter((c) => b.lo[1] >= c - 1e-9).length] ? { ...b, body: 1 } : b));
  return { ...own, meta: "Calvin's Puzzle", about: `Two layers of a plain 4×4 and two of a 4×4 Fisher cube, one above the other by turns, with ${top} on top. ${LEADS}`, blocks, bodies: [{ faces: boxBody([1, 1, 1], SIX) }, { faces: boxBody([wide, 1, wide], SIX) }], colors: CALVIN, look: sticker(0.054), example: `${own.lead.join(' ')} [R, U]` };
}

function mirror(n: number, u: number, c: Triple, border: number): Draft {
  return {
    ...plain(STRAIGHT, cube(n, u)),
    meta: 'Lee',
    about: `A ${n}×${n} with its centre shifted in all three directions, so that every outer piece has a size of its own. All stickers are the same foil: it is solved by shape alone. Any turn is always possible.`,
    bodies: [{ faces: boxBody([1, 1, 1], undefined, c) }],
    colors: [COLOR.foil],
    look: foil(border),
    middle: neg(c),
    example: '[R, U]',
  };
}

/** Bandaged and shape-shifting puzzles say which turns a piece blocks. */
const BLOCKS = 'Turns that a piece blocks at the moment are greyed out.';

/** `outer` is where the outer layers begin: on the bigger ones they are thicker than the inner ones. */
function sail(n: number, border: number, outer: number, colors: readonly string[]): Draft {
  return {
    ...plain(STRAIGHT, cube(n, (2 * outer) / (n - 2))),
    meta: 'QiYi',
    about: `A stickered ${n}×${n} on black plastic.${n === 4 ? ' The shop shows it in a chequered pattern; here it starts solved.' : ''}`,
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors,
    look: sticker(border, n > 5 ? 0.03 : 0.045, 0.024),
    example: "(R U R' U')3",
  };
}

const slanted = (d: number): Surf[] => [normalize([1, 0, 1]), normalize([-1, 0, 1]), normalize([-1, 0, -1]), normalize([1, 0, -1])].map((n) => plane(n, d));
/** Calvin's 3×3×5 trio: sides front, right, back and left in the photo's order, at 45° to the mechanism. */
const TRIO = 0.6;
const TRIO_CUTS: Cuts = [times(TRIO, -0.5, 0.5), times(TRIO, -1.5, -0.5, 0.5, 1.5), times(TRIO, -0.5, 0.5)];
const TRIO_ABOUT = `A fully functional 3×3×5: its sides take quarter turns too, which changes the shape. ${BLOCKS}`;
function trio(about: string, bodies: readonly Body[], colors: readonly string[], body: (x: number, y: number, z: number) => number = () => 0): Draft {
  return { axes: STRAIGHT, cuts: TRIO_CUTS, blocks: cells(TRIO_CUTS, body), grips: gripsOf(STRAIGHT, TRIO_CUTS, { wide: true }), meta: "Calvin's Puzzle", about: `${about} ${TRIO_ABOUT}`, bodies, colors, look: sticker(0.055, 0.035, 0.024), views: TALL_VIEWS, example: '[R2, U] (F2 2U)3' };
}
const trioCaps = (up: number, down: number): Face[] => [{ s: plane(Y, 2.5 * TRIO), color: up }, { s: plane(neg(Y), 2.5 * TRIO), color: down }];
/** An eight-sided barrel; two neighbouring sides share a colour. */
const barrel = (): Face[] => {
  const flat = 1.5 * TRIO;
  const [a, b, c, d] = slanted((2 * TRIO) / Math.SQRT2);
  return [
    ...trioCaps(4, 5),
    { s: b, color: 0 }, { s: plane(Z, flat), color: 0 },
    { s: a, color: 1 }, { s: plane(X, flat), color: 1 },
    { s: d, color: 2 }, { s: plane(neg(Z), flat), color: 2 },
    { s: c, color: 3 }, { s: plane(neg(X), flat), color: 3 },
  ];
};

/** The 2×4×6 trio: two layers one way, four the other, six high; the body's upright edges lie over the axes. */
const SIX_U = 0.5;
const SIX_CUTS: Cuts = [[0], times(SIX_U, -2, -1, 0, 1, 2), times(SIX_U, -1, 0, 1)];
const SIX_BODY: Body = { faces: boxBody([1, 1.49, 1], SIX) };
const SIX_LOOK = sticker(0.052);
const SIX_SHIFT = `It is fully functional: quarter turns of every side are possible, change the shape and bandage it. ${BLOCKS}`;

const UFO = 1 / 2.9;
const OCTIC_A = 0.21;
const OCTIC_B = 2.857 * OCTIC_A;
/** The seams between the tips are flattened this much: the edge pieces of the cube inside show there as a narrow strip and close them. */
const OCTIC_SEAM = 0.03;

const DRAFTS: Record<GridModId, () => Draft> = {
  'cubestyle-4x4-axis-cube': () => {
    const { axes } = settled([-60 * D / Math.sqrt(3), -60 * D / Math.sqrt(3), 60 * D / Math.sqrt(3)], cube(4, 1), 1, [0, 0, 0, 0]);
    return {
      ...plain(axes, cube(4, 0.493)),
      meta: 'CubeStyle',
      about: `A 4×4 turned 60° about one of its long diagonals inside the cube. Every turn changes the shape.`,
      bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
      colors: ['#5fb52b', '#1a6fc4', '#eee31a', COLOR.white, '#c21f25', '#ef7a1c'],
      look: bare(),
      example: '[R, U]',
    };
  },
  'calvins-4x4-fisher-cube': () => ({
    ...plain(FISHER, cube(4, 0.5)),
    meta: "Calvin's Puzzle",
    about: 'A 4×4 whose upright cuts run at 45° to the sides: corners become edges and centres become corners. Side turns change the shape.',
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: CALVIN,
    look: sticker(0.052),
    example: '[R, U]',
  }),
  'lefun-4x4-windmill-cube': () => ({
    ...plain(about(Y, -30), cube(4, 0.52)),
    meta: 'Lefun',
    about: 'A 4×4 whose upright cuts run at 30° to the sides, like the sails of a windmill. Side turns change the shape.',
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: ['#f58320', '#d3232f', '#eeece6', '#f3dc2c', '#1f8fd0', '#38b24a'],
    look: bare(),
    example: '[R, U]',
  }),
  'chester-4x4-windmill-ultimate-cube': () => windmill('Built from two windmill 4×4s that lean opposite ways, one layer of each by turns.', [-30, 30, -30, 30]),
  'calvins-4x4-windmill-cube-extreme': () => windmill('A windmill 4×4 whose two middle layers were flipped, so that they lean the other way.', [30, -30, -30, 30]),
  'chester-4x4-halfish-cube': () => halfish('a Fisher layer', [0, 45, 0, 45]),
  'chester-4x4-halfish-cube-ii': () => halfish('a plain layer', [45, 0, 45, 0]),
  'lee-5x5x5-fisher-cuboid-tiled': () => ({
    ...plain(about(Z, 45), cube(5, 0.257)),
    meta: 'Lee',
    about: 'A 5×5 whose cuts run at 45° to four of the sides, with thick tiles instead of stickers. Turns of those four sides change the shape.',
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: ['#f5691d', COLOR.red, '#12a079', COLOR.blue, COLOR.white, COLOR.yellow],
    look: { ...sticker(0.022, 0.012, 0.018), lift: 0.018 },
    example: '[R, U]',
  }),
  'diansheng-galaxy-squished-4x4': () => {
    const s = 0.187;
    const u = 1 / 2.105;
    const n = [normalize([1, s, s]), normalize([s, 1, s]), normalize([s, s, 1])];
    return {
      ...plain(STRAIGHT, cube(4, u)),
      meta: 'DianSheng',
      about: 'A plain 4×4 inside a cube that was pressed along one of its long diagonals: every side is a slanted rhombus and stands a little askew to the cuts. Turns change the shape, and centres of one colour all differ. The slant is fitted to the picture on the box.',
      bodies: [{ faces: n.flatMap((v, i): Face[] => [{ s: plane(v, 1), color: 2 * i }, { s: plane(neg(v), 1), color: 2 * i + 1 }]) }],
      colors: ['#1f5fd6', '#2fae49', '#eeeeec', '#f1d428', '#df2430', '#f2801f'],
      look: bare(0.026),
      views: { corner: { dir: look(42, 24), up: Y }, face: { dir: n[2], up: Y }, edge: { dir: look(-45, 0), up: Y } },
      example: '[R, U]',
    };
  },
  'diansheng-4x4-hexagonal-dipyramid': () => {
    const others = ([[-1, 2, 2], [2, -1, 2], [2, 2, -1]] as Vec3[]).map(normalize);
    const dirs: Vec3[] = [X, neg(X), Y, neg(Y), Z, neg(Z), ...others.flatMap((v) => [v, neg(v)])];
    const top = normalize([1, 1, 1]);
    return {
      ...plain(STRAIGHT, cube(4, 0.5056)),
      meta: 'DianSheng',
      about: 'The part that a cube shares with the same cube turned half round about its long diagonal: two six-sided pyramids, base to base. The second cube is a few hundredths bigger, as the photos show. Inside turns an ordinary 4×4. Six of the twelve colours are seen in the photo; the other six are a guess.',
      bodies: [{ faces: dirs.map((n, i) => ({ s: plane(n, i < 6 ? 1 : 1.035), color: i })) }],
      //        +x         -x         +y         -y         +z         -z         -122       opposite   2-12       opposite   22-1       opposite
      colors: ['#f2e021', '#f2f2ee', '#2160c4', '#74c043', '#8f1f2b', '#d63a8c', '#6fc6e8', '#ee7d26', '#137a3b', '#d3262d', '#7d4ea3', '#8a5a33'],
      look: sticker(0.0454, 0.02, 0.022),
      views: { corner: { dir: normalize([0.89, -0.42, -0.17]), up: top }, face: { dir: X, up: top }, edge: { dir: normalize([1, 0, -1]), up: top } },
      example: '[R, U]',
    };
  },
  'lee-mirror-4x4x4-cube': () => mirror(4, 0.366, [-0.054, 0.122, 0.184], 0.044),
  'lee-mirror-5x5x5-magnetic-cube': () => mirror(5, 0.3035, [0.073, 0.148, -0.005], 0.036),
  'lee-mirror-7x7-cube': () => mirror(7, 0.2127, [-0.044, 0.093, 0.13], 0.024),
  'lee-ghost-cube-4x4': () => ghost('4×4', [-2.42804, -0.9393, 0.58724], [-0.0387, 0.0096, -0.0317], cube(4, 0.3376), [0.4725, -0.73417, -0.3976, -0.04764], [1, 1, 1], 0.0474, [COLOR.blue, COLOR.green, '#f0692f', COLOR.red, COLOR.white, COLOR.yellow]),
  'lee-ghost-cube-5x5': () => {
    const c = [-0.376, -0.1248, 0.1248, 0.376];
    return ghost('5×5', [0.59584, 0.47698, 0.68531], [-0.0747, -0.0672, -0.0406], [c, c, c], [0.10074, -0.25445, -0.04752, 0.11234, -0.40622], [1, 1, 1], 0.04);
  },
  'lee-ghost-cube-6x6': () => {
    const c = [-0.3823, -0.1895, 0, 0.1895, 0.3823];
    return ghost('6×6', [-0.21596, -0.97942, 2.49976], [-0.0341, 0.0146, -0.0046], [c, c, c], [-0.47452, -0.26235, -0.03353, 0.17599, 0.38276, 0.57735], [1, 1, 1], 0.0155);
  },
  'lee-ghost-cube-7x7': () => {
    const c = [-0.4053, -0.2414, -0.0806, 0.0806, 0.2414, 0.4053];
    return ghost('7×7', [-1.58892, 0.4384, -1.42962], [-0.0301, -0.0197, -0.0022], [c, c, c], [0.74165, -0.60654, -0.38123, -0.15756, 0.06258, 0.29288, 0.52096], [1, 1, 1], 0.019);
  },
  'lee-ghost-cube-3x3x2': () =>
    ghost('3×3×2', [-1.79865, 0.27037, -0.98753], [-0.0529, 0.0054, -0.0764], [[-0.2627, 0.2627], [0], [-0.2627, 0.2627]], [0.59994, 0.05792], [1, 1.0486, 0.9576], 0.057, undefined, (main) => ({ degrees: [0, 1, 2].map((k) => (k === main ? 90 : 180)) as unknown as Triple })),
  'lee-3x3x2-split-mirror-cube': () => {
    const u = 0.366;
    const c: Triple = [0.089, -0.096, 0.045];
    const cuts: Cuts = [[-u, 0, u], [-u, 0, u], [0]];
    const grips = gripsOf(STRAIGHT, [[-u, u], [-u, u], [0]]).filter((g) => g.name !== 'M' && g.name !== 'E');
    return {
      axes: STRAIGHT,
      cuts,
      main: 2,
      // The four middle cells of each half are one centre.
      blocks: [...cells(cuts, (x, y) => ((x === 1 || x === 2) && (y === 1 || y === 2) ? null : 0)), { lo: [-u, -u, 0], hi: [u, u, Infinity], body: 0 }, { lo: [-u, -u, -Infinity], hi: [u, u, 0], body: 0 }],
      grips,
      meta: 'Lee',
      about: `A 3×3×2 made by gluing a 4×4 together, with its centre shifted. Its edges stay split in two halves, and that is what allows quarter turns of the sides: they change the shape, part the halves and block other turns. One colour, solved by shape. ${BLOCKS}`,
      bodies: [{ faces: boxBody([1, 1.107, 0.844], undefined, c) }],
      colors: [COLOR.foil],
      look: foil(0.037),
      middle: neg(c),
      example: '[R2, F]',
    };
  },
  'bump-meson-cube-6x6-xu-mod': () => {
    const u = 0.262;
    const c: Triple = [-0.009, 0.11, 0.053];
    const cuts: Cuts = [times(u, -1, 0, 2), times(u, -1, 0, 2), times(u, -1, 0, 2)];
    return {
      axes: STRAIGHT,
      cuts,
      blocks: cells(cuts),
      grips: gripsOf(STRAIGHT, cuts, { wide: true, within: () => times(u, -2, -1, 0, 1, 2) }),
      meta: 'Evgeniy Grigoriev · Xu Mod',
      about: `A 6×6 in which layers are joined to each other: on every axis only the cuts one layer below, at, and two layers above the middle are open. Turns carry the joints elsewhere, close some cuts and open others, and change the shape. One colour, solved by shape. ${BLOCKS}`,
      bodies: [{ faces: boxBody([1, 1, 1], undefined, c) }],
      colors: [COLOR.silver],
      look: foil(0.042),
      middle: neg(c),
      example: '[U, 3Rw]',
    };
  },
  'lefun-megamorphix': () => dome(4, 'Lefun', LEFUN, ['#cf1c2b', '#1d7fc4', '#f3e01d', '#3cae49'], 0.03),
  'shengshou-gigamorphix': () => dome(5, 'ShengShou', GIGA, ['#c81f27', '#1b76bd', '#f3e01d', '#79c443'], 0.03, [GIGA_CUTS, GIGA_CUTS, GIGA_CUTS]),
  'shengshou-6x6-mastermorphix': () => dome(6, 'ShengShou', SHENGSHOU, ['#d4252e', '#2f8fd0', '#f3e01d', '#a7dc4a']),
  'shengshou-7x7-mastermorphix': () => dome(7, 'ShengShou', SHENGSHOU, ['#cf2230', '#2a86c8', '#f3dc2a', '#43c03f']),
  'shengshou-8x8-mastermorphix': () => dome(8, 'ShengShou', SHENGSHOU, ['#2fe01e', '#d4252e', '#2a94d6', '#f3dc2a'], 0.018),
  'shengshou-9x9-mastermorphix': () => dome(9, 'ShengShou', SHENGSHOU, ['#2a86c8', '#43c03f', '#f7e11c', '#d4252e'], 0.016),
  'shengshou-10x10-mastermorphix': () => dome(10, 'ShengShou', SHENGSHOU, ['#2a94d6', '#f3dc2a', '#e8222d', '#43c03f'], 0.015),
  'chester-4x4-megamorphix-in-cube': () => {
    const cuts = cube(4, 0.5);
    const k = 0.8;
    // The middles of all sides but the top.
    const middle = (x: number, y: number, z: number) => {
      const inner = [x, y, z].map((i) => i === 1 || i === 2);
      return inner.filter(Boolean).length === 2 && !(inner[0] && inner[2] && y === 3);
    };
    return {
      axes: STRAIGHT,
      cuts,
      blocks: cells(cuts, (x, y, z) => (middle(x, y, z) ? 1 : 0)),
      grips: gripsOf(STRAIGHT, cuts),
      meta: "Calvin's Puzzle",
      about: 'A plain 4×4 in which five of the six centres come from a Megamorphix. Those pieces must also point the right way, as on a supercube. One colour of the inner tetrahedron is out of sight in the photo and is a guess.',
      bodies: [{ faces: boxBody([1, 1, 1], SIX) }, { faces: morphix(LEFUN.h * k, LEFUN.m, LEFUN.ball * k, [4, 6, 7, 2]) }],
      colors: ['#f98a35', '#e0318c', '#f6d21c', '#f2f2ee', '#a6d80f', '#4aa3dc', '#63b7e0', '#e77fc4'],
      look: bare(0.05),
      example: '[R, 2U]',
    };
  },
  'calvins-4x4-glassy-house-cube-i': () => {
    const cuts = cube(4, 0.5138);
    const outer = (i: number) => i === 0 || i === 3;
    const [a, b] = slantedRoof(0.995);
    return {
      axes: STRAIGHT,
      cuts,
      blocks: cells(cuts, (x, y, z) => (y < 2 || (y === 2 && outer(z) && !outer(x)) || (x === 0 && y === 3 && z === 0) ? 0 : 1)),
      grips: gripsOf(STRAIGHT, cuts),
      meta: "Calvin's Puzzle",
      about: 'The walls are a see-through 4×4; the roof is made of pieces of a black 4×4 Fisher cube that lies on its side, with one see-through corner left as a chimney. Turns of the roof change the shape. The colours at the back and underneath follow the usual scheme.',
      bodies: [
        { faces: boxBody([1, 1, 1], SIX), clear: true, plastic: '#dfe8ee' },
        { faces: [{ s: a, color: 6 }, { s: b, color: 1 }, { s: plane(Z, 1.008), color: 2 }, { s: plane(neg(Z), 1.008), color: 7 }] },
      ],
      colors: ['#e8651f', COLOR.red, '#eef000', COLOR.white, '#127a2c', '#1c63c4', '#00d410', COLOR.white],
      look: sticker(0.047, 0.045, 0.03),
      example: '[R, U]',
    };
  },
  'calvins-4x4-inverted-glassy-house-cube-i': () => {
    const cuts = cube(4, 0.5184);
    const outer = (i: number) => i === 0 || i === 3;
    const [, , a] = slantedRoof(0.979);
    const [, , , b] = slantedRoof(1.0256);
    return {
      axes: STRAIGHT,
      cuts,
      blocks: cells(cuts, (x, y, z) => (y > 1 || (y === 1 && (x === 3 || (outer(z) && x > 0))) ? 0 : 1)),
      grips: gripsOf(STRAIGHT, cuts),
      meta: "Calvin's Puzzle",
      about: 'A house on its roof: a see-through 4×4 above, and pieces of a black 4×4 Fisher cube below, which reach one layer higher on the left than on the right. Turns of the roof change the shape. The colours at the back follow the usual scheme.',
      bodies: [
        { faces: boxBody([1, 1, 1], SIX), clear: true, plastic: '#e4ebf0' },
        { faces: [{ s: a, color: 6 }, { s: b, color: 0 }, { s: plane(Z, 1.0666), color: 7 }, { s: plane(neg(Z), 1.0666), color: 5 }] },
      ],
      colors: ['#0f73bd', COLOR.green, '#d4303a', '#f08a1c', '#f2c313', COLOR.white, '#ef7d22', '#ece90f'],
      look: sticker(0.03, 0.045, 0.03),
      views: { ...BOX_VIEWS, corner: { dir: look(38, 12), up: Y } },
      example: '[R, D]',
    };
  },
  'calvins-sydney-opera-house-4x4-i': () => {
    const cuts = cube(4, 0.5);
    const tilted = ([[2, -1, 2], [2, 2, -1], [-1, 2, 2]] as Vec3[]).map(normalize);
    return {
      axes: STRAIGHT,
      cuts,
      blocks: cells(cuts, (_, y) => (y > 1 ? 1 : 0)),
      grips: gripsOf(STRAIGHT, cuts),
      meta: "Calvin's Puzzle",
      about: 'The two upper layers come from a white 4×4 axis cube, the two lower ones from a stickerless pink 4×4. The shape changes as soon as the halves mix. The colours of the sides out of sight follow the usual schemes.',
      bodies: [
        { faces: boxBody([1, 1, 1], SIX), skin: 'paint' },
        { faces: tilted.flatMap((n, i): Face[] => [{ s: plane(n, 1.015), color: 6 + 2 * i }, { s: plane(neg(n), 1.015), color: 7 + 2 * i }]), plastic: '#ece9dd' },
      ],
      colors: ['#a4d60c', '#58b8e6', '#f3dc2a', '#f0f0ec', '#fb3f9d', '#f58a1f', '#1b86c0', '#2f9e48', '#ef4047', '#f0852a', '#f6f020', '#cfcfca'],
      look: sticker(0.036, 0.02, 0.026),
      example: '[R, U]',
    };
  },
  'tony-ufo-cube-5x5': () => {
    const u = UFO;
    const cuts: Cuts = [times(u, -1.5, -0.5, 0.5, 1.5), times(u, -1.5, -0.5, 0.5, 1.5), times(u, -1.5, -0.5, 0.5, 1.5)];
    const outer = (i: number) => i === 0 || i === 4;
    const pillar = (x: number, z: number) => outer(x) && outer(z);
    const I = Infinity;
    const halves = ([1, -1] as const).flatMap((sx) => ([1, -1] as const).flatMap((sz) => ([1, -1] as const).map((sy): Block => {
      const side = (s: number): [number, number] => (s > 0 ? [1.5 * u, I] : [-I, -1.5 * u]);
      const [x, y, z] = [side(sx), sy > 0 ? [0, 1.5 * u] : [-1.5 * u, 0], side(sz)];
      return { lo: [x[0], y[0], z[0]], hi: [x[1], y[1], z[1]], body: 0 };
    })));
    return {
      axes: STRAIGHT,
      cuts,
      blocks: [...cells(cuts, (x, y, z) => (outer(y) ? (outer(x) || outer(z) ? 1 : 0) : pillar(x, z) ? null : 0)), ...halves],
      grips: gripsOf(STRAIGHT, cuts, { wide: true }),
      meta: "Tony Fisher · Calvin's Puzzle",
      about: `A 5×5 whose top and bottom layers are a square cap in a ring from a 5×5 ball, while the corner columns of the three middle layers are two pieces instead of three, each half a layer longer. Those overhang the middle layer and block the turns between the inner layers until side turns carry them away. ${BLOCKS}`,
      bodies: [{ faces: boxBody([1, 1, 1], SIX) }, { faces: shared(ball([0, 0, 0], 2.92 * u), SIDES, SIX) }],
      colors: ['#f2cf16', '#f0efea', '#c9152a', '#f07518', '#3fbf37', '#1565b3'],
      look: bare(0.034),
      example: '[R, U]',
    };
  },
  'calvins-3x3x5-fisher-barrel-cuboid': () => trio('A 3×3×5 Fisher cuboid with its upright edges cut away: five eight-sided layers.', [{ faces: barrel() }], [COLOR.white, COLOR.blue, COLOR.yellow, COLOR.green, COLOR.orange, COLOR.red]),
  'calvins-3x3x5-fisher-rocket-v1': () => {
    const [a, b, c, d] = slanted((2 * TRIO) / Math.SQRT2);
    return trio(
      'Three layers of the Fisher barrel stand on two layers of the plain 3×3×5 Fisher cuboid, like a rocket on its base.',
      [{ faces: barrel() }, { faces: [...trioCaps(4, 5), { s: b, color: 0 }, { s: a, color: 1 }, { s: d, color: 2 }, { s: c, color: 3 }] }],
      [COLOR.white, COLOR.blue, COLOR.yellow, COLOR.green, COLOR.orange, COLOR.red],
      (_, y) => (y < 2 ? 1 : 0),
    );
  },
  'calvins-3x3x5-fisher-star-cuboid': () => {
    const flat = 1.5 * TRIO;
    const [a, b, c, d] = slanted((2 * TRIO) / Math.SQRT2);
    const square: Face[] = [plane(Z, flat), plane(X, flat), plane(neg(Z), flat), plane(neg(X), flat)].map((s, i) => ({ s, color: i }));
    // An edge shows two slanted sides, both in the colour of its own side of the star.
    const point = (color: number, s: Surf, t: Surf): Body => ({ faces: [...trioCaps(4, 5), { s, color }, { s: t, color }] });
    return trio(
      'A square 3×3×5 whose edges are pulled out to points, so that every layer is an eight-pointed star.',
      [{ faces: [...trioCaps(4, 5), ...square] }, point(0, a, b), point(1, a, d), point(2, c, d), point(3, b, c)],
      [COLOR.white, COLOR.green, COLOR.yellow, COLOR.blue, COLOR.red, COLOR.orange],
      (x, _, z) => (x === 1 && z === 2 ? 1 : x === 2 && z === 1 ? 2 : x === 1 && z === 0 ? 3 : x === 0 && z === 1 ? 4 : 0),
    );
  },
  'calvins-4x4x5-fisher-cuboid-center-shifted': () => {
    const u = 0.496;
    const cuts: Cuts = [times(u, -1, 0, 1), times(u, -1, 0, 1, 2), times(u, -1, 0, 1)];
    return {
      axes: FISHER,
      cuts,
      blocks: cells(cuts),
      grips: gripsOf(FISHER, cuts, { wide: true }),
      meta: "Calvin's Puzzle",
      about: `A 4×4×5 cut at 45° to its sides. Its core sits half a layer low: two layers below, three above. Quarter turns of the sides are possible and shift the shape. ${BLOCKS}`,
      bodies: [{ faces: boxBody([1, 1.235, 1], SIX, [0, -0.255, 0]) }],
      colors: CALVIN,
      look: sticker(0.05),
      middle: [0, 0.255, 0],
      example: '[R, U]',
    };
  },
  'crazybad-4x4x6-fisher-cuboid': () => ({
    ...plain(FISHER, [even(4, 0.485), even(6, 0.485), even(4, 0.485)], { wide: true }),
    meta: "Kevin Uhrik (CrazyBadCuber) · Calvin's Puzzle",
    about: `A fully functional 4×4×6 cut at 45° to its sides. Quarter turns of the sides are possible and shift the shape. ${BLOCKS}`,
    bodies: [{ faces: boxBody([1, 1.44, 1], SIX) }],
    colors: [COLOR.white, COLOR.yellow, COLOR.orange, COLOR.red, '#0f8f35', COLOR.blue],
    look: sticker(0.045),
    example: '[R, U]',
  }),
  'sidgman-2x4x6-fisher-cuboid': () => ({
    ...plain(FISHER, SIX_CUTS, { wide: true }),
    meta: "SIDGMAN · Calvin's Puzzle",
    about: `A 2×4×6 cut at 45° to its sides. ${SIX_SHIFT}`,
    bodies: [SIX_BODY],
    colors: CALVIN,
    look: SIX_LOOK,
    example: '[R2, U]',
  }),
  'sidgman-2x4x6-fisher-brick-wall-cube': () => {
    const own = askew(FISHER, SIX_CUTS, 1, [90, 0, 90, 0, 90, 0], 180, { wide: true });
    return {
      ...own,
      meta: "SIDGMAN · Calvin's Puzzle",
      about: `The 2×4×6 Fisher cuboid with every other layer turned a quarter, so that its sides look like brickwork. No side turn is possible until those layers are turned back. ${SIX_SHIFT}`,
      bodies: [SIX_BODY],
      colors: CALVIN,
      look: SIX_LOOK,
      example: `${own.lead.join(' ')} [R2, U]`,
    };
  },
  'sidgman-2x4x6-fisher-spiral-cube': () => {
    const u = SIX_U;
    const I = Infinity;
    const blocks = slabs(SIX_CUTS[1]).flatMap(([lo, hi]) =>
      ([1, -1] as const).flatMap((sx) => ([1, -1] as const).flatMap((sz): Block[] => {
        // In two quarters the cut crosses one axis, in the other two the other.
        const long = (s: number): [number, number] => (s > 0 ? [0, I] : [-I, 0]);
        const split = (s: number): [number, number][] => (s > 0 ? [[0, u], [u, I]] : [[-u, 0], [-I, -u]]);
        const pairs = sx === sz ? split(sx).map((x) => [x, long(sz)]) : split(sz).map((z) => [long(sx), z]);
        return pairs.map(([x, z]) => ({ lo: [x[0], lo, z[0]], hi: [x[1], hi, z[1]], body: 0 }));
      })),
    );
    const cuts: Cuts = [times(u, -1, 0, 1), SIX_CUTS[1], times(u, -1, 0, 1)];
    return {
      axes: FISHER,
      cuts,
      blocks,
      grips: gripsOf(FISHER, cuts, { wide: true }),
      meta: "SIDGMAN · Calvin's Puzzle",
      about: `A 2×4×6 whose cuts form a spiral on the top and the bottom. Only the levels and the two middle cuts are open at first; half turns along those open the others. ${SIX_SHIFT}`,
      bodies: [SIX_BODY],
      colors: CALVIN,
      look: SIX_LOOK,
      example: '2Rw2 F U',
    };
  },
  'hunter-pillowed-2x4x6-cuboid': () => pillowed([1.001, 1.515, 1.038], 6.5, 0.041),
  'lefun-3x3x2-pie': () => {
    const s = 1 / 1.68;
    const cuts: Cuts = [times(s, -0.5, 0.5), times(s, -0.5, 0.5), [0]];
    const t = 0.95 * s;
    const side = cylinder([0, 0, 0], Z, 1);
    const half = (front: boolean): Body => ({ faces: [{ s: side, color: front ? 2 : 3 }, { s: plane(Z, t), color: 0 }, { s: plane(neg(Z), t), color: 1 }] });
    return {
      axes: STRAIGHT,
      cuts,
      main: 2,
      blocks: cells(cuts, (_x, _y, z) => (z ? 0 : 1)),
      grips: gripsOf(STRAIGHT, cuts, { degrees: [180, 180, 90] }).filter((g) => g.name !== 'M' && g.name !== 'E'),
      meta: 'Lefun',
      about: 'A 3×3×2 as a flat round barrel: the two round layers take quarter turns, the sides half turns only. The shop says that the colours come at random.',
      bodies: [half(true), half(false)],
      colors: [COLOR.white, '#f3dc2a', '#3cb54a', '#f58220'],
      look: bare(0.04),
      views: { corner: { dir: look(30, 28), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(60, 12), up: Y } },
      example: '(R2 F)3',
    };
  },
  'zoneden-octic': () => {
    const [a, b] = [OCTIC_A, OCTIC_B];
    const c = [-b, -a, a, b];
    const cuts: Cuts = [c, c, c];
    const tip = (i: number) => i === 0 || i === 4;
    const pairs = [[0, 1], [0, 2], [1, 2]].flatMap(([i, j]) => [1, -1].flatMap((s) => [1, -1].map((t): Vec3 => {
      const v = [0, 0, 0];
      [v[i], v[j]] = [s, t];
      return v as unknown as Vec3;
    })));
    const corners = [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z): Vec3 => [x, y, z])));
    const faces = [...pairs.map((v) => [v, 2 * b - OCTIC_SEAM] as const), ...corners.map((v) => [v, 2 * b + a - OCTIC_SEAM] as const)].flatMap(([v, d]) =>
      shared(plane(normalize(v), d / length(v)), SIDES.filter((n) => dot(n, v) > 0), SIDES.flatMap((n, i) => (dot(n, v) > 0 ? [i] : []))));
    return {
      axes: STRAIGHT,
      cuts,
      blocks: cells(cuts, (x, y, z) => ([x, y, z].filter(tip).length > 1 ? null : 0)),
      grips: gripsOf(STRAIGHT, cuts),
      meta: 'Zoneden',
      about: 'A Cross Cube, a 3×3×3 with an extra layer on every side, in a body with twelve sides across its edges and eight across its corners. Each of the six tips has one colour, and the seams between colours run through the pieces. This is Octic IV, stickerless with yellow opposite green; the sixth colour is out of sight in the photos and is a guess.',
      bodies: [{ faces }],
      colors: ['#f7841f', '#f0efea', '#f1e01c', '#58c53a', '#f03c96', '#2ba6dc'],
      look: bare(0.012),
      example: '[2R, 2U]',
    };
  },
  'qiyi-sail-4x4': () => sail(4, 0.05, 0.5, ['#1f5fe0', '#17a338', COLOR.white, '#c5e02a', '#b3202a', '#f2701f']),
  'qiyi-sail-5x5': () => sail(5, 0.027, 0.5415, ['#d6202c', '#f2701f', '#2448d8', '#17a338', COLOR.white, COLOR.yellow]),
  'qiyi-sail-7x7': () => sail(7, 0.031, 0.607, ['#f47a4a', '#d6202c', '#23cf33', '#2448d8', COLOR.white, COLOR.yellow]),
  'ninja-ghost-cube': () => {
    const own = ghost3(GHOSTS.cube);
    return {
      ...own,
      blocks: own.blocks.map((b, body) => ({ ...b, body })),
      meta: 'Adam G. Cowan · Ninja',
      about: `Adam Cowan's Ghost Cube: a 3×3×3 tilted inside a cube, its three layers standing at angles of their own. ${LEADS} The clear Ninja has coloured stickers that follow no sides: it is solved by shape. The three sides that the shop does not show are coloured by guess.`,
      bodies: NINJA.map((row) => ({ faces: boxBody([1, 1, 1], [...row].map((c) => 'omgbs'.indexOf(c))), clear: true, plastic: '#e4ebf0' })),
      colors: ['#dd7a1b', '#b5318f', '#1b8f30', '#2159b8', '#6f766f'],
      look: sticker(GHOSTS.cube.border, 0.04, 0.03),
      example: `${own.lead.join(' ')} [R, U]`,
    };
  },
  'mefferts-ghost-hedgehog': () => {
    const own = ghost3(GHOSTS.barrel);
    const { high } = GHOSTS.barrel;
    return {
      ...own,
      meta: "Benjy Oliver · Adam G. Cowan · Meffert's",
      about: `Benjy Oliver's round Ghost Cube: a 3×3×3 tilted inside a barrel, its three layers standing at angles of their own. ${LEADS} One colour: solved by shape.`,
      bodies: [{ faces: [{ s: cylinder([0, 0, 0], Y, 1), color: 0 }, { s: plane(Y, high), color: 0 }, { s: plane(neg(Y), high), color: 0 }] }],
      colors: ['#f2c414'],
      look: sticker(GHOSTS.barrel.border, 0.03, 0.03),
      example: `${own.lead.join(' ')} [R, U]`,
    };
  },
  'tony-pineapple-cube': () => {
    const { u, ball: r } = PINEAPPLE;
    const cuts = cube(5, u);
    const outer = (i: number) => Number(i === 0 || i === 4);
    return {
      ...plain(STRAIGHT, cuts),
      blocks: cells(cuts, (x, y, z) => (outer(x) + outer(y) + outer(z) > 1 ? 1 : 0)),
      meta: "Tony Fisher · Calvin's Puzzle",
      about: 'A 5×5 whose corners and edges make a ball, while the 3×3 centres of all six sides stand out of it as blocks. Any turn of an inner layer changes the shape, yet nothing ever blocks. Pieces of the ball that lie between two sides have the colours of both.',
      bodies: [{ faces: boxBody([1, 1, 1], SIX) }, { faces: shared(ball([0, 0, 0], r), SIDES, SIX) }],
      colors: ['#1d6796', '#2fbf4a', '#f4672a', '#d01f33', '#dcdce0', '#f0c419'],
      look: bare(0.034),
      example: '[2R, 2U]',
    };
  },
};

/** The four sides of a Fisher cube that lies along the front axis: upper right, upper left, lower left, lower right. */
function slantedRoof(half: number): Surf[] {
  return ([[1, 1, 0], [-1, 1, 0], [-1, -1, 0], [1, -1, 0]] as Vec3[]).map((n) => plane(normalize(n), half));
}

const built = new Map<GridModId, Spec>();

export function specOf(id: GridModId): Spec {
  const hit = built.get(id);
  if (hit) return hit;
  const spec = finish(id, DRAFTS[id]());
  built.set(id, spec);
  return spec;
}

export function finish(id: GridModId, d: Draft): Spec {
  const entry = GRID_MODS.find((p) => p.id === id)!;
  const layers = Math.max(...d.cuts.map((c) => c.length + 1));
  return {
    main: 1,
    axes: STRAIGHT,
    middle: [0, 0, 0],
    views: BOX_VIEWS,
    lead: [],
    scramble: Math.min(100, 20 * (layers - 1)),
    ...d,
    id,
    name: entry.title,
    kind: entry.kind,
    about: `${d.about} ${SHOP(id)}`,
    recipe: recipeFor(id),
  };
}
