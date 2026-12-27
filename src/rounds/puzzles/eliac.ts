/**
 * VeryPuzzle's Eliac, after an idea by Elias Acrich: two equal circles whose middles are 1/sqrt 2 radii apart. The left one turns
 * by quarters, the right one by halves. Carried on by both turns their rims cut the puzzle into 55 pieces, and there the cuts end:
 * no piece ever lies across a rim.
 */
import { length, sub } from '../../puzzle/vec';
import type { Grip, Spec } from '../spec';
import { FRAME_INK, type P2, type Tile, lay, tile } from './flat';
import { ELIAC_PIECES, ELIAC_SHAPES } from './petals.data';

/** Between the two middles. */
export const ELIAC_GAP = Math.SQRT1_2;
const MIDDLE = ELIAC_GAP / 2;

export const ELIAC: readonly Tile[] = ELIAC_PIECES.map(([kind, x, y, turn, color]) => tile(`k${kind}`, ELIAC_SHAPES[kind], [x - MIDDLE, y], 90 * turn, color));

const circle = (name: string, label: string, x: number, degrees: number): Grip => {
  const at = lay([x, 0]);
  return { name, label, group: label[0].toUpperCase() + label.slice(1), axis: [0, 1, 0], at, degrees, holds: (p) => Math.hypot(p[0] - x, p[2]) < 1, label3: [x * 2.2, 0.35, 0] };
};
const grips: readonly Grip[] = [circle('L', 'left circle', -MIDDLE, 90), circle('R', 'right circle', MIDDLE, 180)];
export const ELIAC_MIDDLE: P2 = [MIDDLE, 0];

export const eliac: Omit<Spec, 'id'> = {
  kind: 'Flat puzzle', name: 'Eliac', meta: 'VeryPuzzle · idea by Elias Acrich',
  about: 'Two circles that overlap by more than half. The left one turns by 90°, the right one only by 180°, and that is enough to cut the puzzle into 55 pieces, the smallest a fiftieth of a circle. Orange belongs to the left, purple to the right, teal to the middle.',
  colors: ['#d8690c', '#35a08a', '#5d3566', ...FRAME_INK()], plastic: '#1a1a1b', parts: ELIAC, grips, radius: 1.62,
  views: {
    corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
    face: { dir: [0, 1, 0], up: [0, 0, -1] },
    edge: { dir: [0, 0.16, 1], up: [0, 1, 0] },
  },
  solved: (s) => ELIAC.every((t, i) => {
    const p = s.center(i);
    return ELIAC.some((home) => home.color === t.color && home.kind === t.kind && length(sub(home.center, p)) < 1e-3);
  }),
  // A piece both circles hold goes with the one whose middle is nearer.
  click: (_part, now, point) => {
    const own = grips.filter((g) => g.holds(now));
    return own.reduce((a, b) => (Math.abs(point[0] - b.at[0]) < Math.abs(point[0] - a.at[0]) ? b : a)).name;
  },
  scramble: (random) => Array.from({ length: 20 }, () => ['L' + ['', '2', "'"][Math.floor(random() * 3)], 'R']).flat(),
  example: "L R L' R",
};
