/**
 * VeryPuzzle's Snow Mystery: a snowflake of two layers, each a round hub with six Y-shaped flakes. A layer turns by 60° against the
 * other one and carries its flakes along; the two flakes that lie on each other also turn as one about the line outwards, by half a
 * turn, and change layers. Lengths are parts of the radius of the snowflake.
 */
import type { Vec3 } from '../../puzzle/vec';
import type { Grip, Part, Spec } from '../spec';
import type { State } from '../state';

const D = Math.PI / 180;
export const ARMS = 6;
/** Direction of a flake, clockwise seen from above, the first at the back. */
export const outwards = (arm: number): Vec3 => [Math.sin(60 * arm * D), 0, -Math.cos(60 * arm * D)];

export interface Flake extends Part {
  readonly arm: number;
  /** 1 above, -1 below. */
  readonly side: 1 | -1;
}
export interface Hub extends Part {
  readonly side: 1 | -1;
}
export const FLAKES: readonly Flake[] = ([1, -1] as const).flatMap((side) => Array.from({ length: ARMS }, (_, arm): Flake => {
  const [x, , z] = outwards(arm);
  return { kind: 'flake', arm, side, center: [0.7 * x, 0.06 * side, 0.7 * z] };
}));
export const HUBS: readonly Hub[] = ([1, -1] as const).map((side) => ({ kind: 'hub', side, center: [0, 0.08 * side, 0] }));
const LETTERS = 'ABCDEF';

const grips: readonly Grip[] = [
  { name: 'T', label: 'top layer', group: 'Layers', axis: [0, 1, 0], at: [0, 0, 0], degrees: 60, holds: (p) => p[1] > 0, label3: [0, 0.35, 0] },
  { name: 'L', label: 'lower layer', group: 'Layers', axis: [0, -1, 0], at: [0, 0, 0], degrees: 60, holds: (p) => p[1] < 0, label3: [0, -0.35, 0] },
  ...Array.from({ length: ARMS }, (_, arm): Grip => {
    const out = outwards(arm);
    return { name: LETTERS[arm], label: `flake ${LETTERS[arm]}, over and under`, group: 'Flakes', axis: out, at: [0, 0, 0], degrees: 180, holds: (p) => p[0] * out[0] + p[2] * out[2] > 0.6, label3: [out[0] * 1.12, 0.1, out[2] * 1.12] };
  }),
];

/** Every flake lies beside the window of its colour, above and below. */
function solved(s: State): boolean {
  return HUBS.every((hub, h) => {
    const { m } = s.pose(FLAKES.length + h);
    return FLAKES.every((f, i) => {
      const p = s.center(i);
      if (p[1] * hub.side < 0) return true;
      // The window that belongs to this flake, where the hub has taken it.
      const [x, , z] = outwards(f.arm);
      return p[0] * (m[0] * x + m[2] * z) + p[2] * (m[6] * x + m[8] * z) > 0.6;
    });
  });
}

export const snowMystery: Omit<Spec, 'id'> = {
  kind: 'Two-layer disc', name: 'Snow Mystery', meta: 'VeryPuzzle · Leslie Le, 2012',
  about: 'A snowflake of two layers. The upper layer turns against the lower one, and each arm can be flipped over, which swaps its upper and its lower flake. It is solved when every flake lies beside the window of its own colour, on both sides.',
  colors: ['#5b2d9b', '#4fb4ea', '#f4e12a', '#e3231b', '#3fae33', '#cf2580', '#ef6b1c', '#f2f2ef'], plastic: '#1a1b1d', parts: [...FLAKES, ...HUBS], grips, radius: 1.0, solved,
  views: {
    corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
    face: { dir: [0, 1, 0], up: [0, 0, -1] },
    edge: { dir: [0, 0.25, 1], up: [0, 1, 0] },
  },
  legend: "<code>T</code> = top layer by 60° clockwise, <code>L</code> = lower layer by 60° clockwise seen from below. <code>'</code> = anticlockwise. <code>A</code> to <code>F</code> = that arm over by 180°. <code>(…) x 3</code> repeats.",
  click: (part, now, point) => {
    if (part.kind === 'hub') return point[1] > 0 ? 'T' : 'L';
    const a = Math.round(Math.atan2(now[0], -now[2]) / D / 60);
    return LETTERS[(a + ARMS) % ARMS];
  },
  scramble: (random) => {
    const out: string[] = [];
    for (let round = 0; round < 10; round++) {
      // Some arms go over, then a layer moves on.
      const arms = [...LETTERS].sort(() => random() - 0.5).slice(0, 2 + Math.floor(random() * 2));
      out.push(...arms, (random() < 0.7 ? 'T' : 'L') + ['', '2', '3', "2'", "'"][Math.floor(random() * 5)]);
    }
    return out;
  },
  example: "A T B T' C",
};
