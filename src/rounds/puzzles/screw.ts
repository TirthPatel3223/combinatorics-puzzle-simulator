/**
 * Oskar van Deventer's Screw-Enigma: Douglas Engel's Enigma on a thread. Two circles of 30 mm stand 30√2 mm apart, so they cross at
 * right angles, and turn by 60°. Their walls carry a thread that climbs 12 mm in a full turn against the clock, so 2 mm in one plain
 * turn, with a ridge every 2 mm: after any turn all ridges meet again, whatever heights the pieces are at. Measured on the file its designer
 * gives away for printing. Lengths are in radii of a circle.
 */
import { type Vec3, length, sub } from '../../puzzle/vec';
import type { Grip, Spec } from '../spec';
import { type P2, type Tile, lay, turned } from './flat';
import { RINGS } from './rings.data';
import { type Disc, tilesOf } from './rings';
import { State, place } from '../state';

export const MM = 1 / 30;
export const APART = Math.SQRT2;
/** What a plain turn against the clock lifts, and from ridge to ridge. */
export const CLIMB = 2 * MM;
/** The frame, and the middles, are 20 mm high; the other pieces reach 12 mm farther down. */
export const HALF = 10 * MM;
export const LONG = 32 * MM;
/** Outer radius of the frame. */
export const OUTER = 40 * MM;
/** A piece stays in as long as it is held over 4 mm. */
const HELD = 4;

export const SCREW_DISCS: readonly Disc[] = [
  { name: 'L', label: 'left circle', at: [-APART / 2, 0], r: 1, degrees: 60 },
  { name: 'R', label: 'right circle', at: [APART / 2, 0], r: 1, degrees: 60 },
];
const COLORS = ['#51b415', '#d4d417', '#dfdfdd', '#c77ea6', '#146ab8', '#db6b0f', '#bc211d'];
const [GREEN, YELLOW, WHITE, PINK, BLUE, ORANGE, RED] = COLORS.keys();

const polar = (o: P2, r: number, degrees: number): P2 => {
  const [x, y] = turned([r, 0], degrees);
  return [o[0] + x, o[1] + y];
};
const near = (p: P2, q: P2, by = 1e-3) => Math.hypot(p[0] - q[0], p[1] - q[1]) < by;

/** Middles of circles with the colour of what belongs to them: the two that turn, and round each the places a turn would take the other to. A sticker belongs to the nearest. */
export const FACES: readonly { readonly at: P2; readonly color: number }[] = (() => {
  const [l, r] = SCREW_DISCS.map((d) => d.at);
  const out = [{ at: l, color: GREEN }, { at: r, color: YELLOW }];
  const round = (o: P2, colors: readonly number[]) => colors.forEach((color, k) => {
    const at = polar(o, APART, 60 * k);
    if (!out.some((f) => near(f.at, at))) out.push({ at, color });
  });
  round(l, [YELLOW, RED, WHITE, PINK, BLUE, ORANGE]);
  round(r, [PINK, BLUE, RED, GREEN, ORANGE, WHITE]);
  return out;
})();

/** One of the stickers of a piece: its middle, and what bounds it before the border is taken off. */
export interface Patch {
  readonly middle: P2;
  readonly walls: Tile['walls'];
  readonly color: number;
}
export interface ScrewTile extends Tile {
  readonly patches: readonly Patch[];
  readonly foot: number;
}
/** A straight line halfway between two points, as a circle so large that it does not matter. */
const HUGE = 4000;
const halfway = (own: P2, other: P2): Tile['walls'][number] => {
  const l = Math.hypot(own[0] - other[0], own[1] - other[1]);
  const [ux, uy] = [(own[0] - other[0]) / l, (own[1] - other[1]) / l];
  return { c: [(own[0] + other[0]) / 2 + HUGE * ux, (own[1] + other[1]) / 2 + HUGE * uy], side: -1, r: HUGE };
};

export const SCREW: readonly ScrewTile[] = tilesOf(RINGS['oskar-screw-enigma'], () => -1).map((t) => {
  const middle = t.corners.length === 6;
  const own = middle ? [t.middle] : t.walls.filter((w) => w.side < 0).map((w) => w.c);
  const patches = own.map((c): Patch => {
    const away = middle ? 0 : own.length === 2 ? 0.153 : 0.13;
    const l = Math.hypot(c[0] - t.middle[0], c[1] - t.middle[1]) || 1;
    return {
      middle: [t.middle[0] + (away * (c[0] - t.middle[0])) / l, t.middle[1] + (away * (c[1] - t.middle[1])) / l],
      walls: [...t.walls, ...own.filter((o) => o !== c).map((o) => halfway(c, o))],
      color: FACES.find((f) => near(f.at, c))!.color,
    };
  });
  return { ...t, kind: middle ? 'middle' : own.length === 2 ? 'edge' : 'corner', foot: middle ? -HALF : HALF - LONG, patches, travel: [(HELD - 20) * MM, (middle ? 20 - HELD : 32 - HELD) * MM] };
});

/** Where every sticker is when solved, with its colour. */
const HOMES = SCREW.flatMap((t) => t.patches.map((p) => ({ at: lay(p.middle), color: p.color })));

const grips: readonly Grip[] = SCREW_DISCS.map(({ name, label, at, r, degrees }) => ({
  name, label, group: 'Circles', axis: [0, 1, 0], at: lay(at), degrees, rise: -CLIMB, holds: ([x, , z]: Vec3) => Math.hypot(x - at[0], z + at[1]) < r, label3: lay([at[0] * 1.2, 0], 0.62),
}));

export const screwEnigma: Omit<Spec, 'id'> = {
  kind: 'Flat puzzle', name: 'Screw-Enigma', meta: 'Oskar van Deventer · 2021 · 3D printed',
  about: "Engel's Enigma with a thread on every wall. Turn a circle by 60° and all its pieces climb 2 mm, or sink 2 mm the other way, so the pieces the circles share carry their height across. Solved means the right place, the right colours and level with the frame. At the end of the thread the turn stops: a real one would fall apart.",
  legend: '<code>L</code> <code>R</code> = 60° clockwise, down 2 mm · <code>L′</code> = the other way, up · <code>L2</code> = 120°. All the way round, <code>L6</code>, does not lead back: the circle is 12 mm lower then.',
  colors: COLORS, plastic: '#232325', parts: SCREW, grips, radius: 2.06,
  views: {
    corner: { dir: [0, 0.85, 1], up: [0, 1, 0] },
    face: { dir: [0, 1, 0], up: [0, 0, -1] },
    edge: { dir: [0, 0.3, 1], up: [0, 1, 0] },
  },
  solved: (s) => SCREW.every((t, i) => t.patches.every((p) => {
    const now = place(s.pose(i), lay(p.middle));
    return HOMES.some((h) => h.color === p.color && length(sub(h.at, now)) < 1e-3);
  })),
  click: (_part, now, point) => {
    const own = SCREW_DISCS.filter(({ at }) => Math.hypot(now[0] - at[0], now[2] + at[1]) < 1);
    return own.reduce((a, b) => (Math.abs(point[0] - b.at[0]) < Math.abs(point[0] - a.at[0]) ? b : a)).name;
  },
  // The circles take turns, each time by an amount that keeps every piece on its thread.
  scramble: (random, model) => {
    const s = State.solved(model);
    let g = random() < 0.5 ? 0 : 1;
    return Array.from({ length: 40 }, () => {
      g = 1 - g;
      const open = [-3, -2, -1, 1, 2, 3].filter((k) => s.inThread(g, k));
      const k = open[Math.floor(random() * open.length)];
      s.apply(s.step(g, k));
      return `${grips[g].name}${Math.abs(k) > 1 ? Math.abs(k) : ''}${k < 0 ? "'" : ''}`;
    });
  },
  example: "L R' L' R",
};
