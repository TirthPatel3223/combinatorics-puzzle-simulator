/**
 * Kanyon's 2-Circle Puzzles: two circles in one frame, a distance of 1 apart. The part of either circle inside the other is a
 * lens; its outline, turned by 60° about the centre again and again, makes all the cuts. Proportions from the shop's photographs.
 */
import type { Vec3 } from '../../puzzle/vec';
import type { Grip, Part, Spec } from '../spec';

/** Radius of a turning circle, and of the frame round it. */
export const CIRCLE = 0.7275;
export const FRAME = 0.872;
const D = Math.PI / 180;

export type P2 = readonly [x: number, z: number];
/** Outside a circle (1) or inside it (-1). */
export interface Wall {
  readonly c: P2;
  readonly side: 1 | -1;
}
export interface Tile extends Part {
  /** What bounds it, seen from above. */
  readonly walls: readonly Wall[];
  readonly color: number;
}

const SIDES = [
  { name: 'L', label: 'left circle', x: -0.5, color: 0 },
  { name: 'R', label: 'right circle', x: 0.5, color: 2 },
] as const;

/** 21 pieces round the two middles. */
export const TILES: readonly Tile[] = (() => {
  const out: Tile[] = [];
  for (const { x, color } of SIDES) {
    // The other circle, turned about this one.
    const c = Array.from({ length: 6 }, (_, k): P2 => [x + (x < 0 ? 1 : -1) * Math.cos(60 * k * D), Math.sin(60 * k * D)]);
    const own: Wall = { c: [x, 0], side: -1 };
    // The lens is its own mirror image: that settles where the middles of its pieces are.
    const put = (kind: string, walls: Wall[], away = 0, azimuth = 0) => {
      const along = x < 0 ? away : -away;
      const m: P2 = [x + along * Math.cos(azimuth * D), Math.abs(away) * Math.sin(azimuth * D)];
      const center: Vec3 = [m[0], 0, m[1]];
      if (out.some((t) => Math.hypot(t.center[0] - m[0], t.center[2] - m[1]) < 0.02)) return;
      const shared = SIDES.every((s) => Math.hypot(m[0] - s.x, m[1]) < CIRCLE);
      out.push({ kind, center, walls: [own, ...walls], color: shared ? 1 : color });
    };
    put('middle', c.map((q): Wall => ({ c: q, side: 1 })));
    c.forEach((q, k) => {
      const [next, last] = [c[(k + 1) % 6], c[(k + 5) % 6]];
      put('quad', [{ c: q, side: -1 }, { c: next, side: 1 }, { c: last, side: 1 }], 0.5, 60 * k);
      put('triangle', [{ c: q, side: -1 }, { c: next, side: -1 }], 1 / Math.sqrt(3), 60 * k + 30);
    });
  }
  return out;
})();

const grips: readonly Grip[] = SIDES.map(({ name, label, x }) => ({
  name, label, group: 'Circles', axis: [0, 1, 0], at: [x, 0, 0], degrees: 60, label3: [x * 1.35, 0.35, 0],
  holds: ([px, , pz]) => Math.hypot(px - x, pz) < CIRCLE,
}));

function scramble(random: () => number): string[] {
  let left = random() < 0.5;
  return Array.from({ length: 36 }, () => {
    left = !left;
    return (left ? 'L' : 'R') + ['', '2', '3', "2'", "'"][Math.floor(random() * 5)];
  });
}

const base = {
  kind: 'Flat puzzle', colors: ['#d8131c', '#ffe000', '#0f7be0'], plastic: '#17181b', parts: TILES, grips, scramble, radius: 1.38,
  views: {
    corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
    face: { dir: [0, 1, 0], up: [0, 0, -1] },
    edge: { dir: [0, 0.16, 1], up: [0, 1, 0] },
  },
  // A piece of the lens goes with the circle whose middle is nearer.
  click: (_part: Part, now: Vec3, point: Vec3) => {
    const own = SIDES.filter(({ x }) => Math.hypot(now[0] - x, now[2]) < CIRCLE);
    return own.reduce((a, b) => (Math.abs(point[0] - b.x) < Math.abs(point[0] - a.x) ? b : a)).name;
  },
  example: "L R' L2 R",
} satisfies Partial<Spec>;

export const twoCircles: Omit<Spec, 'id'> = {
  ...base, name: '2-Circle Puzzle', meta: 'Kanyon · 3D printed',
  about: 'Two circles of thirteen pieces in one frame. They share the three yellow pieces in the lens between them, so every turn by 60° carries pieces from one circle into the other. A piece fits wherever its shape does; only the colours tell where it belongs.',
  solved: (s) => TILES.every((t, i) => {
    const p = s.center(i);
    return TILES.some((home) => home.color === t.color && home.kind === t.kind && Math.hypot(home.center[0] - p[0], home.center[2] - p[2]) < 1e-3);
  }),
};

export const wavyCircles: Omit<Spec, 'id'> = {
  ...base, name: 'Wavy 2-Circle Puzzle', meta: 'Kanyon · 3D printed', radius: 1.42,
  views: { ...base.views, corner: { dir: [0, 1, 1.05], up: [0, 1, 0] }, edge: { dir: [0, 0.32, 1], up: [0, 1, 0] } },
  about: 'The 2-Circle Puzzle with a top that rises and falls in waves. Every piece carries its own bit of the wave, so it belongs in one place only, and the two middles show which way round they are.',
  solved: (s) => TILES.every((_, i) => s.poseId(i) === 0),
};

/** Where the bumps of the wave stand, how high they are, and what lies under them. Fitted to the photograph of the puzzle: the corners of the pieces, the rim and the foot of the frame. */
const BUMPS = [-0.2788, -0.3719, 0.4054, 0.1358, 0.3085, 0.346, -0.2966, 0.4229, -0.2538, 0.2682, 0.2766, -0.3112, 0.2329, -0.4921, 0.6303, 0.0915, 0.2494, 0.7486, -0.7772, 0.6507, 0.057, 0.1709, 0.1218, -0.846, 0.7661, -0.4299, 0.4403, 0.7545, -0.7248, 0.5285, 0.5403, 0.6019, -0.2858, 0.9229, -0.1903, -0.7502, 0.8261, -0.0553, -0.6253, -0.53, 1.0277, -0.6038, 0.7019, 0.625, -0.3499, 0.772, -0.0825, 1.4562, -0.91];
const WIDTH = 0.38;
/** How high the wavy top is above the foot. */
export function wave(x: number, z: number): number {
  let h = BUMPS[0];
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 8; i++) {
      const [dx, dy] = [x - (-1.4 + (2.8 * i) / 7), -z - (-0.9 + (1.8 * j) / 5)];
      h += BUMPS[1 + 8 * j + i] * Math.exp(-(dx * dx + dy * dy) / (2 * WIDTH * WIDTH));
    }
  }
  return h;
}
