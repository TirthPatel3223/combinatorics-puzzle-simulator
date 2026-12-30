/**
 * The Hungarian Rings (Endre Pap; Politoys, 1982): two rings of balls that cross in two places. Lengths are parts of the radius of a
 * ring, taken to the middle of its balls; x is to the right and -z up on the face.
 *
 * A ring has twenty places, 18° apart, and two of them are the crossings, which both rings use. Between the crossings lie four balls
 * the short way and fourteen the long way, so the crossings are a quarter of a circle apart and the two circles meet at right angles.
 * A turn carries the twenty balls of one ring along it by whole places, so nothing is ever blocked.
 */
import type { Vec3 } from '../../puzzle/vec';
import type { Grip, Part, Spec } from '../spec';
import type { State } from '../state';

export const PLACES_PER_RING = 20;
/** From one place to the next. */
export const STEP = 360 / PLACES_PER_RING;
/** Between the middles of the rings. Fitted left free to 38 ball centres on three photos (tools/hungarian/fit.py): √2 within the noise. */
export const RINGS_APART = Math.SQRT2;

/** Read off the photos and fitted over them (tools/hungarian/sweep.py); layover.py lays the finished model over them. */
export const SHAPE = {
  /** Radius of a ball: neighbours (0.313 apart) nearly touch, and a resting ball (0.307 from the other ring) is never run into. */
  ball: 0.152,
  /** Height of the middles of the balls. */
  centre: 0.08,
};

export const RED = 0;
export const BLACK = 1;
export const YELLOW = 2;
export const BLUE = 3;
/** The plastic down in a groove, which lies in shadow. */
export const SHADE = 4;
const PLASTIC_COLOUR = '#d9ceb6';

export type RingName = 'L' | 'R';
export const RING_NAMES: readonly RingName[] = ['L', 'R'];
export const middleX = (ring: RingName): number => (ring === 'L' ? -1 : 1) * (RINGS_APART / 2);
/** Place `k` of a ring: 0 is the upper crossing, counted the long way round, so anticlockwise on the left ring and clockwise on the right. */
export function placeAt(ring: RingName, k: number): Vec3 {
  const a = ((ring === 'L' ? 45 + k * STEP : 135 - k * STEP) * Math.PI) / 180;
  return [middleX(ring) + Math.cos(a), SHAPE.centre, -Math.sin(a)];
}
/** The lower crossing is this place on both rings. */
export const LOWER = 15;

export interface Place {
  /** Its number on the rings it lies on, -1 on the other. */
  readonly on: Readonly<Record<RingName, number>>;
  readonly at: Vec3;
}
/** The 38 places: all twenty of the left ring, then the right ring's own. */
export const PLACES: readonly Place[] = [
  ...Array.from({ length: PLACES_PER_RING }, (_, k): Place => ({ on: { L: k, R: k === 0 || k === LOWER ? k : -1 }, at: placeAt('L', k) })),
  ...Array.from({ length: PLACES_PER_RING }, (_, k) => k).filter((k) => k !== 0 && k !== LOWER).map((k): Place => ({ on: { L: -1, R: k }, at: placeAt('R', k) })),
];

/** The place a point lies at, or -1. */
export const placeOf = (p: Vec3): number => PLACES.findIndex(({ at }) => Math.hypot(at[0] - p[0], at[2] - p[2]) < 0.02);

/** The colours as the museum's photo of the solved puzzle shows them: per ring, from and to which place. */
const RUNS: readonly (readonly [RingName, number, number, number])[] = [
  ['L', 0, 5, RED], ['L', 6, 14, YELLOW], ['L', 15, 15, BLUE], ['L', 16, 19, RED],
  ['R', 1, 10, BLACK], ['R', 11, 14, BLUE], ['R', 16, 19, BLUE],
];
export const SOLVED_COLOURS: readonly number[] = PLACES.map(({ on }) => RUNS.find(([ring, from, to]) => on[ring] >= from && on[ring] <= to)![3]);

export interface Ball extends Part {
  readonly color: number;
}
/** The pieces are the balls alone; the plastic is one more solid that never moves. */
export const BALLS: readonly Ball[] = PLACES.map(({ at }, i) => ({ kind: 'ball', center: at, color: SOLVED_COLOURS[i] }));

const ringGrip = (name: RingName, label: string): Grip => {
  const x = middleX(name);
  return { name, label, group: 'Rings', axis: [0, 1, 0], at: [x, 0, 0], degrees: STEP, holds: (p) => Math.abs(Math.hypot(p[0] - x, p[2]) - 1) < 0.02, label3: [x * 1.45, 0.35, 0] };
};
const grips: readonly Grip[] = [ringGrip('L', 'left ring'), ringGrip('R', 'right ring')];

/** Whether these places are one unbroken row on one ring. */
export function inARow(places: readonly number[]): boolean {
  return RING_NAMES.some((ring) => {
    const own = new Set(places.map((i) => PLACES[i].on[ring]));
    if (own.has(-1)) return false;
    // A row has one end: a place whose next is not its own.
    return [...own].filter((k) => !own.has((k + 1) % PLACES_PER_RING)).length === 1;
  });
}

/** Solved as the puzzle asks: the balls of every colour lie in one unbroken row. There are several such arrangements. */
function solved(s: State): boolean {
  const places = BALLS.map((_, i) => placeOf(s.center(i)));
  return [RED, BLACK, YELLOW, BLUE].every((color) => inARow(places.filter((_, i) => BALLS[i].color === color)));
}

/** Turns of a scramble. */
export const SCRAMBLE_TURNS = 40;

/** The two rings in turn, each a random number of places either way. */
function scramble(random: () => number): string[] {
  const first = random() < 0.5 ? 0 : 1;
  return Array.from({ length: SCRAMBLE_TURNS }, (_, i) => {
    const k = 1 + Math.floor(random() * (PLACES_PER_RING - 1));
    const short = Math.min(k, PLACES_PER_RING - k);
    return RING_NAMES[(first + i) % 2] + (short > 1 ? short : '') + (k > PLACES_PER_RING / 2 ? "'" : '');
  });
}

export const hungarianRings: Omit<Spec, 'id'> = {
  kind: 'Flat puzzle', name: 'Hungarian Rings', meta: 'Endre Pap · made by Politoys in Hungary, 1982',
  about: 'Two rings of balls that cross in two places. Turning a ring carries its twenty balls round, the two at the crossings with them, so that balls pass from one ring into the other there. Ten are red, ten black, nine yellow and nine blue. It is solved when the balls of every colour lie in one unbroken row, which can be done in more ways than the one it starts from.',
  colors: ['#bb2942', '#18191c', '#f4b726', '#1f71bd', '#b3a78e'], plastic: PLASTIC_COLOUR, parts: BALLS, grips, radius: 1.94, solved,
  views: {
    corner: { dir: [0.35, 0.8, 0.75], up: [0, 1, 0] },
    face: { dir: [0, 1, 0], up: [0, 0, -1] },
    edge: { dir: [0, 0.42, 1], up: [0, 1, 0] },
  },
  legend: "<code>L</code> <code>R</code> = the left or right ring one ball on, clockwise. <code>'</code> = anticlockwise. <code>L5</code> = five balls on, as far as from one crossing to the other the short way. <code>(…) x 3</code> repeats.",
  // A ball turns its own ring; one at a crossing, the ring on the side it was hit.
  click: (_part, now, point) => {
    const own = grips.filter((g) => g.holds(now));
    return own.length === 1 ? own[0].name : point[0] < now[0] ? 'L' : 'R';
  },
  scramble,
  example: "L5 R5 L5' R5'",
};
