/**
 * VeryPuzzle's Super Star. Its 32 corners stand like the faces of a football: 12 with five points and 20 with six. Between every
 * two neighbours lies one piece, 90 in all: a splinter between two corners and the bottoms of the two pits beside it. A corner turns
 * with the pieces that end in it. Lengths are in distances of a six-pointed corner from the middle.
 */
import { type Vec3, add, cross, dot, length, normalize, scale } from '../../puzzle/vec';
import type { Grip, Part, Spec } from '../spec';
import { STAR_COLORS } from './superstar.colors';

const PHI = (1 + Math.sqrt(5)) / 2;
const signs = [1, -1] as const;
const FIVE: readonly Vec3[] = signs.flatMap((s) => signs.flatMap((t): Vec3[] => [[0, s, t * PHI], [s, t * PHI, 0], [t * PHI, 0, s]])).map(normalize);
const SIX: readonly Vec3[] = [
  ...signs.flatMap((a) => signs.flatMap((b) => signs.map((c): Vec3 => [a, b, c]))),
  ...signs.flatMap((s) => signs.flatMap((t): Vec3[] => [[0, s * PHI, t / PHI], [s * PHI, t / PHI, 0], [t / PHI, 0, s * PHI]])),
].map(normalize);
/** Cosine between two sixes; a five and a six are closer. */
const SIX_SIX = Math.sqrt(5) / 3;
/**
 * Fitted to 27 corners and 20 pits marked on two photos, both cameras free (tools/petals/starpits.py): how far the five-pointed corners
 * stand from the middle, and the bottom of a pit as so much of the direction of its five and so much of those of its two sixes.
 */
export const FIT = { low: 0.942, five: 0.3243, six: 0.2917 } as const;

export interface Star {
  readonly dir: Vec3;
  /** Points of the star. */
  readonly n: 5 | 6;
  /** Its corner. */
  readonly tip: Vec3;
}
/** From the top down, then round. */
const fromTop = (a: Vec3, b: Vec3) => (Math.abs(a[1] - b[1]) > 1e-6 ? b[1] - a[1] : Math.atan2(a[0], a[2]) - Math.atan2(b[0], b[2]));
export const STARS: readonly Star[] = [
  ...[...FIVE].sort(fromTop).map((dir): Star => ({ dir, n: 5, tip: scale(dir, FIT.low) })),
  ...[...SIX].sort(fromTop).map((dir): Star => ({ dir, n: 6, tip: dir })),
];

const near = (a: Star, b: Star) => a !== b && !(a.n === 5 && b.n === 5) && dot(a.dir, b.dir) > SIX_SIX - 1e-6;

/** The bottom of the pit between three corners. */
export const pit = (stars: readonly Star[]): Vec3 => stars.reduce((p, s) => add(p, scale(s.dir, s.n === 5 ? FIT.five : FIT.six)), [0, 0, 0] as Vec3);

export interface Shard extends Part {
  /** The corners it joins, and the two stars its stickers belong to. */
  readonly ends: readonly [number, number];
  readonly sides: readonly [number, number];
}
export const SHARDS: readonly Shard[] = STARS.flatMap((a, i) => STARS.flatMap((b, j): Shard[] => {
  if (j <= i || !near(a, b)) return [];
  const sides = STARS.flatMap((s, k) => (near(s, a) && near(s, b) ? [k] : []));
  const mid = normalize([a.tip[0] + b.tip[0], a.tip[1] + b.tip[1], a.tip[2] + b.tip[2]]);
  return [{ kind: a.n === b.n ? 'six-six' : 'five-six', center: scale(mid, 0.9), ends: [i, j], sides: [sides[0], sides[1]] }];
}));

const FIVES = 'ABCDEFGHIJKL';
const SIXES = 'abcdefghijklmnopqrst';
/** Its own pieces are at 19° and 21° from the axis, the next ones at 35°. */
const REACH = Math.cos((28 * Math.PI) / 180);
const grips: readonly Grip[] = STARS.map((s, i) => {
  const [name, row] = i < 12 ? [FIVES[i], Math.floor(i / 6)] : [SIXES[i - 12], Math.floor((i - 12) / 5)];
  return {
    name, label: `${s.n}-pointed star ${name}`, group: s.n === 5 ? ['A–F', 'G–L'][row] : ['a–e', 'f–j', 'k–o', 'p–t'][row],
    axis: s.dir, at: [0, 0, 0], degrees: s.n === 5 ? 72 : 120, holds: (p) => dot(p, s.dir) > REACH * length(p), label3: scale(s.dir, 1.12),
  };
});

/** Which star a sticker shows towards, wherever its piece is. */
const facing = (n: Vec3): number => STARS.reduce((best, s, k) => (dot(s.dir, n) > dot(STARS[best].dir, n) ? k : best), 0);

export const superStar: Omit<Spec, 'id'> = {
  kind: 'Star ball', name: 'Super Star', meta: 'VeryPuzzle · Leslie Le',
  about: 'A ball of 12 five-pointed and 20 six-pointed stars. Every star turns: the five-pointed by 72°, the six-pointed by 120°, for its points are by turns of two kinds. The puzzle is solved when the stickers round every pit have one colour.',
  colors: STAR_COLORS, plastic: '#17181a', parts: SHARDS, grips, radius: 1.02, core: true,
  views: {
    corner: { dir: [0.345, 0.655, 0.672], up: [0, 1, 0] },
    face: { dir: STARS[2].dir, up: [0, 1, 0] },
    edge: { dir: SHARDS[0].center, up: [0, 1, 0] },
  },
  switched: true,
  legend: "<code>A</code> to <code>L</code> = a five-pointed star by 72° clockwise, <code>a</code> to <code>t</code> = a six-pointed one by 120°. Capital and small letters differ. <code>'</code> = anticlockwise. <code>(…) x 3</code> repeats.",
  // Round every pit one colour; the pits of one kind may have changed places only if the whole ball has been turned over.
  solved: (s) => {
    const seen = STARS.map(() => -1);
    return SHARDS.every((part, i) => {
      const { m } = s.pose(i);
      return part.sides.every((k) => {
        const [x, y, z] = STARS[k].dir;
        const at = facing([m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]);
        if (seen[at] < 0) seen[at] = k;
        return seen[at] === k;
      });
    });
  },
  // The star whose corner is nearest to the point clicked, of the two the piece reaches to.
  click: (_part, now, point) => {
    const own = grips.filter((g) => g.holds(now));
    const p = normalize(point);
    return own.reduce((a, b) => (dot(b.axis, p) > dot(a.axis, p) ? b : a)).name;
  },
  scramble: (random) => {
    const out: string[] = [];
    let last = -1;
    while (out.length < 90) {
      const g = Math.floor(random() * grips.length);
      if (g === last || (last >= 0 && dot(grips[g].axis, grips[last].axis) < -0.999)) continue;
      last = g;
      out.push(grips[g].name + (g < 12 ? ['', '2', "2'", "'"][Math.floor(random() * 4)] : ['', "'"][Math.floor(random() * 2)]));
    }
    return out;
  },
  example: "A b A' b'",
};

/** Where three planes meet. */
export function meet3(planes: readonly (readonly [Vec3, number])[]): Vec3 {
  const [[a, d], [b, e], [c, f]] = planes;
  const w = dot(a, cross(b, c));
  const [u, v, x] = [cross(b, c), cross(c, a), cross(a, b)];
  return [0, 1, 2].map((k) => (d * u[k] + e * v[k] + f * x[k]) / w) as unknown as Vec3;
}
