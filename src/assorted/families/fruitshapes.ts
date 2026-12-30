/**
 * The shells of the Devil Fruits, traced from photographs laid on a ball: the grooves of the purple one on the six sides of the cube
 * round it, the petals of the pink one on flat maps about its two flowers. What no photograph shows is made up in the same manner,
 * and marked so.
 */

import { type Vec3, add, cross, dot, normalize, scale } from '../../puzzle/vec';
import type { Leaf, Sculpt } from '../spec';

type Point = readonly [number, number];
const clamp = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => clamp(x) ** 2 * (3 - 2 * clamp(x));
/** `n` shades from one colour to another, both included. */
function shades(from: string, to: string, n: number): string[] {
  const of = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [a, b] = [of(from), of(to)];
  return Array.from({ length: n }, (_, k) => `#${a.map((x, i) => Math.round(x + ((b[i] - x) * k) / (n - 1)).toString(16).padStart(2, '0')).join('')}`);
}
/** A smooth line through all the points, `k` steps from one to the next. */
function through(points: readonly Vec3[], k: number): Vec3[] {
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const out: Vec3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1, 2].map((x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t ** 3)) as unknown as Vec3);
    }
  }
  return [...out, points[points.length - 1]];
}

/** The first colours of a shell are its shades, from light to dark. */
export const SHADES = 24;
/** A T: a foot, and a bar across its top with a curl at one end. `bar`: its middle from the blunt end to the end of the curl, as (up the stem, along the arm). */
function stem(foot: Vec3, arm: Vec3, bar: readonly Point[], thick: readonly [blunt: number, curl: number], color: number): Sculpt['tubes'] {
  const up = normalize(foot);
  const side = normalize(add(arm, scale(up, -dot(arm, up))));
  const at = ([y, x]: Point): Vec3 => add(scale(up, y), scale(side, x));
  const next = bar.findIndex((p, i) => i > 0 && p[1] * bar[0][1] <= 0);
  const [a, b] = [bar[next - 1], bar[next]];
  const top = a[0] + ((b[0] - a[0]) * a[1]) / (a[1] - b[1]);
  const post = through([0.9, 1.0, 1.06, 1.14, 1.28, top].map((y) => at([y, 0])), 6);
  const wide = (i: number) => { const y = 0.9 + ((top - 0.9) * i) / (post.length - 1); return 0.055 + 0.085 * (1 - smooth((y - 0.98) / 0.22)); };
  const path = through(bar.map(at), 5);
  return [
    { path: post, r: post.map((_, i) => wide(i)), color },
    { path, r: path.map((_, i) => { const t = i / (path.length - 1); return thick[0] + (thick[1] - thick[0]) * t * t; }), color },
  ];
}
/** Read off photographs laid flat on the plane of the stem, four of each fruit. */
const PURPLE_BAR: readonly Point[] = [[1.765, 0.78], [1.665, 0.675], [1.56, 0.5], [1.505, 0.265], [1.535, 0], [1.59, -0.235], [1.625, -0.5], [1.575, -0.765], [1.46, -0.94], [1.31, -1.01], [1.175, -0.96], [1.12, -0.825], [1.14, -0.675], [1.255, -0.58], [1.37, -0.62], [1.4, -0.72], [1.33, -0.78]];
const PINK_BAR: readonly Point[] = [[1.447, -0.79], [1.547, -0.53], [1.547, -0.32], [1.5, -0.09], [1.44, 0.12], [1.347, 0.32], [1.276, 0.53], [1.288, 0.68], [1.38, 0.79], [1.494, 0.82], [1.6, 0.765], [1.66, 0.65], [1.64, 0.54], [1.57, 0.47], [1.488, 0.5]];

// ---------------------------------------------------------------- the purple one: grooves

/** Outwards, to the right and upwards on each side of the cube. */
const SIDES: Readonly<Record<string, readonly [Vec3, Vec3, Vec3]>> = {
  '+x': [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  '-x': [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  '+y': [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  '-y': [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  '+z': [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  '-z': [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
};
type Groove = readonly [side: string, x: number, y: number, ...rest: (number | string)[]];
/** Points of each groove as (right, up) on a side; a side's name in between changes the side. */
const GROOVES: readonly Groove[] = [
  ['+x', -1.05, 0.77, -0.95, 0.68, -0.85, 0.55, -0.7, 0.43, -0.55, 0.35, -0.4, 0.32, -0.25, 0.35, -0.17, 0.43, -0.1, 0.55, 0, 0.62, 0.1, 0.65, 0.2, 0.63, 0.28, 0.57, 0.29, 0.47, 0.25, 0.36, 0.18, 0.3, 0.1, 0.3, 0.05, 0.36],
  ['+x', -0.15, 0.75, -0.05, 0.85, 0.05, 0.92, 0.15, 0.92, 0.25, 0.87, 0.32, 0.76],
  ['+x', 0.95, 0.48, 0.8, 0.44, 0.6, 0.35, 0.48, 0.26, 0.38, 0.12, 0.35, -0.05, 0.36, -0.22, 0.42, -0.35, 0.55, -0.5, 0.7, -0.63, 0.85, -0.73, '-z', -1, -0.76, -0.9, -0.7, -0.75, -0.62, -0.6, -0.5, -0.5, -0.42, -0.35, -0.35, -0.1, -0.3],
  ['-z', -0.99, -0.1, -0.91, -0.04, -0.88, 0.07, -0.95, 0.16, '+x', 0.85, 0.17, 0.7, 0.13, 0.58, 0.05, 0.53, -0.08, 0.58, -0.2, 0.7, -0.32, 0.85, -0.4, '-z', -0.98, -0.43, -0.85, -0.38, -0.7, -0.28, -0.5, -0.14],
  ['+x', 0.1, -0.05, 0, -0.06, -0.09, -0.12, -0.12, -0.21, -0.07, -0.32, 0.04, -0.37, 0.16, -0.35, 0.22, -0.26, 0.2, -0.13, 0.13, -0.06],
  ['+x', 0.2, 0.08, 0.1, 0.13, 0, 0.15, -0.12, 0.12, -0.22, 0.04, -0.29, -0.1, -0.31, -0.25, -0.28, -0.42, -0.2, -0.55, -0.08, -0.65, 0.05, -0.7, 0.2, -0.76, 0.32, -0.86, '-y', 0.98, -0.41, 0.85, -0.4, 0.73, -0.36, 0.62, -0.28, 0.54, -0.15, 0.56, -0.02, 0.65, 0.08, 0.75, 0.1, 0.83, 0.07, 0.87, -0.02],
  ['+z', 0.3, -0.07, 0.35, -0.02, 0.31, 0.05, 0.2, 0.03, 0.12, -0.07, 0.1, -0.2, 0.17, -0.31, 0.3, -0.33, 0.42, -0.28, 0.52, -0.18, 0.55, -0.1],
  ['+z', 0.42, 0.17, 0.55, 0.12, 0.65, 0.03, 0.67, -0.1, 0.64, -0.2],
  ['+x', -0.95, 0.35, -0.8, 0.28, -0.65, 0.21, -0.55, 0.12, -0.52, 0, -0.56, -0.1, -0.68, -0.19, -0.8, -0.22, -0.93, -0.17, -0.97, -0.08, -0.9, 0, -0.84, 0.07, -0.87, 0.15],
  ['+x', -0.95, -0.46, -0.8, -0.46, -0.68, -0.48, -0.57, -0.55, -0.48, -0.68, -0.42, -0.85, '-y', 0.98, 0.37, 0.85, 0.33, 0.7, 0.32, 0.55, 0.36, 0.42, 0.45, 0.33, 0.58, 0.31, 0.72, 0.37, 0.88, '+z', 0.45, -0.96, 0.57, -0.86, 0.7, -0.8, 0.85, -0.83, '+x', -0.98, -0.89, -0.86, -0.95, '-y', 0.98, 0.82, 0.85, 0.71, 0.72, 0.66, 0.58, 0.68, 0.55, 0.75],
  ['+x', 0.55, 0.65, 0.62, 0.7, 0.75, 0.69, 0.9, 0.74, '-z', -0.95, 0.73, -0.85, 0.67, -0.73, 0.6],
  ['-z', -1, 1, -0.8, 0.84, -0.6, 0.77, -0.4, 0.76, -0.22, 0.7, -0.08, 0.58, 0, 0.45],
  ['+y', -0.38, 0.48, -0.39, 0.36, -0.35, 0.26, -0.28, 0.24, -0.19, 0.32, -0.17, 0.47, -0.22, 0.62, -0.33, 0.71, -0.5, 0.73, -0.65, 0.65, -0.72, 0.48, -0.71, 0.3, -0.62, 0.16, -0.45, 0.06, -0.3, 0.05, -0.15, 0.08, -0.04, 0.17],
  ['+y', -0.95, 1, -0.7, 1.02, -0.5, 1.05, -0.35, 1.02, -0.22, 0.93, -0.1, 0.8, -0.02, 0.66],
  ['+y', 0.03, 1.02, 0.06, 0.88, 0.1, 0.74, 0.1, 0.6, 0.08, 0.45, 0.04, 0.3],
  ['+y', 0.42, 0.6, 0.43, 0.5, 0.5, 0.45, 0.6, 0.52, 0.67, 0.65, 0.67, 0.8, 0.6, 0.92, 0.48, 0.96, 0.35, 0.9, 0.25, 0.75, 0.21, 0.58, 0.25, 0.4, 0.35, 0.28, 0.52, 0.22, 0.7, 0.28, 0.83, 0.4, 0.93, 0.6, 0.97, 0.8, 0.95, 0.98],
  ['+y', -0.4, -0.66, -0.34, -0.55, -0.37, -0.43, -0.48, -0.38, -0.6, -0.45, -0.72, -0.6, -0.82, -0.8, -0.86, -0.95],
  ['+y', -0.95, -0.34, -0.8, -0.31, -0.65, -0.27, -0.5, -0.23, -0.35, -0.24, -0.2, -0.35, -0.13, -0.5, -0.14, -0.68, -0.2, -0.85, -0.3, -0.96, -0.45, -1.02, -0.7, -1.05],
  ['+y', 0.22, 0.12, 0.28, 0.1, 0.3, 0.02, 0.26, -0.05],
  ['+y', 0.13, -0.18, 0.25, -0.22, 0.38, -0.18, 0.5, -0.1, 0.65, -0.08, 0.8, -0.13, 0.88, -0.22],
  ['+y', 0.33, -0.42, 0.25, -0.5, 0.24, -0.65, 0.28, -0.8, 0.31, -0.95, '+z', 0.31, 0.95, 0.27, 0.83, 0.19, 0.72, 0.08, 0.66, -0.05, 0.67, -0.13, 0.75, -0.12, 0.88, '+y', -0.02, -0.96, 0.07, -0.97, '+z', 0.1, 0.93],
  ['+y', 0.88, -0.93, 0.98, -0.98],
  ['+z', 0.98, 0.7, '+x', -0.95, 0.62],
  ['-x', 0.05, 0.8, 0, 0.88, -0.08, 0.95, -0.17, 0.88, -0.21, 0.72, -0.16, 0.55, -0.05, 0.46, 0.1, 0.46, 0.25, 0.55, 0.32, 0.7, 0.37, 0.88],
  ['-x', -0.97, 0.98, -0.88, 0.85, -0.78, 0.72, -0.7, 0.6, -0.66, 0.48],
  ['-x', 0.98, 0.92, 0.88, 0.84, 0.75, 0.7, 0.65, 0.58],
  ['+z', -0.95, 0.89, -0.85, 0.87, -0.7, 0.8, -0.55, 0.72, -0.42, 0.64, -0.35, 0.5],
  ['-z', -0.15, -0.58, -0.28, -0.6, -0.38, -0.72, -0.41, -0.87, '-y', 0.35, -0.98, 0.2, -0.95, 0, -0.98, '-z', 0.08, -0.9, 0.2, -0.75, 0.24, -0.58],
  ['-y', -0.1, 0.2, -0.08, 0.27, -0.2, 0.33, -0.32, 0.37],
  ['-y', -0.4, -0.07, -0.2, -0.1, 0, -0.08],
];
/** Made up, for the part no photograph shows: swirls as (side, middle, size, start in degrees, turns to the left or right). */
const SWIRLS: ReadonlyArray<readonly [string, number, number, number, number, 1 | -1]> = [
  ['-x', -0.45, 0.1, 0.34, 20, 1], ['-x', 0.42, 0.02, 0.36, 200, -1], ['-x', 0.02, -0.55, 0.36, 90, 1], ['-x', -0.75, -0.5, 0.26, 300, -1], ['-x', 0.8, -0.55, 0.26, 10, 1],
  ['-y', -0.6, 0.72, 0.3, 40, 1], ['-y', -0.62, -0.5, 0.3, 150, -1], ['-y', 0.02, 0.62, 0.2, 260, 1], ['-y', -0.15, -0.5, 0.2, 60, 1],
  ['+z', -0.28, 0.07, 0.3, 120, -1], ['+z', -0.7, 0.25, 0.22, 0, 1], ['+z', -0.35, -0.6, 0.27, 210, 1], ['+z', 0.12, -0.72, 0.18, 30, -1],
  ['-z', 0.32, 0.12, 0.33, 330, 1], ['-z', 0.72, -0.35, 0.28, 100, -1], ['-z', 0.75, 0.42, 0.24, 180, 1], ['-z', -0.15, 0.08, 0.17, 45, -1],
];

const onSide = (side: string, x: number, y: number): Vec3 => normalize(add(SIDES[side][0], add(scale(SIDES[side][1], x), scale(SIDES[side][2], y))));
function groove(g: Groove): Vec3[] {
  const out: Vec3[] = [];
  let side = '';
  for (let i = 0; i < g.length; ) {
    if (typeof g[i] === 'string') side = g[i++] as string;
    out.push(onSide(side, g[i] as number, g[i + 1] as number));
    i += 2;
  }
  return through(out, 3).map(normalize);
}
const swirl = ([side, x, y, size, from, way]: (typeof SWIRLS)[number]): Vec3[] =>
  Array.from({ length: 34 }, (_, i) => {
    const t = i / 33;
    const a = ((from + way * 560 * t) * Math.PI) / 180;
    const r = size * (0.12 + 0.88 * t);
    return onSide(side, x + r * Math.cos(a), y + r * Math.sin(a));
  });

export function swirled(): Sculpt {
  const lines = [...GROOVES.map(groove), ...SWIRLS.map(swirl)];
  /** Each straight bit: where it starts, where it goes, and how many bits off the end of its groove. */
  const bits = lines.flatMap((l) => l.slice(1).map((b, i) => Float64Array.of(...l[i], b[0] - l[i][0], b[1] - l[i][1], b[2] - l[i][2], Math.min(i, l.length - 2 - i))));
  /** Further off than this a groove makes no difference; the bits that near to each small cube of space. */
  const REACH = 0.2;
  const CELL = 0.08;
  const cells = new Map<number, Float64Array[]>();
  const near = (p: Vec3): number => {
    const [i, j, k] = [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL), Math.floor(p[2] / CELL)];
    const key = (i + 32) * 4096 + (j + 32) * 64 + k + 32;
    let list = cells.get(key);
    if (!list) {
      const far = (REACH + 1.6 * CELL) ** 2;
      const [x, y, z] = [(i + 0.5) * CELL, (j + 0.5) * CELL, (k + 0.5) * CELL];
      cells.set(key, (list = bits.filter((b) => (b[0] - x) ** 2 + (b[1] - y) ** 2 + (b[2] - z) ** 2 < far)));
    }
    let least = REACH;
    for (const b of list) {
      const [x, y, z] = [p[0] - b[0], p[1] - b[1], p[2] - b[2]];
      const t = clamp((x * b[3] + y * b[4] + z * b[5]) / (b[3] * b[3] + b[4] * b[4] + b[5] * b[5] || 1));
      const d = Math.sqrt((x - t * b[3]) ** 2 + (y - t * b[4]) ** 2 + (z - t * b[5]) ** 2) + 0.012 * (1 - smooth((b[6] + t) / 3));
      if (d < least) least = d;
    }
    return least;
  };
  const GREEN = SHADES;
  return {
    colors: [...shades('#7d55c4', '#2c2136', SHADES), '#2f9e5b'],
    shades: SHADES,
    reach: 1.3, wall: 0, steps: 76,
    at: (d) => {
      const far = near(d);
      const swell = 1 - Math.exp(-((far / 0.075) ** 2));
      return { r: 0.98 + 0.06 * swell, color: Math.round((SHADES - 1) * (1 - smooth((far - 0.023) / 0.022))) };
    },
    tubes: stem([0.61, 0.667, 0.428], [0.55, 0.03, -0.834], PURPLE_BAR, [0.066, 0.03], GREEN),
  };
}

// ---------------------------------------------------------------- the pink one: petals

/** On the map of a flower: the middle of its spot, its tip, and half its width, in pixels of 0.15° with (700, 700) in the middle. */
type Petal = readonly [spotX: number, spotY: number, tipX: number, tipY: number, half: number];
/** The flower towards the front and below. */
const FRONT: readonly Petal[] = [
  [693, 545, 700, 490, 38], [795, 590, 850, 535, 45], [840, 680, 915, 690, 45], [780, 780, 838, 828, 42], [683, 800, 690, 880, 43], [600, 740, 538, 782, 46], [625, 625, 562, 592, 42],
  [512, 700, 402, 702, 75], [775, 480, 800, 365, 66], [600, 530, 522, 442, 76], [905, 600, 1002, 558, 62], [895, 760, 1000, 838, 76], [755, 860, 772, 1002, 76], [585, 835, 525, 944, 80],
  [660, 400, 640, 285, 100], [905, 460, 990, 395, 90], [1020, 690, 1115, 690, 82], [875, 905, 925, 1065, 88], [655, 985, 665, 1155, 110], [455, 835, 293, 927, 102], [450, 560, 283, 468, 102],
  [470, 370, 415, 250, 112], [450, 1000, 365, 1165, 120], [310, 680, 98, 690, 122], [830, 280, 840, 112, 142], [1110, 510, 1260, 500, 130], [1040, 880, 1155, 925, 100], [800, 1080, 832, 1205, 112], [260, 890, 155, 965, 92], [270, 500, 165, 428, 92],
  [1080, 290, 1245, 195, 115], [1240, 690, 1330, 690, 110],
];
/** The one towards the back and above. */
const BACK: readonly Petal[] = [
  [665, 570, 645, 505, 48], [760, 600, 822, 548, 46], [800, 690, 897, 695, 46], [755, 780, 813, 852, 46], [648, 800, 640, 882, 42], [572, 740, 505, 777, 46], [585, 640, 520, 613, 46],
  [490, 690, 398, 702, 74], [565, 545, 503, 488, 72], [735, 515, 790, 402, 66], [855, 610, 948, 568, 66], [850, 770, 942, 803, 66], [725, 860, 770, 1003, 76], [560, 830, 485, 942, 82],
  [620, 450, 558, 335, 96], [850, 485, 928, 348, 96], [975, 680, 1065, 690, 86], [870, 900, 962, 1003, 92], [640, 950, 640, 1088, 112], [450, 825, 428, 948, 96], [450, 590, 316, 528, 102],
  [470, 385, 425, 200, 132], [800, 320, 850, 175, 122], [1060, 560, 1185, 520, 112], [1070, 830, 1185, 902, 112], [800, 1080, 850, 1215, 112], [430, 990, 358, 1135, 112], [300, 660, 112, 638, 132], [240, 840, 148, 902, 92], [280, 460, 178, 420, 92],
  [260, 230, 170, 130, 110], [600, 245, 600, 125, 102],
];
const DEGREES = 0.15;
/** Made up: two more rows under all the others, so that the shell is covered where no photograph shows it. */
const ROWS: ReadonlyArray<readonly [petals: number, spot: number, tip: number, half: number, lower: number]> = [[11, 52, 76, 105, 0.014], [12, 74, 101, 128, 0.024]];

export function petalled(): Sculpt {
  const h = Math.SQRT1_2;
  const PINK = 0;
  const [YELLOW, WHITE, GREEN] = [SHADES, SHADES + 1, SHADES + 2];
  const leaves = ([[[0, -h, h], FRONT, [722, 675]], [[0, h, -h], BACK, [660, 692]]] as const).flatMap(([n, list, middle]): Leaf[] => {
    const left = cross(n, [1, 0, 0]);
    /** From the map to the ball and back. */
    const lift = (x: number, y: number, r: number): Vec3 => {
      const [a, b] = [700 - x, 700 - y];
      const far = Math.hypot(a, b) || 1e-9;
      const t = (far * DEGREES * Math.PI) / 180;
      return scale(add(scale(n, Math.cos(t)), add(scale([1, 0, 0], (Math.sin(t) * b) / far), scale(left, (Math.sin(t) * a) / far))), r);
    };
    const flat = (p: Vec3): Point => {
      const [a, b] = [dot(p, left), p[0]];
      const s = Math.hypot(a, b) || 1e-9;
      const t = (Math.atan2(s, dot(p, n)) * 180) / Math.PI / DEGREES;
      return [700 - (a / s) * t, 700 - (b / s) * t];
    };
    const made = ROWS.flatMap(([many, spot, tip, half, lower], row) => Array.from({ length: many }, (_, i) => {
      const a = (2 * Math.PI * (i + 0.5 * row)) / many;
      const [c, s] = [Math.cos(a) / DEGREES, Math.sin(a) / DEGREES];
      return { petal: [700 + spot * c, 700 + spot * s, 700 + tip * c, 700 + tip * s, half] as const, lower };
    }));
    const petals = [...list.map((petal) => ({ petal, lower: 0 })), ...made].map(({ petal: [sx, sy, tx, ty, half], lower }): Leaf => {
      const [ax, ay] = [tx - middle[0], ty - middle[1]];
      const far = Math.hypot(ax, ay);
      const [ux, uy] = [ax / far, ay / far];
      // A petal begins well before its spot, under those further in.
      const long = Math.min(far - 18, 2.6 * Math.hypot(tx - sx, ty - sy) + 60);
      const spot = 0.5 * half + 6;
      const [rows, columns] = [26, 18];
      const wide = (t: number) => half * (t < 0.5 ? Math.sqrt(Math.max(0, 1 - ((0.5 - t) / 0.56) ** 2)) : 1 - ((t - 0.5) / 0.5) ** 2.8);
      const grid = (under: boolean) => Array.from({ length: rows + 1 }, (_, i) => {
        const t = Math.min(0.995, i / rows);
        return Array.from({ length: columns + 1 }, (_, j) => {
          const q = (2 * j) / columns - 1;
          const across = q * 1.08 * wide(t);
          // Curling up towards the tip, hollow along the middle; thin at the rim.
          const r = 0.945 - lower + 0.15 * t ** 1.9 + 0.02 * q * q * t;
          return lift(tx - ux * long * (1 - t) - uy * across, ty - uy * long * (1 - t) + ux * across, r - (under ? 0.006 + 0.03 * (1 - q * q) * (1 - t ** 3) : 0));
        });
      });
      return {
        top: grid(false), under: grid(true),
        color: (p) => {
          const [x, y] = flat(p);
          const [qx, qy] = [x - sx, y - sy];
          // The spot is longer along the petal, and a paler spiral runs through it.
          const [f, g] = [(qx * ux + qy * uy) / (1.3 * spot), (qx * uy - qy * ux) / spot];
          const out = Math.hypot(f, g);
          const spiral = 0.5 + 0.5 * Math.cos(2 * Math.PI * 1.3 * out - Math.atan2(g, f));
          return PINK + Math.round((SHADES - 1) * smooth((1.05 - out) / 0.2) * (0.65 + 0.35 * (1 - smooth(1.6 * spiral - 0.75))));
        },
      };
    });
    const [R, rings, around] = [46, 9, 36];
    const dome = (under: boolean) => Array.from({ length: rings + 1 }, (_, i) => Array.from({ length: around + 1 }, (_, j) => {
      const [r, a] = [(R * (i + 0.02)) / (rings + 0.02), (2 * Math.PI * (j % around)) / around];
      return lift(middle[0] + r * Math.cos(a), middle[1] + r * Math.sin(a), under ? 0.93 : 0.985 + 0.05 * Math.sqrt(1 - (r / R) ** 2));
    }));
    return [...petals, {
      top: dome(false), under: dome(true),
      color: (p) => {
        const [x, y] = flat(p);
        return [0, 60, 120, 180, 240, 300].some((a) => Math.hypot(x - middle[0] - 25 * Math.cos((a * Math.PI) / 180), y - middle[1] - 25 * Math.sin((a * Math.PI) / 180)) < 7) ? WHITE : YELLOW;
      },
    }];
  });
  return {
    colors: [...shades('#f2a9a2', '#cd5a83', SHADES), '#f2bf12', '#fff3c4', '#5fa877'],
    shades: SHADES,
    reach: 1.3, wall: PINK, steps: 20, leaves,
    at: () => ({ r: BASE, color: PINK + 9 }),
    tubes: stem([0.784, 0.474, 0.402], [0.615, -0.682, -0.396], PINK_BAR, [0.06, 0.028], GREEN),
  };
}
/** The ball the petals stand on. */
const BASE = 0.925;
