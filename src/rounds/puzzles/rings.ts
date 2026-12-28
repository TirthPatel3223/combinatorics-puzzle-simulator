/**
 * Flat puzzles of crossing circles printed by Xu Hai Kun and James Li: solid coloured pieces that show on both sides, held by a black
 * ring. Here the cuts end by themselves, so no circle is ever blocked. Tritium after El Cubitero, Curvystar (Mimosa) after Dmitry Andreev.
 * The circles are those of tools/rings/puzzles.py, the pieces those of rings.data.ts. Lengths are in radii of the large circle.
 */
import { length, sub } from '../../puzzle/vec';
import type { Grip, Spec } from '../spec';
import { type P2, type Tile, lay, turned } from './flat';
import { RINGS, type Ring } from './rings.data';

/** A circle that turns. */
export interface Disc {
  readonly name: string;
  readonly label: string;
  readonly at: P2;
  readonly r: number;
  readonly degrees: number;
  readonly group?: string;
}
/** What a printed puzzle looks like beside its cuts. */
export interface Print {
  readonly discs: readonly Disc[];
  /** Width of the black ring and half the thickness of the puzzle. */
  readonly ring: number;
  readonly half: number;
}

/** Between neighbours on the lattice of the Quatrium, the Tritium and the 9P-ring. Their circles turn by 90° about points of one square lattice, so all cuts are circles of that lattice. */
export const GAP = 1.16;
/** The small circle of the Bauhiniums goes through the middle of the large one; a pentagon in it has the large one's radius for its side. */
export const SMALL = 0.5 / Math.sin(Math.PI / 5);
/** Curvystar: between its middles, and the radius of the circle with five turns, through whose rim the other's rim goes at 72°. */
const FAR = 0.758;
const C72 = Math.cos((2 * Math.PI) / 5);
export const CURVY = FAR * C72 + Math.sqrt((FAR * C72) ** 2 + 1 - FAR ** 2);
const S = GAP / Math.SQRT2;

const within = (p: P2, { at, r }: Disc) => Math.hypot(p[0] - at[0], p[1] - at[1]) < r;

/** The pieces of a ring puzzle; `color` tells the colour from where a piece is. */
export function tilesOf({ shapes, pieces }: Ring, color: (middle: P2) => number): Tile[] {
  return pieces.map(([shape, x, y, degrees]) => {
    const put = (p: P2): P2 => {
      const [u, v] = turned(p, degrees);
      return [u + x, v + y];
    };
    const { walls, corners } = shapes[shape];
    return { kind: `k${shape}`, center: lay([x, y]), middle: [x, y], walls: walls.map(([u, v, r, side]) => ({ c: put([u, v]), side, r })), corners: corners.map(([u, v]) => put([u, v])), color: color([x, y]) };
  });
}

const gripOf = ({ name, label, at, r, degrees, group = 'Circles' }: Disc): Grip => ({
  name, label, group, axis: [0, 1, 0], at: lay(at), degrees, holds: ([x, , z]) => Math.hypot(x - at[0], z + at[1]) < r, label3: lay([at[0] * 1.15, at[1] * 1.15], 0.35),
});

/** The grooves are drawn in a darker shade of the piece. */
const shade = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(0.5 * parseInt(hex.slice(i, i + 2), 16)).toString(16).padStart(2, '0')).join('')}`;

interface Words {
  readonly name: string;
  readonly meta: string;
  readonly about: string;
  readonly example: string;
  readonly colors: readonly string[];
  readonly radius: number;
  /** Turns of a scramble. */
  readonly turns: number;
}

function printed(data: Ring, { discs }: Print, { turns, colors, ...words }: Words, color: (middle: P2, on: readonly boolean[]) => number): Omit<Spec, 'id'> {
  const parts = tilesOf(data, (p) => color(p, discs.map((d) => within(p, d))));
  const grips = discs.map(gripOf);
  /** Circles that share pieces: turns of the others can swap places in time. */
  const meets = discs.map((a) => discs.map((b) => a !== b && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < a.r + b.r - 0.05));
  return {
    kind: 'Flat puzzle', ...words, colors: [...colors, ...colors.map(shade)], plastic: '#1a1a1c', parts, grips,
    views: {
      corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
      face: { dir: [0, 1, 0], up: [0, 0, -1] },
      edge: { dir: [0, 0.32, 1], up: [0, 1, 0] },
    },
    solved: (s) => parts.every((t, i) => {
      const p = s.center(i);
      return parts.some((home) => home.color === t.color && home.kind === t.kind && length(sub(home.center, p)) < 1e-3);
    }),
    // A piece more than one circle holds goes with the one whose middle is nearest.
    click: (_part, now, point) => {
      const own = discs.filter((d) => within([now[0], -now[2]], d));
      const far = ({ at, r }: Disc) => Math.hypot(point[0] - at[0], point[2] + at[1]) / r;
      return own.reduce((a, b) => (far(b) < far(a) ? b : a)).name;
    },
    // A circle comes up again only after one it shares pieces with, so that no two turns are one.
    scramble: (random) => {
      const open = new Set(discs.keys());
      return Array.from({ length: turns }, () => {
        const g = [...open][Math.floor(random() * open.size)];
        open.delete(g);
        meets[g].forEach((m, i) => m && open.add(i));
        const n = Math.round(360 / discs[g].degrees);
        const k = 1 + Math.floor(random() * (n - 1));
        return `${discs[g].name}${2 * k > n ? `${n - k > 1 ? n - k : ''}'` : k > 1 ? k : ''}`;
      });
    },
  };
}

const LI = 'Xu Hai Kun and James Li · 3D printed · 2022';
const quarter = (name: string, label: string, x: number, y: number, group?: string): Disc => ({ name, label, at: [x, y], r: 1, degrees: 90, group });

export const PRINTS = {
  'pocket-quatrium': { ring: 0.145, half: 0.235, discs: [quarter('L', 'left circle', -GAP / 2, 0), quarter('R', 'right circle', GAP / 2, 0)] },
  'pocket-tritium': { ring: 0.175, half: 0.233, discs: [quarter('L', 'left circle', -S, -S / 2), quarter('U', 'upper circle', 0, S / 2), quarter('R', 'right circle', S, -S / 2)] },
  bauhinium: { ring: 0.135, half: 0.181, discs: [{ name: 'L', label: 'left circle', group: 'Half turns', at: [-SMALL / 2, 0], r: 1, degrees: 180 }, { name: 'R', label: 'right circle', group: 'Fifth turns', at: [SMALL / 2, 0], r: SMALL, degrees: 72 }] },
  'bauhinium-plus': {
    ring: 0.135, half: 0.181,
    discs: [{ name: 'L', label: 'left circle', group: 'Fifth turns', at: [-SMALL, 0], r: SMALL, degrees: 72 }, { name: 'R', label: 'right circle', group: 'Fifth turns', at: [SMALL, 0], r: SMALL, degrees: 72 }, { name: 'M', label: 'middle circle', group: 'Half turns', at: [0, 0], r: 1, degrees: 180 }],
  },
  curvystar: { ring: 0.141, half: 0.122, discs: [{ name: 'L', label: 'left circle', group: 'Half turns', at: [-FAR / 2, 0], r: 1, degrees: 180 }, { name: 'R', label: 'right circle', group: 'Fifth turns', at: [FAR / 2, 0], r: CURVY, degrees: 72 }] },
  '9p-ring': { ring: 0.13, half: 0.229, discs: [...'ABCDEFGHI'].map((name, i) => quarter(name, `${['upper', 'middle', 'lower'][Math.floor(i / 3)]} ${['left', 'middle', 'right'][i % 3]} circle`.replace('middle middle', 'centre'), GAP * ((i % 3) - 1), GAP * (1 - Math.floor(i / 3)), ['Upper row', 'Middle row', 'Lower row'][Math.floor(i / 3)])) },
} as const satisfies Readonly<Record<string, Print>>;
export type PrintId = keyof typeof PRINTS;

/** The bands of the 9P-ring: rows of circles, and where a row crosses the next. The circles above and below the puzzle count too. */
function band([x, y]: P2): number {
  const row = (k: number) => [-2, -1, 0, 1, 2].some((i) => Math.hypot(x - GAP * i, y - GAP * k) < 1);
  if (row(2) && row(1)) return 0;
  if (row(1)) return row(0) ? 2 : 1;
  if (row(0)) return row(-1) ? 4 : 3;
  return row(-2) ? 6 : 5;
}

export const prints: Readonly<Record<PrintId, Omit<Spec, 'id'>>> = {
  'pocket-quatrium': printed(RINGS['pocket-quatrium'], PRINTS['pocket-quatrium'], {
    name: 'Pocket Quatrium', meta: LI, colors: ['#44962e', '#408fbf', '#bf3221'], radius: 1.78, turns: 30, example: "L R L' R'",
    about: 'Two circles that turn by 90° and share a light blue lens of seven pieces. The cuts are circles about the points of one square lattice, so every turn fits and none is ever blocked. The puzzle shows its pieces on both sides.',
  }, (_, [l, r]) => (l && r ? 1 : l ? 0 : 2)),
  'pocket-tritium': printed(RINGS['pocket-tritium'], PRINTS['pocket-tritium'], {
    name: 'Pocket Tritium', meta: 'El Cubitero, 2020 · solid version by Xu Hai Kun and James Li, 2022', colors: ['#ad7729', '#bb3215', '#54af4f'], radius: 2.03, turns: 40, example: "L U R U'",
    about: 'Three circles that turn by 90° and stand on three corners of a square. The upper one shares seven pieces with either of the others, and those two share three. All cuts lie on one square lattice, so nothing is ever blocked.',
  }, (_, [l, u]) => (u ? 1 : l ? 0 : 2)),
  bauhinium: printed(RINGS.bauhinium, PRINTS.bauhinium, {
    name: 'Bauhinium', meta: LI, colors: ['#ad1c18', '#1772a9'], radius: 1.66, turns: 40, example: "L R L R2'",
    about: 'A large circle that turns by 180° and a small one that turns by 72° through its middle. A pentagon drawn in the small circle has the radius of the large one for its side, and that is why the cuts end after 28 pieces and nothing is ever blocked.',
  }, (_, [, r]) => (r ? 1 : 0)),
  'bauhinium-plus': printed(RINGS['bauhinium-plus'], PRINTS['bauhinium-plus'], {
    name: 'Bauhinium Plus', meta: LI, colors: ['#6ba639', '#b21b1b'], radius: 1.94, turns: 48, example: "L M R M L'",
    about: 'The Bauhinium with a second small circle on the other side. Both turn by 72° and touch in the middle of the large circle, which turns by 180° and trades their pieces.',
  }, (_, [, , m]) => (m ? 1 : 0)),
  curvystar: printed(RINGS.curvystar, PRINTS.curvystar, {
    name: 'Curvystar (Mimosa)', meta: 'Dmitry Andreev (Pluton) and Andrey Yerashkevich · 3D printed by Xu Hai Kun and James Li', colors: ['#3ca80f', '#9a1318'], radius: 1.49, turns: 60, example: "L R L R2'",
    about: 'Two circles that overlap by more than half: the left one turns by 180°, the right one by 72°. Their turns cut each other into 73 pieces of nine shapes, and there the cuts end, so nothing is ever blocked.',
  }, (_, [, r]) => (r ? 1 : 0)),
  '9p-ring': printed(RINGS['9p-ring'], PRINTS['9p-ring'], {
    name: '9P-ring', meta: LI, colors: ['#9f181d', '#cd581c', '#c48f35', '#0f6e30', '#1873b3', '#163f9b', '#3d237b'], radius: 2.55, turns: 90, example: "A E I E' C G'",
    about: 'Nine circles in rows of three, each turning by 90°, in seven bands of colour. Every circle shares seven pieces with the one beside it and three with the one across a corner. All cuts lie on one square lattice, so nothing is ever blocked.',
  }, band),
};
