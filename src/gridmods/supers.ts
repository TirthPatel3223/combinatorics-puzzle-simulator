/**
 * Calvin's "super" 3×3s. The Super Fisher is a 3×3 that lies in its cube like a Fisher cube twice over. The Lite-Super
 * cubes are a Fisher cube and a star with stickers of a supercube: along its edges a sticker shows the colours of the sides
 * next to it. The numbers are measured on photos (tools/gridmods/super_marks.py) and told in docs/super-fishers.md.
 */

import { type Vec3, dot, length, normalize, sub } from '../puzzle/vec';
import type { GridModId } from './ids';
import { type Cuts, type Draft, FISHER, SIDES, SIX, STRAIGHT, X, Y, Z, boxBody, cells, look, neg, plain, settled, sticker } from './kit';
import type { Body, Face, Look } from './spec';
import { type Surf, plane } from './surface';

/** Half the middle layer, the same for all four and in all directions; half the cube is 1. */
export const CORE = 0.344;
const BORDER = 0.065;
/** How wide the coloured bands are. */
export const BAND = 0.13;
/** Half the height of the star; half the side of its square is 1. */
export const STAR_HEIGHT = 1.065;

const three = (u: number): Cuts => [[-u, u], [-u, u], [-u, u]];
const skin = (border: number): Look => sticker(border, 0.036, 0.026);
const TURNS = 'Every layer can always turn; side turns change the shape.';
/** Right, left, up, down, front, back. */
const BRIGHT = ['#35bf5a', '#12b0ee', '#eeeff2', '#fbe60a', '#f8a51d', '#e2382c'];

/** A side that a sticker's band looks to: its direction, how far the outline lies that way, and its colour. */
interface Side {
  readonly to: Vec3;
  readonly at: number;
  readonly color: number;
}

/** One face whose stickers have a band of the neighbour's colour along every one of these sides, mitred at the corners. */
export function banded(s: Surf, color: number, sides: readonly Side[], deep: number): Face[] {
  const line = (v: Vec3, d: number): Surf => plane(normalize(v), d / length(v));
  return [
    { s, color, split: true, only: sides.map(({ to, at }) => line(to, at - deep)) },
    ...sides.map((a): Face => ({
      s,
      color: a.color,
      split: true,
      only: [line(neg(a.to), deep - a.at), ...sides.filter((b) => b !== a && dot(a.to, b.to) > -0.99).map((b) => line(sub(b.to, a.to), b.at - a.at))],
    })),
  ];
}

/** The four sides beside one of a cube's, each `at(k)` away along axis k. */
const beside = (i: number, at: (k: number) => number): Side[] => SIDES.flatMap((to, j) => (j >> 1 === i >> 1 ? [] : [{ to, at: at(j >> 1), color: j }]));

/** A 3×3 turned like a Fisher cube about the upright line, and then once more about the line through the left front edge. */
export function superFisher(u = CORE, border = BORDER): Draft {
  const r = Math.SQRT1_2;
  const { axes } = settled([[r, 0, -r], [0.5, r, 0.5], [0.5, -r, 0.5]], three(u), 1, [0, 0, 0]);
  return {
    ...plain(axes, three(u)),
    meta: "Calvin's Puzzle",
    about: `A 3×3 turned by 45° inside its cube twice, about two different lines. Top and bottom look like a Fisher cube, and each of the four sides has a slanted cross and one upright cut. ${TURNS} No corner of the cube is a corner of the 3×3 inside.`,
    bodies: [{ faces: boxBody([1, 1, 1], SIX) }],
    colors: ['#e8402f', '#f58220', '#eeeff2', '#f6d51f', '#0a9a63', '#0a62d6'],
    look: skin(border),
    example: '[R, U]',
  };
}

/** The Fisher cube with bands on all sides (type 1), or on top and bottom only (type 2). */
export function superFisherLite(type: 1 | 2, u = CORE, border = BORDER, band = BAND): Draft {
  const deep = border + band;
  const planes = SIDES.map((n) => plane(n, 1));
  const rim = (i: number) => banded(planes[i], i, beside(i, () => 1), deep);
  // The piece in the middle of a side has bands along its own four edges.
  const wide = 1 - u * Math.SQRT2;
  const frame = (i: number) => banded(planes[i], i, beside(i, (k) => (k === 1 ? u : wide)), deep);
  const upright = (i: number) => i >> 1 === 1;
  const bodies: Body[] = [{ faces: SIDES.flatMap((_, i): Face[] => (type === 1 || upright(i) ? rim(i) : [{ s: planes[i], color: i }])) }];
  if (type === 1) bodies.push({ faces: SIDES.flatMap((_, i): Face[] => (upright(i) ? [{ s: planes[i], color: i }] : frame(i))) });
  return {
    ...plain(FISHER, three(u)),
    blocks: cells(three(u), (x, y, z) => (type === 1 && x !== 1 && y === 1 && z !== 1 ? 1 : 0)),
    meta: "Calvin's Puzzle",
    about: type === 1
      ? `A Fisher cube in the stickers of a supercube: along the edges of the cube every sticker has a band in the colour of the next side, and the sticker in the middle of each side has four. On a plain Fisher cube nobody sees whether such a middle piece stands upside down; here it shows, and must be put right, too. ${TURNS}`
      : `A Fisher cube whose top and bottom have the stickers of a supercube: a band in the colour of the next side runs along their edges. The bands lie on pieces that show those colours anyway, so it is solved like a plain Fisher cube. ${TURNS}`,
    bodies,
    colors: BRIGHT,
    look: skin(border),
    views: type === 1
      ? { corner: { dir: look(38, 26), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(0, 45), up: Y } }
      : { corner: { dir: look(38, 36), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: look(0, 45), up: Y } },
    example: '[R, U]',
  };
}

/** A square 3×3 whose upright edges in the middle of the sides are drawn out to points: seen from the top, two equal squares. */
export function superStar(u = CORE, half = STAR_HEIGHT, border = BORDER, band = BAND): Draft {
  const deep = border + band;
  const top = plane(Y, half);
  const bottom = plane(neg(Y), half);
  const both = (sides: readonly Side[]): Face[] => [...banded(top, 2, sides, deep), ...banded(bottom, 3, sides, deep)];
  const flat = SIDES.flatMap((to, color): Side[] => (color >> 1 === 1 ? [] : [{ to, at: 1, color }]));
  const point = (color: number): Body => {
    const n = SIDES[color];
    const across = color < 2 ? Z : X;
    const sides = [1, -1].map((s): Side => ({ to: normalize([n[0] + s * across[0], 0, n[2] + s * across[2]]), at: 1, color }));
    return { faces: [...both(sides), ...sides.map((x): Face => ({ s: plane(x.to, x.at), color }))] };
  };
  return {
    ...plain(STRAIGHT, three(u)),
    // The middle column is plain and belongs to the square.
    blocks: cells(three(u), (x, _, z) => (z === 1 && x !== 1 ? (x === 2 ? 1 : 2) : x === 1 && z !== 1 ? (z === 2 ? 3 : 4) : 0)),
    meta: "Calvin's Puzzle",
    about: `A 3×3 in the shape of an eight-pointed star, with the stickers of a supercube on top and bottom: a band in the colour of the next side runs along the outline. The bands lie on pieces that show those colours anyway, so it is solved like a star without them. ${TURNS}`,
    bodies: [{ faces: [...both(flat), ...flat.map((x): Face => ({ s: plane(x.to, 1), color: x.color }))] }, point(0), point(1), point(4), point(5)],
    colors: BRIGHT,
    look: skin(border),
    views: { corner: { dir: look(26, 40), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: look(45, 0), up: Y } },
    example: '[R, U]',
  };
}

export const SUPERS = {
  'super-fisher-3x3-cube': () => superFisher(),
  'calvins-lite-super-fisher-cube-v1': () => superFisherLite(1),
  'calvins-lite-super-fisher-cube-v2': () => superFisherLite(2),
  'calvins-lite-super-star-cube': () => superStar(),
} satisfies Partial<Record<GridModId, () => Draft>>;
