/**
 * Fenz's Bermuda puzzles with three and four axes, as Evgeniy Grigoriev makes them. A layer can stop at `n` places a turn, and the
 * lines on its face, seen from its middle, look in some of `n` directions; it lets a neighbour turn while it has a line towards it.
 * All cuts are one surface turned round different axes: on a face it leaves a line of three straight stretches.
 */

import { type Vec3, IDENTITY3, add, axisAngleMat3, cross, dot, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type Draft, type Family, D, Y, aim, grip, neg } from '../kit';
import type { Cut, Face, Look } from '../spec';
import { type P2, type Part, type Surf, allOf, gap, plane } from '../surface';

const turned = (axis: Vec3, degrees: number, v: Vec3): Vec3 => mat3Vec(axisAngleMat3(axis, degrees * D), v);

/** The lines on a face: right across it, or only beyond the line in direction `beyond`. */
export interface Pattern {
  readonly whole: readonly number[];
  readonly part: ReadonlyArray<readonly [line: number, beyond: number]>;
}

/** The axes of a puzzle, and the surface that cuts under each of them. */
export interface Frame {
  readonly n: number;
  readonly axes: readonly Vec3[];
  /** Per axis: the other ones, clockwise from outside. Direction 0 of a face looks towards the first. */
  readonly beside: readonly (readonly number[])[];
  /** From the middle of a face to its sides, the face being 1 from the centre. */
  readonly inner: number;
  /** The profile of the cuts: distance from the axis, height. */
  readonly line: readonly P2[];
}

/** How far from the middle of a face its lines bend, as a share of the way to its sides. Fitted to the photos (tools/fenz). */
export const KINK = { pyraminx: 0.51, flower: 0.54 };

function frameOf(n: number, axes: readonly Vec3[], kink: number): Frame {
  const c = dot(axes[0], axes[1]);
  const s = Math.sqrt(1 - c * c);
  const inner = (1 - c) / s;
  const beside = axes.map((a, i) => {
    const others = [...axes.keys()].filter((j) => j !== i);
    const round = (j: number) => {
      const [u, v] = [axes[others[0]], axes[j]].map((w) => normalize(sub(w, scale(a, c))));
      return (Math.atan2(dot(cross(v, u), a), dot(u, v)) + 2 * Math.PI) % (2 * Math.PI);
    };
    const order = [...others].sort((j, k) => round(j) - round(k));
    // With two neighbours the first is the one from which the other is less than half a turn away.
    return order.length === 2 && round(order[1]) > Math.PI ? [order[1], order[0]] : order;
  });
  // A line bends one step to either side of its direction and ends one and a half steps from it, where the sides of the star cross.
  const at = (step: number, r: number): Vec3 => {
    const [a, b] = [axes[0], axes[beside[0][0]]];
    return add(a, scale(turned(a, (-360 / n) * step, normalize(sub(b, scale(a, c)))), r));
  };
  const [bend, end] = [at(1, kink * inner), at(1.5, inner / Math.cos(Math.PI / n))];
  const b = axes[beside[0][0]];
  const line: P2[] = [];
  // A straight line turned round an axis it does not meet: a hyperboloid.
  for (let i = 0; i <= 24; i++) {
    const p = add(bend, scale(sub(end, bend), (1.8 * i) / 24));
    const h = dot(p, b);
    line.push([Math.sqrt(dot(p, p) - h * h), h]);
  }
  return { n, axes, beside, inner, line: [[0, line[0][1]], ...line] };
}

/** The axis that lies in direction k of a face. */
const towards = (f: Frame, face: number, k: number): Vec3 => turned(f.axes[face], (-360 / f.n) * k, f.axes[f.beside[face][0]]);
const cutRound = (f: Frame, a: Vec3): Surf => ({ kind: 'lathe', a, line: f.line, by: 0 });
/** Which way a face sees another one: neighbours stand two steps apart. */
const seen = (f: Frame, face: number, other: number): number => 2 * f.beside[face].indexOf(other);
const has = (f: Frame, patterns: readonly Pattern[], face: number, other: number): boolean => patterns[face].whole.includes(seen(f, face, other));

/**
 * The cuts: every layer's own, and what parts each layer. Where two layers meet and one has no line towards the other, only its own
 * lines count.
 */
function cutsOf(f: Frame, patterns: readonly Pattern[]): Cut[] {
  const layers = f.axes.map((a) => cutRound(f, a));
  const others = [...f.axes.keys()];
  const governs = (face: number) => {
    const over = others.filter((g) => g !== face && !has(f, patterns, g, face));
    return (p: Vec3) => over.every((g) => gap(layers[g], p) < 0);
  };
  const own = others.map(governs);
  // The same surface can part several layers: one cut, wherever any of them wants it.
  const inside: { readonly a: Vec3; readonly s: Surf; readonly wants: ((p: Vec3) => boolean)[] }[] = [];
  const line = (face: number, k: number, beyond?: number) => {
    const a = towards(f, face, k);
    const past = beyond === undefined ? null : cutRound(f, towards(f, face, beyond));
    const wants = (p: Vec3) => gap(layers[face], p) > 0 && (!past || gap(past, p) > 0) && own[face](p);
    const known = inside.find((c) => dot(c.a, a) > 1 - 1e-9);
    if (known) known.wants.push(wants);
    else inside.push({ a, s: cutRound(f, a), wants: [wants] });
  };
  patterns.forEach(({ whole, part }, face) => {
    for (const k of whole) if (!f.beside[face].some((g) => seen(f, face, g) === k)) line(face, k);
    for (const [k, beyond] of part) if (!f.beside[face].some((g) => seen(f, face, g) === k && has(f, patterns, face, g))) line(face, k, beyond);
  });
  return [
    ...layers.map((s, i): Cut => {
      const extra = inside.filter((c) => dot(c.a, f.axes[i]) > 1 - 1e-9).flatMap((c) => c.wants);
      return { s, where: (p) => own[i](p) || extra.some((w) => w(p)) };
    }),
    ...inside.filter((c) => !f.axes.some((a) => dot(a, c.a) > 1 - 1e-9)).map(({ s, wants }): Cut => ({ s, where: (p) => wants.some((w) => w(p)) })),
  ];
}

const LOOK: Look = { plastic: '#17181b', border: 0.068, corner: 0.05, flat: true, round: 0.03, ridge: 0.05 };
const mod = (k: number, n: number) => ((k % n) + n) % n;

/* The Pyraminx. */

const LOW = Math.asin(1 / 3) / D;
export const PYRAMID = frameOf(6, [aim(0, LOW), aim(-120, LOW), aim(120, LOW), neg(Y)], KINK.pyraminx);
const [F, L, R, DOWN] = [0, 1, 2, 3];
/** An ordinary face, one turned by 60 degrees, and one that is ordinary towards another face and turned beyond the middle. */
const plain: Pattern = { whole: [0, 2, 4], part: [] };
const fisher: Pattern = { whole: [1, 3, 5], part: [] };
const rhombic = (k: number): Pattern => ({ whole: [k, mod(k + 3, 6)], part: [k, k + 3].flatMap((l) => [-2, 2].map((d) => [mod(l + d, 6), mod(l, 6)] as const)) });

function pyramid(name: string, faces: Partial<Record<number, Pattern>>, meta: string, about: string, example: string): Draft {
  const patterns = [F, L, R, DOWN].map((i) => faces[i] ?? plain);
  const names = [['F', 'front'], ['L', 'left'], ['R', 'right'], ['D', 'bottom']];
  const other = !faces[DOWN] ? 'Rhombic face' : !faces[F] ? 'Fisher face' : 'Rhombic and Fisher face';
  return {
    name: `Fenz Bermuda Pyraminx · ${name}`,
    kind: 'Bermuda Pyraminx',
    meta,
    about,
    body: PYRAMID.axes.map((a, i): Face => ({ s: plane(a, 1), color: i })),
    colors: ['#2b63dd', '#eadf2c', '#cc2440', '#0d9d86'],
    cuts: cutsOf(PYRAMID, patterns),
    grips: PYRAMID.axes.map((a, i) => grip(names[i][0], `${names[i][1]} face`, patterns[i] === plain ? 'Ordinary faces' : other, a, [[cutRound(PYRAMID, a), 1]], patterns[i] === plain ? 120 : 60)),
    group: [IDENTITY3],
    look: LOOK,
    // At the corner of the front, right and bottom faces; at the edge between front and right.
    views: { corner: { dir: aim(60, -LOW), up: Y }, face: { dir: PYRAMID.axes[F], up: Y }, edge: { dir: normalize(add(PYRAMID.axes[F], PYRAMID.axes[R])), up: Y } },
    bandaged: true,
    shifts: true,
    scramble: 30,
    example,
  };
}

/* The Flower. */

const STEP = 360 / 7;
/** Between two axes, so that a neighbour stands two of seven steps from the next one: a face with three and a half sides. */
const APART = Math.cos(2 * STEP * D) / (1 - Math.cos(2 * STEP * D));
const RISE = Math.asin(Math.sqrt((1 + 2 * APART) / 3)) / D;
export const FLOWER = frameOf(7, [aim(0, RISE), aim(-120, RISE), aim(120, RISE)], KINK.flower);
/** Every face has the same lines, turned by some steps. */
const spun = (r: number): Pattern => ({ whole: [0, 2, 5].map((k) => mod(k + r, 7)), part: [[mod(4 + r, 7), mod(2 + r, 7)], [mod(3 + r, 7), mod(5 + r, 7)]] });
/** The three quads at the back, on the part that never turns: a shallow pit. Fitted to one photo. */
/** `depth` below the centre, its walls rise by `slope`, `turn` is how far the first one looks past the front. */
export const PIT = { depth: 0.6, slope: 0.47, turn: 58.8 };

const flowerBody = (): { body: Face[]; shell: Surf } => {
  const sides = [0, 1, 2].map((i) => towards(FLOWER, i, 5));
  const notches = [0, 1, 2].map((i) => towards(FLOWER, i, 3));
  /** Which side is the one that a face's notch cuts into. */
  const across = [0, 1, 2].map((i) => sides.findIndex((s) => dot(s, towards(FLOWER, i, 4)) > 1 - 1e-9));
  const body: Face[] = [];
  const put = (n: Vec3, d: number, color: number, part: number, inner = false) => {
    const same = body.findIndex((q) => !!q.inner === inner && q.s.kind === 'plane' && dot(q.s.n, n) > 1 - 1e-9 && Math.abs(q.s.d - d) < 1e-9);
    body.push({ s: plane(n, d), color, part, ...(inner ? { inner } : {}), ...(same < 0 ? {} : { same }) });
  };
  /** Colours: front, left, right, then the sides below them; a notch has the colour of the side that does not touch it. */
  const under = (i: number) => 3 + i;
  const beyond = (i: number) => under(sides.findIndex((_, j) => j !== i && j !== across[i]));
  const block = (part: number, notch: number) => {
    FLOWER.axes.forEach((a, i) => put(a, 1, i, part));
    sides.forEach((s, i) => (notch >= 0 && i === across[notch] ? put(notches[notch], 1, beyond(notch), part) : put(s, 1, under(i), part)));
  };
  block(0, -1);
  for (const i of [0, 1, 2]) block(1 + i, i);
  // Inside: three wedges over the walls of the pit.
  for (const i of [0, 1, 2]) {
    const a = Math.atan2(FLOWER.axes[i][0], FLOWER.axes[i][2]) / D + PIT.turn;
    const wall = normalize([-PIT.slope * Math.sin(a * D), -1, -PIT.slope * Math.cos(a * D)]);
    put(wall, PIT.depth * -wall[1], under(i), 4 + i, true);
    notches.forEach((n, j) => put(n, 1, beyond(j), 4 + i, true));
  }
  return { body, shell: allOf(...FLOWER.axes.map((a): Part => [cutRound(FLOWER, a), -1])) };
};

function flower(name: string, turns: readonly [front: number, left: number, right: number], meta: string, about: string, example: string): Draft {
  const patterns = turns.map(spun);
  const names = [['F', 'front'], ['L', 'left'], ['R', 'right']];
  return {
    name: `Fenz Bermuda Flower · ${name}`,
    kind: 'Bermuda Flower',
    meta,
    about,
    ...flowerBody(),
    colors: ['#4fc3f2', '#22a34f', '#7c70e6', '#edb92e', '#bfe64f', '#bd1f36'],
    cuts: cutsOf(FLOWER, patterns),
    grips: FLOWER.axes.map((a, i) => grip(names[i][0], `${names[i][1]} face`, 'Faces', a, [[cutRound(FLOWER, a), 1]], STEP)),
    group: [IDENTITY3],
    look: { ...LOOK, border: 0.08 },
    // At the tip where all three faces meet; at the edge between front and left.
    views: { corner: { dir: Y, up: [0, 0, -1] }, face: { dir: FLOWER.axes[0], up: Y }, edge: { dir: normalize(add(FLOWER.axes[0], FLOWER.axes[1])), up: Y } },
    bandaged: true,
    shifts: true,
    scramble: 40,
    example,
  };
}

const LOCKS = 'A face only turns while the faces beside it have a line along its edge.';

export const FENZ: Family = {
  'fenz-bermuda-pyraminx-earth': () => pyramid('Earth', { [F]: rhombic(seen(PYRAMID, F, DOWN)) }, 'One rhombic face', LOCKS, "D' F R F L'"),
  'fenz-bermuda-pyraminx-venus': () => pyramid('Venus', { [F]: rhombic(seen(PYRAMID, F, DOWN)), [DOWN]: fisher }, 'One rhombic face, one Fisher face', LOCKS, "D F R' F L"),
  'fenz-bermuda-pyraminx-mercury': () => pyramid('Mercury', { [DOWN]: fisher }, 'One Fisher face', LOCKS, "D L' F' R D'"),
  'fenz-bermuda-flower-earth': () => flower('Earth', [0, 0, 0], 'All faces free at the start', LOCKS, "L2 F2 R2 L2 F"),
  'fenz-bermuda-flower-venus': () => flower('Venus', [2, 2, 2], 'All faces turned by two steps', LOCKS, "L2 F2' L R2 L'"),
  'fenz-bermuda-flower-mars': () => flower('Mars', [5, 4, 0], 'Two faces turned', LOCKS, "F2 L R2 L2 F"),
  'fenz-bermuda-flower-mercury': () => flower('Mercury', [0, 1, 0], 'One face turned by a step', LOCKS, "L' F2 R2 L2 R"),
};
