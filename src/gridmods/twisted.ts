/**
 * Mirror cubes with a twist: glued into brick walls (Manqube's Burr Mirrors) or round four corners (Xu's AI Bandaged Mirror), built on a
 * 7×7 whose cuts are partly hidden (Lee's Super Mirror), with round edges (Penrose) and with twisted sides (Curvy).
 * All sizes are fitted to the makers' photos by tools/twisted: docs/twisted-mirrors.md. Units are halves of the body's width.
 */

import type { GridModId } from './ids';
import { COLOR, type Cuts, type Draft, STRAIGHT, X, Y, Z, boxBody, cells, cube, foil, gripsOf, neg, plain, sticker } from './kit';
import type { Block, Body, Face, Triple } from './spec';
import { bend, scoop } from './surface';
import { type Vec3, dot } from '../puzzle/vec';

/** The mechanism's centre seen from the body's middle, and the thickness of an inner layer. */
interface Size {
  readonly c: Triple;
  readonly u: number;
}
export const SIZES = {
  burr4: { c: [0.043, 0.198, 0.126], u: 0.363 },
  burr5: { c: [-0.068, 0.163, -0.127], u: 0.24 },
  ai: { c: [-0.162, -0.1, -0.047], u: 0.373 },
  /** `round`: the radii of the edges along x, y and z. */
  penrose: { c: [-0.219, 0.074, 0.152], u: 0.351, round: [0.81, 0.45, 0.82] },
  curvy: { c: [-0.2, -0.063, -0.135], u: 0.331, arc: 2.47, dent: 0.78 },
  /** `thin`: the hidden middle layer of the 7×7 core; `u` is two of its layers. */
  super: { c: [0.172, 0.032, -0.099], thin: 0.18, u: 0.202 * 2 },
} as const satisfies Record<string, Size & Record<string, unknown>>;

const FROM = {
  manqube: (page: string) => `Modelled on the maker's photos at <a href="https://${page}" target="_blank" rel="noopener">${page.startsWith('manqube') ? 'Manqube' : 'The Designer Puzzles'}</a>.`,
  cubein: (handle: string) => `Modelled on the photos at <a href="https://cubein.cn/products/${handle}" target="_blank" rel="noopener">CubeIn</a>.`,
};
const mirrorBody = (c: Triple): Body[] => [{ faces: boxBody([1, 1, 1], undefined, c) }];

// ------------------------------------------------------------------------------------------------- the Burr Mirrors

type Side = 'top' | 'front' | 'right' | 'back' | 'left' | 'bottom';
/** Every side in rows from its top as seen from outside, a letter for each brick. The back is up on the top, the front on the bottom. */
type Bricks = Readonly<Record<Side, string>>;
/** The cell (from the left, the bottom and the back) of a place on a side of an n×n. */
const cellAt = (side: Side, row: number, col: number, n: number): Triple => {
  const m = n - 1;
  return ({ top: [col, m, row], bottom: [col, 0, m - row], front: [col, m - row, m], back: [m - col, m - row, 0], right: [m, m - row, m - col], left: [0, m - row, col] } as Record<Side, Triple>)[side];
};
export const BURR4: Bricks = { top: 'abbc adec fdeg fhhg', front: 'abbc ddee fggh iijj', right: 'aabb cdde ffgg hiij', back: 'abbc ddee fggh iijj', left: 'aabb cdde ffgg hiij', bottom: 'aabb cdde cffe gghh' };
export const BURR5: Bricks = {
  top: 'abbbc adefc gdefh idefj ikkkj', front: 'abbbc ddeff ghhhi jjkll mnnno', right: 'aabcc deeef gghii jkkkl mmnoo',
  back: 'abbbc ddeff ghhhi jjkll mnnno', left: 'aabcc deeef gghii jkkkl mmnoo', bottom: 'abbbc adefc gdefh idefj ikkkj',
};

/** The bricks as boxes of cells: cells with the same letter on any side are glued together. */
export function bricks(sides: Bricks): { lo: Triple; hi: Triple }[] {
  const n = sides.top.split(' ').length;
  const group = new Map<string, Triple[]>();
  for (const side of Object.keys(sides) as Side[]) {
    const letters = new Map<string, Triple[]>();
    sides[side].split(' ').forEach((row, r) => [...row].forEach((l, c) => letters.set(l, [...(letters.get(l) ?? []), cellAt(side, r, c, n)])));
    for (const list of letters.values()) {
      const all = [...new Map([...list, ...list.flatMap((x) => group.get(x.join()) ?? [])].map((x) => [x.join(), x])).values()];
      for (const x of all) group.set(x.join(), all);
    }
  }
  return [...new Set(group.values())].map((list) => ({
    lo: [0, 1, 2].map((k) => Math.min(...list.map((x) => x[k]))) as unknown as Triple,
    hi: [0, 1, 2].map((k) => Math.max(...list.map((x) => x[k])) + 1) as unknown as Triple,
  }));
}
/** Boxes of cells as blocks of a mechanism. */
const glued = (cuts: Cuts, boxes: readonly { lo: Triple; hi: Triple }[]): Block[] => {
  const at = cuts.map((c) => [-Infinity, ...c, Infinity]);
  return boxes.map(({ lo, hi }) => ({ lo: lo.map((i, k) => at[k][i]) as unknown as Triple, hi: hi.map((i, k) => at[k][i]) as unknown as Triple, body: 0 }));
};
const STUCK = 'A turn is blocked where a joined piece lies across the cut.';

function burr(n: 4 | 5, { c, u }: Size, sides: Bricks, colors: readonly [foil: string, plastic: string], meta: string, about: string, page: string): Draft {
  const cuts = cube(n, u);
  return {
    axes: STRAIGHT,
    cuts,
    blocks: glued(cuts, bricks(sides)),
    grips: gripsOf(STRAIGHT, cuts, { wide: true }),
    meta,
    about: `${about} ${STUCK}`,
    source: FROM.manqube(page),
    bodies: mirrorBody(c),
    colors: [colors[0]],
    look: { ...foil(n === 4 ? 0.038 : 0.036, 0.035, 0.026), plastic: colors[1] },
    middle: neg(c),
    example: n === 4 ? '[U 2D F2, U2]' : '[2U 2D R2, E2]',
  };
}

// ------------------------------------------------------------------------------------------- the AI Bandaged Mirror

/** Four corners grown to 2×2×2 blocks, none of which share an edge of the cube; the other pieces are free. */
const AI: readonly { lo: Triple; hi: Triple }[] = [{ lo: [2, 2, 2], hi: [4, 4, 4] }, { lo: [0, 2, 0], hi: [2, 4, 2] }, { lo: [0, 0, 2], hi: [2, 2, 4] }, { lo: [2, 0, 0], hi: [4, 2, 2] }];
function ai({ c, u }: Size): Draft {
  const cuts = cube(4, u);
  const taken = (x: Triple) => AI.some(({ lo, hi }) => x.every((v, k) => v >= lo[k] && v < hi[k]));
  return {
    axes: STRAIGHT,
    cuts,
    blocks: [...glued(cuts, AI), ...cells(cuts, (x, y, z) => (taken([x, y, z]) ? null : 0))],
    grips: gripsOf(STRAIGHT, cuts, { wide: true }),
    meta: 'Xu · 8 cm',
    about: `A 4×4 mirror cube in which four corners have each grown together with everything next to them into a block of 2×2×2. ${STUCK} One colour, solved by shape.`,
    source: FROM.cubein('xucube-ai-bandaged-mirror-4x4x4'),
    bodies: mirrorBody(c),
    colors: [COLOR.silver],
    look: foil(0.046, 0.035, 0.026),
    middle: neg(c),
    example: "[2Uw2, 2Rw' 2Lw']",
  };
}

// --------------------------------------------------------------------------------------------------- the Super Mirror

/**
 * A 7×7 whose layers next to the outer ones are joined in pairs. Of its cuts four on each axis could open; when solved the pieces hold one of
 * the two in the middle shut, the lower one from left to right and from bottom to top, the upper one from back to front.
 */
function superMirror({ c, thin, u }: typeof SIZES.super): Draft {
  const [far, near] = [thin / 2 + u, thin / 2];
  const cuts: Cuts = [[-far, near, far], [-far, near, far], [-far, -near, far]];
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts),
    grips: gripsOf(STRAIGHT, cuts, { wide: true, within: () => [-far, -near, near, far] }),
    meta: 'Lee · JuMo · 9 cm',
    about: 'It looks like a 4×4 mirror cube, but a 7×7 turns inside: its middle cut lies off the middle of the mechanism, so once an outer layer is turned the cuts no longer meet and the inner layers lock. Only the outer layers always turn; the thin middle layer opens up between the hidden cuts. One colour, solved by shape.',
    source: `Modelled on the photos at <a href="https://www.thecubicle.com/products/lee-super-mirror-4x4x4" target="_blank" rel="noopener">TheCubicle</a> and <a href="https://cubein.cn/products/jumo-super-4x4-mirror-cube-3d-printed-custom-puzzle" target="_blank" rel="noopener">CubeIn</a>.`,
    bodies: mirrorBody(c),
    colors: [COLOR.silver],
    look: foil(0.046, 0.035, 0.026),
    middle: neg(c),
    example: "[2U, 2R']",
  };
}

// ------------------------------------------------------------------------------------------------ the Penrose Mirror

function penroseMirror({ c, u, round }: typeof SIZES.penrose): Draft {
  // Three edges that never meet are round, and each colour runs over one of them.
  const over = (a: Vec3, b: Vec3, r: number): Face['s'] => bend(a, b, 1 - dot(a, c), r, 1 - dot(b, c));
  return {
    ...plain(STRAIGHT, cube(4, u)),
    meta: 'Manqube · 8.5 cm',
    about: 'A 4×4 mirror cube with three of its twelve edges rounded, no two of which meet. Each of the three colours runs over a round edge from one side to the next. The shape tells where a piece belongs, so the pieces that the colours alone would leave alike are easy to tell apart. Any turn is always possible.',
    source: FROM.manqube('thedesignerpuzzles.com/product/4x4x4-penrose-mirror-cube/'),
    bodies: [{ faces: [{ s: over(Y, neg(Z), round[0]), color: 0 }, { s: over(Z, neg(X), round[1]), color: 1 }, { s: over(X, neg(Y), round[2]), color: 2 }] }],
    colors: ['#f4dc18', '#ee5a20', '#0fa04a'],
    look: sticker(0.04, 0.04, 0.03),
    middle: neg(c),
    example: '[R, 2U]',
  };
}

// -------------------------------------------------------------------------------------------------- the Curvy Mirror

const AXES: readonly Vec3[] = [X, Y, Z];
/** The twelve edges: along `a`, between the sides `u` and a × u. */
const EDGES = AXES.flatMap((a, k) => AXES.filter((_, i) => i !== k).flatMap((v) => [v, neg(v)]).map((u) => ({ a, u, k })));
function curvyMirror({ c, u, arc, dent }: typeof SIZES.curvy): Draft {
  const cuts = cube(4, u);
  const at = neg(c);
  const strips = EDGES.map((e) => ({ ...e, s: scoop(e.a, e.u, at, arc, dent) }));
  const outer = (i: number) => i === 0 || i === 3;
  // The strips are black on the corners and, as the photos show, on five of the pieces beside them: a small triangle each. Those of
  // (0, 1, 0) and (1, 3, 0) are in no photo and left bare.
  const black = new Set(['0,3,1', '1,0,0', '1,3,3', '3,0,1', '3,1,0']);
  const bodies = Array.from({ length: 8 }, (_, bits): Body => ({ faces: [...boxBody([1, 1, 1], undefined, c), ...strips.map(({ s, k }): Face => ({ s, color: (bits >> k) & 1 ? 0 : -1 }))] }));
  return {
    axes: STRAIGHT,
    cuts,
    blocks: cells(cuts, (...i) => (i.every(outer) || black.has(i.join()) ? i.reduce((b, x, k) => b + (outer(x) ? 1 << k : 0), 0) : 0)),
    grips: gripsOf(STRAIGHT, cuts),
    meta: 'Manqube · 9 cm',
    about: 'A 4×4 mirror cube with twisted sides: each is flat only inside four long arcs, and along every edge a hollow strip winds from one side to the next, so that the corners stand out. One colour, solved by shape. Any turn is always possible.',
    source: FROM.manqube('thedesignerpuzzles.com/product/4x4x4-curvy-mirror-cube/'),
    bodies,
    colors: ['#15181a'],
    look: { ...sticker(0.036, 0.02, 0.014), plastic: '#f3e443' },
    middle: neg(c),
    example: '[R, 2U]',
  };
}

export const TWISTED = {
  'manqube-4x4-burr-mirror': () => burr(4, SIZES.burr4, BURR4, ['#1565d8', '#a9aaa0'], 'Manqube · 8 cm', 'The Burr Cube, whose 1×1×2 bricks hold each other like those of a wooden burr, as a mirror cube: every layer has another thickness and all stickers one colour, so it is solved by shape.', 'manqube.com/puzzles/4x4x4-burr-mirror-cube/'),
  'manqube-5x5-burr-mirror': () => burr(5, SIZES.burr5, BURR5, ['#7d2a97', '#f08abb'], 'Manqube · 8.5 cm', 'The 5×5 Burr Cube as a mirror cube: bars of 1×1×2 and 1×1×3 with a few single pieces between them, layers of different thickness and one colour. It is solved by shape.', 'manqube.com/puzzles/5x5x5-burr-mirror/'),
  'manqube-4x4-curvy-mirror': () => curvyMirror(SIZES.curvy),
  'manqube-4x4-penrose-mirror': () => penroseMirror(SIZES.penrose),
  'lee-super-mirror-4x4': () => superMirror(SIZES.super),
  'xu-ai-bandaged-mirror-4x4': () => ai(SIZES.ai),
} satisfies Partial<Record<GridModId, () => Draft>>;

