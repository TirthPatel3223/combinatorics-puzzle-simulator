/** The 24 clocks. Sizes come from product photos (docs/clocks.md says how, and what is a guess). */

import type { ClockId } from './ids';
import { type Layout, checkerboard, clock21, hexagon, hexagram13, meshOf, pentagon, square, star, triangular } from './layouts';
import type { ClockSpec, SideColours, Vec2 } from './spec';

const PURPLE = 0x6f58c0;
const TEAL = 0x18b4cb;
const RED = 0xd9232f;
const YELLOW = 0xe8df58;

const side = (plate: number, dial: number, more: Partial<SideColours> = {}): SideColours => ({ plate, dial, hand: RED, twelve: RED, hour: YELLOW, pin: dial, ...more });
const purple = side(PURPLE, TEAL);
const teal = side(TEAL, PURPLE);
const blue = side(0x3aa6d8, PURPLE);

const at = (r: number, degrees: number): Vec2 => [r * Math.sin((degrees * Math.PI) / 180), r * Math.cos((degrees * Math.PI) / 180)];
const ring = (r: number, angles: readonly number[]): Vec2[] => angles.map((a) => at(r, a));
const every = (n: number, from = 0) => Array.from({ length: n }, (_, k) => from + (360 / n) * k);

/** The dials farthest from the middle. */
function tips({ dials }: Layout): number[] {
  const r = dials.map((p) => Math.hypot(...p));
  const far = Math.max(...r);
  return r.flatMap((v, i) => (v > far - 1e-6 ? [i] : []));
}
const nearest = ({ dials }: Layout, [x, y]: Vec2): number => {
  const d = dials.map((p) => Math.hypot(p[0] - x, p[1] - y));
  return d.indexOf(Math.min(...d));
};

type Own = Pick<ClockSpec, 'name' | 'outline' | 'screws' | 'front' | 'back' | 'about' | 'meta'> & Partial<ClockSpec>;

function clock(id: ClockId, layout: Layout, maker: ClockSpec['maker'], own: Own): ClockSpec {
  const mesh = meshOf(layout);
  const s = { id, maker, ...layout, mesh, wheels: tips(layout), dialR: 0.387, ringR: 0.445, pinR: 0.125, gearR: 0.45, wheelTeeth: 24, reach: 0.28, screwR: 0.075, half: 0.32, ...own };
  // The gear on a pin fills what a wheel leaves between their centres.
  const [px, py] = s.pins[0];
  const [dx, dy] = s.dials[s.mesh[0][0]];
  const gap = Math.hypot(px - dx, py - dy) - s.gearR;
  return { ...s, pinTeeth: Math.round((s.wheelTeeth * gap) / s.gearR) };
}

const c4u = (id: ClockId, layout: Layout, own: Own) => clock(id, layout, 'Cube4You', own);
/** The family on a triangular grid has smaller dials. */
const c4uTri = (id: ClockId, layout: Layout, own: Own) => c4u(id, layout, { dialR: 0.362, ringR: 0.405, pinR: 0.105, gearR: 0.43, half: 0.3, ...own });

const disc = (r: number, layout: Layout, lobe = 0.51) => ({ kind: 'disc' as const, r, lobes: tips(layout).map(() => lobe) });
const plain = (r: number) => ({ kind: 'disc' as const, r, lobes: [] });

const SQUARE = 'Each pin sits between four dials.';
const PLUS = 'The extra dials sit where a square clock has its pins, so there is a pin on every side of a dial. A corner wheel touches two pins, which can join its front to its back a second way.';
const MAZE = 'There are no hands or hour marks: a line runs through every dial, and the clock is solved when it is whole on both sides. A dial with a straight piece looks the same upside down, so both ways up count.';
const UNI = 'Only one dial can be turned by hand, through a slot in the rim; every other dial has to be reached from it through the pins. In China it is sold as the Unicycle. Which dial has the slot is a guess.';

/** The maze lines, as columns and rows from the top left. */
const maze = (n: number, text: string) => text.split(' ').map((p) => +p[0] + n * +p[1]);
const MAZE_4 = maze(4, '00 10 11 01 02 03 13 12 22 23 33 32 31 21 20 30');
const MAZE_8 = maze(8, '07 06 16 17 27 37 36 26 25 35 34 24 14 15 05 04 03 13 12 02 01 00 10 11 21 20 30 31 32 22 23 33 43 53 52 42 41 40 50 51 61 60 70 71 72 62 63 73 74 75 65 64 54 44 45 55 56 46 47 57 67 66 76 77');

/** Pairs of screws either side of twelve, three, six and nine o'clock (the 8×8 clocks). */
const pairs = (r: number, off: number) => ring(r, every(4).flatMap((a) => [a - off, a + off]));

const QY_BLUE: SideColours = { plate: 0x0a5fe4, dial: 0xf2f3f5, hand: 0x0d62e0, twelve: 0xe01a2e, hour: 0xffffff, pin: 0xf4f5f7, ring: 0x0545c4 };
const QY_WHITE: SideColours = { plate: 0xeceef1, dial: 0x1166c8, hand: 0xf4f5f7, twelve: 0xc92a36, hour: 0x1a6cc4, pin: 0x1377d6, ring: 0xf6f7f9 };
const qiyi = (id: ClockId, layout: Layout, own: Omit<Own, 'front' | 'back'>) =>
  clock(id, layout, 'QiYi', { front: QY_BLUE, back: QY_WHITE, dialR: 0.344, ringR: 0.42, wheelTeeth: 12, half: 0.3, reach: 0.36, screwR: 0.075, clear: 0.11, ...own });

const n = (k: number) => square(k);
const make: Record<ClockId, () => ClockSpec> = {
  'qiyi-magnetic-clock': () =>
    qiyi('qiyi-magnetic-clock', n(3), {
      name: 'QiYi Magnetic Clock',
      outline: disc(1.71, n(3), 0.48),
      screws: ring(1.6, every(4)),
      wca: true,
      meta: "QiYi · Rubik's Clock · magnetic",
      about: `The competition puzzle, invented by Christopher C. Wiggs and Christopher J. Taylor and sold by Matchbox as Rubik's Clock from 1988. ${SQUARE} Of the 18 dials only 14 are independent, because a corner wheel is one part front and back.`,
    }),
  'cube4you-4x4-clock': () => c4u('cube4you-4x4-clock', n(4), { half: 0.35, name: 'Cube4You 4×4 Clock', outline: disc(2.48, n(4)), screws: ring(2.32, every(4)), front: purple, back: teal, meta: 'Cube4You · 152 mm · magnetic', about: SQUARE }),
  'cube4you-5x5-clock': () => c4u('cube4you-5x5-clock', n(5), { half: 0.35, name: 'Cube4You 5×5 Clock', outline: disc(3.1, n(5)), screws: ring(2.94, every(4)), front: purple, back: teal, meta: 'Cube4You · magnetic', about: SQUARE }),
  'cube4you-6x6-clock': () => c4u('cube4you-6x6-clock', n(6), { half: 0.36, name: 'Cube4You 6×6 Clock', outline: disc(3.69, n(6)), screws: ring(3.53, every(4)), front: purple, back: teal, meta: 'Cube4You · 215 mm · magnetic', about: SQUARE }),
  'cube4you-7x7-clock': () => c4u('cube4you-7x7-clock', n(7), { name: 'Cube4You 7×7 Clock', outline: disc(4.36, n(7)), screws: ring(4.2, every(4)), front: purple, back: teal, meta: 'Cube4You · 250 mm · magnetic', about: SQUARE }),
  'cube4you-8x8-clock': () => c4u('cube4you-8x8-clock', n(8), { half: 0.45, reach: 0.33, name: 'Cube4You 8×8 Clock', outline: disc(5.04, n(8)), screws: pairs(4.88, 17), front: blue, back: purple, meta: 'Cube4You · magnetic', about: SQUARE }),
  'cube4you-clock-21': () =>
    c4u('cube4you-clock-21', clock21(), {
      name: 'Cube4You Clock-21',
      outline: disc(2.72, clock21()),
      screws: ring(2.56, every(4)),
      dialR: 0.39,
      front: purple,
      back: teal,
      meta: 'Cube4You · magnetic',
      about: 'A 3×3 with three dials beyond each corner. The four pins in the middle sit between four dials, the eight outer ones between three.',
    }),
  'cube4you-3x3-clock-plus': () =>
    c4u('cube4you-3x3-clock-plus', checkerboard(3), { name: 'Cube4You 3×3 Clock Plus', outline: disc(2.405, checkerboard(3)), screws: ring(2.25, every(4)), front: purple, back: teal, meta: 'Cube4You · Zhanqiang Li, 2017 · 140 mm', about: PLUS }),
  'cube4you-5x5-clock-plus': () => c4u('cube4you-5x5-clock-plus', checkerboard(4), { name: 'Cube4You 5×5 Clock Plus', outline: disc(3.25, checkerboard(4)), screws: ring(3.09, every(4)), front: purple, back: teal, meta: 'Cube4You · 180 mm · magnetic', about: PLUS }),
  'cube4you-7x7-plus-clock': () => c4u('cube4you-7x7-plus-clock', checkerboard(5), { name: 'Cube4You 7×7 Clock Plus', outline: disc(4.12, checkerboard(5)), screws: ring(3.96, every(4)), front: teal, back: purple, meta: 'Cube4You · 250 mm · magnetic', about: PLUS }),
  'cube4you-maze-4x4-clock': () =>
    c4u('cube4you-maze-4x4-clock', n(4), {
      name: 'Cube4You Maze 4×4 Clock',
      outline: disc(2.48, n(4)),
      screws: ring(2.32, every(4)),
      maze: MAZE_4,
      front: side(PURPLE, PURPLE),
      back: side(TEAL, TEAL),
      meta: 'Cube4You · magnetic',
      about: MAZE,
    }),
  'cube4you-8x8-maze-clock': () =>
    c4u('cube4you-8x8-maze-clock', n(8), { half: 0.45, reach: 0.33, name: 'Cube4You 8×8 Maze Clock', outline: disc(5.03, n(8)), screws: pairs(4.87, 17), maze: MAZE_8, front: { ...blue, hand: 0xe0582a }, back: { ...purple, hand: 0xe0582a }, meta: 'Cube4You · magnetic', about: MAZE }),
  'cube4you-4x4-uni-wheel-clock': () => {
    const l = square(4, false);
    return c4u('cube4you-4x4-uni-wheel-clock', l, { name: 'Cube4You 4×4 Uni-Wheel Clock', wheels: [nearest(l, [0.5, 1.5])], outline: plain(2.09), screws: ring(1.93, every(4, 45)), front: teal, back: purple, meta: 'Cube4You · Unicycle · magnetic', about: UNI });
  },
  'cube4you-5x5-uni-wheel-clock': () => {
    const l = square(5, false);
    return c4u('cube4you-5x5-uni-wheel-clock', l, { name: 'Cube4You 5×5 Uni-Wheel Clock', wheels: [nearest(l, [1, 2])], outline: plain(2.76), screws: ring(2.6, every(4)), front: purple, back: teal, meta: 'Cube4You · Unicycle · magnetic', about: UNI });
  },
  'cube4you-6x6-uni-wheel-clock': () => {
    const l = checkerboard(4, false);
    return c4u('cube4you-6x6-uni-wheel-clock', l, { name: 'Cube4You 6×6 Uni-Wheel Clock', wheels: [nearest(l, [Math.SQRT2, 1.5 * Math.SQRT2])], outline: plain(3.06), screws: [], front: teal, back: purple, meta: 'Cube4You · Unicycle · magnetic', about: UNI });
  },
  'cube4you-hexagram-19-uni-wheel-clock': () => {
    const l = hexagon(3, true);
    return c4uTri('cube4you-hexagram-19-uni-wheel-clock', l, {
      name: 'Cube4You Hexagram-19 Uni-Wheel Clock',
      wheels: [nearest(l, [0, 2])],
      outline: plain(2.453),
      screws: ring(2.3, every(6, 30)),
      front: teal,
      back: purple,
      meta: 'Cube4You · Unicycle · magnetic',
      about: 'Only the dial at the top can be turned by hand, through a slot in the rim; every other dial has to be reached from it through the pins. In China it is sold as the Unicycle.',
    });
  },
  'cube4you-hexagram-13-clock': () => {
    const l = hexagram13();
    // Every other lobe is larger.
    const lobes = tips(l).map((i) => (Math.round((Math.atan2(...l.dials[i]) * 3) / Math.PI + 6) % 2 ? 0.57 : 0.47));
    return c4uTri('cube4you-hexagram-13-clock', l, {
      name: 'Cube4You Hexagram-13 Clock',
      outline: { kind: 'disc', r: 2.086, lobes },
      screws: ring(1.93, every(6, 30)),
      front: teal,
      back: purple,
      meta: 'Cube4You · magnetic',
      about: 'Every point of the star has a pin, but only every other triangle in the middle does, so the clock has threefold symmetry.',
    });
  },
  'cube4you-hexagram-19-clock': () => c4uTri('cube4you-hexagram-19-clock', hexagon(3, true), { name: 'Cube4You Hexagram-19 Clock', outline: disc(2.366, hexagon(3, true), 0.47), screws: ring(2.21, every(6, 30)), front: teal, back: purple, meta: 'Cube4You · magnetic', about: 'Each pin sits between three dials, and a wheel touches two pins.' }),
  'cube4you-hexagram-22-clock': () => {
    const l = triangular([4, 5, 4, 5, 4]);
    return c4uTri('cube4you-hexagram-22-clock', l, { name: 'Cube4You Hexagram-22 Clock', outline: disc(2.65, l, 0.47), screws: ring(2.49, every(4)), front: teal, back: purple, meta: 'Cube4You · magnetic', about: 'Each pin sits between three dials, in five rows of four and five dials.' });
  },
  'cube4you-hexagram-37-clock': () => c4uTri('cube4you-hexagram-37-clock', hexagon(4, false), { name: 'Cube4You Hexagram-37 Clock', outline: disc(3.21, hexagon(4, false), 0.47), screws: ring(3.05, every(6)), front: teal, back: purple, meta: 'Cube4You · magnetic', about: 'Each pin sits between three dials. It has more pins than any of the other clocks, 54.' }),
  'qiyi-pentagram-clock': () =>
    qiyi('qiyi-pentagram-clock', star(5), { name: 'QiYi Pentagram Clock', outline: disc(1.97, star(5), 0.49), screws: ring(1.9, every(5, 36)), meta: 'QiYi · magnetic', about: 'Five corners of an ordinary clock in a ring. Each pin joins a tip and the two dials beside it, and shares those with the next pins.' }),
  'qiyi-triangle-clock': () => {
    const [x, y] = [0.7125, 1.0375];
    const a = (Math.atan2(x, y) * 180) / Math.PI;
    return qiyi('qiyi-triangle-clock', star(3), {
      name: 'QiYi Triangle Clock',
      outline: { kind: 'reuleaux', r: 0.475 },
      clear: 0.045,
      screws: ring(Math.hypot(x, y), every(3).flatMap((b) => [b - a, b + a])),
      meta: 'QiYi · magnetic',
      about: 'Three corners of an ordinary clock in a ring. Each pin joins a tip and the two dials beside it, and shares those with the other pins.',
    });
  },
  'cube4you-triangle-10-clock': () => {
    const l = triangular([1, 2, 3, 4]);
    return c4uTri('cube4you-triangle-10-clock', l, { name: 'Cube4You Triangle-10 Clock', outline: { kind: 'hull', r: 0.475 }, screws: ring(1.18, every(3, 60)), front: teal, back: purple, meta: 'Cube4You · magnetic', about: 'Each pin sits between three dials. A tip has just one pin beside it.' });
  },
  'cube4you-pentagon-clock': () => {
    const l = pentagon();
    return c4uTri('cube4you-pentagon-clock', l, { name: 'Cube4You Pentagon Clock', dialR: 0.3, ringR: 0.365, pinR: 0.095, gearR: 0.38, outline: disc(2.24, l, 0.425), screws: ring(2.1, every(5, 36)), front: teal, back: purple, meta: 'Cube4You · magnetic', about: 'Dials on the corners of a net of rhombi and a pin half way along every edge, so a pin joins just two dials.' });
  },
};

export const specOf = (id: ClockId): ClockSpec => make[id]();
