/**
 * VeryPuzzle's Seven Star UFO: seven little 2x2x2 balls stand in a ring between two shells. A ball turns as a 2x2x2 does and
 * also as a whole; the upper shell turns against the lower one and carries the upper halves of all balls one place on.
 * Lengths are parts of the disc's radius, fitted to two photographs.
 */
import { type Vec3, add, cross, dot, length, mat3Vec, scale, sub } from '../../puzzle/vec';
import type { Grip, Part, Spec } from '../spec';
import type { State } from '../state';

const D = Math.PI / 180;
export const BALLS = 7;
const STEP = 360 / BALLS;
/** From the disc's middle to a ball's, a ball's radius, and how far the seams of a ball are turned from the line between the two. */
export const RING = 0.565;
export const BALL = 0.232;
export const SKEW = 30;

const flat = (degrees: number): Vec3 => [Math.sin(degrees * D), 0, Math.cos(degrees * D)];
/** The balls stand clockwise seen from above, the first in front. */
export const azimuth = (ball: number): number => -ball * STEP;
export const ballAt = (ball: number): Vec3 => scale(flat(azimuth(ball)), RING);
const UP: Vec3 = [0, 1, 0];
/** Right, up and front of a ball: its front is turned from straight outwards by the skew. */
export function frameOf(ball: number): readonly [Vec3, Vec3, Vec3] {
  const front = flat(azimuth(ball) + SKEW);
  return [cross(UP, front), UP, front];
}

/** An eighth of a ball. */
export interface Eighth extends Part {
  readonly ball: number;
  /** Along the ball's right, up and front. */
  readonly signs: Vec3;
}

export const EIGHTHS: readonly Eighth[] = Array.from({ length: BALLS }, (_, ball) =>
  [1, -1].flatMap((y) => [1, -1].flatMap((x) => [1, -1].map((z): Eighth => {
    const [r, u, f] = frameOf(ball);
    const signs: Vec3 = [x, y, z];
    const out = add(add(scale(r, x), scale(u, y)), scale(f, z));
    return { kind: 'eighth', ball, signs, center: add(ballAt(ball), scale(out, 0.35 * BALL)) };
  }))),
).flat();

const SHELLS: readonly Part[] = [
  { kind: 'top', center: [0, 0.2, 0], housing: true },
  { kind: 'bottom', center: [0, -0.2, 0], housing: true },
];

const near = (ball: number) => (p: Vec3) => length(sub(p, ballAt(ball))) < BALL;
const grips: readonly Grip[] = [
  { name: 'T', label: 'upper shell with the upper halves of all balls', group: 'Disc', axis: UP, at: [0, 0, 0], degrees: STEP, holds: (p) => p[1] > 0, label3: [0, 0.5, 0] },
  ...Array.from({ length: BALLS }, (_, k): Grip[] => {
    const at = ballAt(k);
    const [r, u, f] = frameOf(k);
    const own = near(k);
    const half = (letter: string, side: string, axis: Vec3): Grip => ({ name: `${k + 1}${letter}`, label: `${side} half of ball ${k + 1}`, group: `Ball ${k + 1}`, axis, at, degrees: 90, holds: (p) => own(p) && dot(sub(p, at), axis) > 0, ...(letter === 'U' ? { label3: add(at, [0, 0.42, 0]) } : {}) });
    const whole = (letter: string, like: string, axis: Vec3): Grip => ({ name: `${k + 1}${letter}`, label: `ball ${k + 1} as a whole, turning like its ${like}`, group: `Ball ${k + 1}`, axis, at, degrees: 90, holds: own });
    return [half('U', 'upper', u), half('R', 'right', r), half('F', 'front', f), whole('x', 'right', r), whole('y', 'top', u), whole('z', 'front', f)];
  }).flat(),
];

/** Every ball shows one colour on each of its six sides. */
function solved(s: State): boolean {
  const seen = new Map<string, number>();
  return EIGHTHS.every((e, i) => {
    const home = frameOf(e.ball);
    const p = s.center(i);
    const ball = [...Array(BALLS).keys()].reduce((a, b) => (length(sub(p, ballAt(b))) < length(sub(p, ballAt(a))) ? b : a));
    const now = frameOf(ball);
    return home.every((axis, a) => {
      const n = mat3Vec(s.pose(i).m, scale(axis, e.signs[a]));
      const key = `${ball}:${now.map((x) => Math.round(dot(x, n))).join()}`;
      const color = colorOf(a, e.signs[a]);
      if (!seen.has(key)) seen.set(key, color);
      return seen.get(key) === color;
    });
  });
}
/** Colour of the side of a ball that faces along one of its axes. */
export const colorOf = (axis: number, sign: number): number => 2 * axis + (sign > 0 ? 0 : 1);

function scramble(random: () => number): string[] {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const out: string[] = [];
  let last = '';
  for (let round = 0; round < 9; round++) {
    // Some halves of some balls, then the shell carries the upper halves on.
    for (let k = 0; k < 6; k++) {
      let name: string;
      do name = `${1 + Math.floor(random() * BALLS)}${pick(['U', 'R', 'F'])}`;
      while (name === last);
      last = name;
      out.push(name + pick(['', '2', "'"]));
    }
    out.push('T' + pick(['', '2', '3', "3'", "2'", "'"]));
  }
  return out;
}

export const ufo: Omit<Spec, 'id'> = {
  name: 'Seven Star UFO', kind: 'Balls in a disc', meta: 'VeryPuzzle · Leslie Le, 2017',
  about: 'Seven little 2×2×2 balls in a disc of two shells. Each ball turns by itself, half of it or as a whole, and the upper shell carries the upper halves of all seven balls on to the next lower halves. It is solved when every ball has one colour on each side.',
  colors: ['#1f9d3a', '#1a55d6', '#e8177d', '#ffd60a', '#ff7a14', '#d9222f'], plastic: '#1b1c1f',
  parts: [...EIGHTHS, ...SHELLS], grips, radius: 1.04, solved, scramble,
  views: {
    corner: { dir: [0, 0.8, 1], up: UP },
    face: { dir: UP, up: [0, 0, -1] },
    edge: { dir: [0, 0.12, 1], up: UP },
  },
  click: (part, now, point) => {
    if (part.housing) return 'T';
    const ball = [...Array(BALLS).keys()].reduce((a, b) => (length(sub(now, ballAt(b))) < length(sub(now, ballAt(a))) ? b : a));
    const v = sub(point, ballAt(ball));
    const [r, u, f] = frameOf(ball);
    // Its upper, right or front half, whichever faces the point; a piece in none of them turns the whole ball.
    const [letter, , most] = ([['U', 'y', u], ['R', 'x', r], ['F', 'z', f]] as const).map(([half, whole, a]) => [dot(sub(now, ballAt(ball)), a) > 0 ? half : whole, a, Math.abs(dot(v, a))] as const).reduce((a, b) => (b[2] > a[2] ? b : a));
    return `${ball + 1}${most > 0 ? letter : 'U'}`;
  },
  example: "1R T 1U' T' 3x",
};
