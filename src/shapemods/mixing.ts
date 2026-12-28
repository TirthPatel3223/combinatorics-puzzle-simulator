/**
 * Scrambles for the two Squares that random slices do not mix, on a plain model of their layers. Turns are in steps of 30°,
 * the way Square-1 algorithms are written.
 *
 * A layer has twelve places of 30°, read anticlockwise from above and starting where the slice meets it at the front, so
 * places 0 to 5 lie in the half that the slice turns over.
 */

import type { Rng } from './scramble';

/** One stretch of a scramble: the layers by (x, y), the circles by (u, d), and then the slice unless it is the end. */
export interface Stretch {
  readonly x: number;
  readonly y: number;
  readonly u?: number;
  readonly d?: number;
  readonly slice: boolean;
}

const mod = (k: number, n = 12): number => ((k % n) + n) % n;
/** -5 to 6 steps. */
export const short = (k: number): number => (mod(k) > 6 ? mod(k) - 12 : mod(k));
const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

// ---------------------------------------------------------------------------------------------------------------------
// The 2x2 Constrained Square-1: a random order by algorithms, and then the way to a random shape.

/** A layer as its cuts: bit i is set if one lies before place i. The top turns to the right, the bottom to the left. */
const turnedCuts = (cuts: number, by: number): number => {
  const k = mod(by);
  return ((cuts >> k) | (cuts << (12 - k))) & 0xfff;
};
const isOpen = (cuts: number): boolean => (cuts & 0x41) === 0x41;
/** The right half of a layer turned over: its inner cuts the other way round. */
const flipped = (cuts: number): number => {
  let out = 0;
  for (let i = 1; i < 6; i++) if (cuts & (1 << i)) out |= 1 << (6 - i);
  return out;
};
const openings = (cuts: number): number[] => Array.from({ length: 12 }, (_, k) => k).filter((k) => isOpen(turnedCuts(cuts, k)));

const join = (top: number, bottom: number): number => (top << 12) | bottom;
const topOf = (shape: number): number => shape >> 12;
const bottomOf = (shape: number): number => shape & 0xfff;
const sliced = (shape: number): number => {
  const [t, b] = [topOf(shape), bottomOf(shape)];
  return join((t & 0xfc1) | flipped(b), (b & 0xfc1) | flipped(t));
};
const turned = (shape: number, x: number, y: number): number => join(turnedCuts(topOf(shape), x), turnedCuts(bottomOf(shape), -y));

/** An edge, a corner, and so on round the top; the quarters of the bottom, lined up with the slice. */
export const SQUARE_SHAPE = join(0b011011011011, 0b001001001001);

/** Every shape in which the slice is free, with the fewest slices that lead to it. */
export function shapeMap(): Map<number, number> {
  const far = new Map<number, number>();
  let front = [SQUARE_SHAPE];
  for (let depth = 0; front.length; depth++) {
    const next: number[] = [];
    for (const shape of front) {
      if (far.has(shape)) continue;
      for (const x of openings(topOf(shape))) {
        for (const k of openings(bottomOf(shape))) {
          const s = turned(shape, x, -k);
          far.set(s, depth);
          const over = sliced(s);
          if (!far.has(over)) next.push(over);
        }
      }
    }
    front = next.filter((s) => !far.has(s));
  }
  return far;
}
let map: Map<number, number> | null = null;

/** A shortest way from the square shape to another, any one of them. */
export function wayTo(shape: number, rng: Rng): Stretch[] {
  map ??= shapeMap();
  const back: { x: number; y: number }[] = [];
  let at = shape;
  for (let depth = map.get(at)!; ; depth--) {
    const poses = openings(topOf(at)).flatMap((x) => openings(bottomOf(at)).map((k) => ({ x, y: -k })));
    const ways = depth ? poses.filter(({ x, y }) => map!.get(sliced(turned(at, x, y))) === depth - 1) : poses.filter(({ x, y }) => turned(at, x, y) === SQUARE_SHAPE);
    const way = pick(ways, rng);
    back.push(way);
    if (!depth) break;
    at = sliced(turned(at, way.x, way.y));
  }
  return back.reverse().map(({ x, y }, i, all) => ({ x: short(-x), y: short(-y), slice: i < all.length - 1 }));
}

/**
 * Algorithms that bring the solved shape back with the pieces in another order, found with tools/shapemods/constrained.mjs.
 * The bottom layer starts and ends half a step out of line: at rest its cuts lie in the middles of the sides. An odd number of
 * slices leaves one half of the middle layer turned over.
 */
export const ORDERS: readonly string[] = [
  '(0,-0.5) / (3,-3) / (-3,3) / (0,0.5)',
  '(3,-0.5) / (0,-3) / (3,3) / (-3,0) / (3,0.5)',
  '(4,-0.5) / (0,3) / (3,3) / (0,3) / (-1,0.5)',
  '(1,-0.5) / (3,3) / (2,-1) / (1,4) / (3,3) / (5,0.5)',
  '(1,-0.5) / (3,3) / (2,-1) / (1,-5) / (0,3) / (3,3) / (-1,0.5)',
  '(1,-0.5) / (3,3) / (0,-3) / (2,-4) / (1,4) / (3,3) / (2,0.5)',
];
/** Swaps two edges and nothing else: 20 slices, through shapes that random slices hardly ever find. */
export const PARITY = '(0,-0.5) / (0,3) / (1,0) / (-3,0) / (5,3) / (3,1) / (3,-2) / (0,2) / (0,-4) / (0,4) / (0,-4) / (0,-4) / (0,4) / (0,-4) / (0,2) / (0,-2) / (3,4) / (-3,0) / (3,-1) / (6,3) / (-3,-2.5)';

/** Reads `(x,y) / (x,y)`. */
export const stretches = (text: string): Stretch[] =>
  text.split('/').map((part, i, all) => {
    const [x, y] = (/\(([^,]+),([^)]+)\)/.exec(part)?.slice(1) ?? [0, 0]).map(Number);
    return { x, y, slice: i < all.length - 1 };
  });

/** Joins stretches: turns that no slice parts become one. */
export function joined(list: readonly Stretch[]): Stretch[] {
  const out: Stretch[] = [];
  for (const s of list) {
    const last = out[out.length - 1];
    if (last && !last.slice) out[out.length - 1] = { x: last.x + s.x, y: last.y + s.y, u: (last.u ?? 0) + (s.u ?? 0), d: (last.d ?? 0) + (s.d ?? 0), slice: s.slice };
    else out.push(s);
  }
  return out;
}

const HALF: Stretch = { x: 0, y: -0.5, slice: false };

/** Four algorithms from random sides, the parity one in every other scramble, and the way to one of all shapes. */
export function mixConstrained(rng: Rng): Stretch[] {
  map ??= shapeMap();
  const quarter = (): Stretch => ({ x: 3 * Math.floor(rng() * 4), y: 3 * Math.floor(rng() * 4), slice: false });
  const list: Stretch[] = [];
  for (let i = 0; i < 4; i++) list.push(quarter(), ...stretches(pick(ORDERS, rng)));
  if (rng() < 0.5) list.push(quarter(), ...stretches(PARITY));
  list.push(quarter(), HALF, ...wayTo(pick([...map.keys()], rng), rng));
  return joined(list);
}

// ---------------------------------------------------------------------------------------------------------------------
// The Bandaged Circle Square-1.

/** Both layers of a Square-1 with circles: which piece of the ring, and which wedge of the circle, fills each place. */
export interface Circles {
  readonly rings: readonly [Int8Array, Int8Array];
  readonly circles: readonly [Int8Array, Int8Array];
}
/** Corners that are one piece with their wedge of the circle: the one over blue and red in each layer. */
export const FUSED: readonly number[] = [6, 14];

/** The solved layers: pieces 0 to 7 above and 8 to 15 below. 0, 2, 4 and 7 of each are edges. */
export function solvedCircles(): Circles {
  const layer = (from: number) => Int8Array.from([0, 1, 1, 2, 3, 3, 4, 5, 5, 7, 6, 6], (i) => from + i);
  return { rings: [layer(0), layer(8)], circles: [layer(0), layer(8)] };
}

const spun = (a: Int8Array, by: number): Int8Array => a.map((_, i) => a[mod(i + by)]);
const free = (a: Int8Array): boolean => a[11] !== a[0] && a[5] !== a[6];
const spins = (a: Int8Array): number[] => Array.from({ length: 12 }, (_, k) => k).filter((k) => free(spun(a, k)));
export const isLocked = (ring: Int8Array): boolean => ring.includes(FUSED[0] as number) || ring.includes(FUSED[1] as number);

/** The layers after a stretch, or null if it is blocked. */
export function play({ rings, circles }: Circles, s: Stretch): Circles | null {
  const by = [s.x, -s.y];
  const own = [s.u ?? 0, -(s.d ?? 0)];
  if (own.some((k, i) => mod(k) !== 0 && isLocked(rings[i]))) return null;
  const r = rings.map((a, i) => spun(a, by[i])) as [Int8Array, Int8Array];
  const c = circles.map((a, i) => spun(a, by[i] + own[i])) as [Int8Array, Int8Array];
  if (!s.slice) return { rings: r, circles: c };
  if (![...r, ...c].every(free)) return null;
  const over = ([t, b]: readonly [Int8Array, Int8Array]): [Int8Array, Int8Array] => [t.map((v, i) => (i < 6 ? b[5 - i] : v)), b.map((v, i) => (i < 6 ? t[5 - i] : v))];
  return { rings: over(r), circles: over(c) };
}

interface Pose {
  readonly by: number;
  readonly own: number;
}

/** Every way to turn one layer so that the slice is free: the layer by `by`, and its circle, if it can, on by `own`. */
function poses(ring: Int8Array, circle: Int8Array): Pose[] {
  const ringAt = spins(ring);
  const circleAt = spins(circle);
  if (isLocked(ring)) return ringAt.filter((k) => circleAt.includes(k)).map((by) => ({ by, own: 0 }));
  return ringAt.flatMap((by) => circleAt.map((k) => ({ by, own: short(k - by) })));
}

export const areTogether = ({ rings }: Circles): boolean => isLocked(rings[0]) !== isLocked(rings[1]);

/**
 * As the maker scrambles it: first like any Square-1, and then the circle. Its circles only turn while both fused corners are in
 * the other layer, so the second part goes round this: slice the corners together, spin the circle that is free now, and slice on.
 */
export function mixCircle(rng: Rng, first = 12, rounds = 10): Stretch[] {
  const out: Stretch[] = [];
  let at = solvedCircles();
  /** Whether both fused corners are in one layer after the turns of a stretch and its slice. */
  const joins = (t: Pose, b: Pose): boolean => {
    const above = FUSED.map((id) => {
      const top = at.rings[0].includes(id);
      const place = (top ? at.rings[0] : at.rings[1]).indexOf(id);
      // The slice takes places 0 to 5 to the other layer.
      return mod(place - (top ? t.by : b.by)) < 6 !== top;
    });
    return above[0] === above[1];
  };
  /** A random turn that leaves the slice free, if there is one like `want`, and the slice. */
  const go = (want: (t: Pose, b: Pose) => boolean) => {
    const [top, bottom] = [0, 1].map((i) => poses(at.rings[i], at.circles[i]));
    // The slice twice in a row does nothing.
    const all = top.flatMap((t) => bottom.flatMap((b) => (out.length && !t.by && !t.own && !b.by && !b.own ? [] : [[t, b] as const])));
    const good = all.filter(([t, b]) => want(t, b));
    const [t, b] = pick(good.length ? good : all, rng);
    const s: Stretch = { x: short(t.by), y: short(-b.by), u: t.own, d: short(-b.own), slice: true };
    at = play(at, s)!;
    out.push(s);
  };
  for (let i = 0; i < first; i++) go(() => true);
  for (let i = 0; i < rounds; i++) {
    go(joins);
    // Spin the free circle, and part the corners in every other round, so that both circles have their turn.
    const part = rng() < 0.5;
    go((t, b) => (!!t.own || !!b.own) && joins(t, b) !== part);
  }
  // The end: whatever turns, by any amount.
  const spin = (i: 0 | 1) => (isLocked(at.rings[i]) ? 0 : short(Math.floor(rng() * 12)));
  const any = () => short(Math.floor(rng() * 12));
  out.push({ x: any(), y: any(), u: spin(0), d: spin(1), slice: false });
  return out;
}
