/**
 * The FanXin Nautilus Cube, a mass-produced Rainbow Nautilus: three layers of seven wedges each, 20 to 90 degrees wide, in the
 * shape of a snail's shell. The layers turn by 10 degrees at a time; where an edge between two wedges
 * runs straight on over the axis in all three layers at once, half the shell turns over, as on a Square-1.
 */

import type { Vec3 } from '../../puzzle/vec';
import { D, type Draft, type Family, Y, Z, aim, grip, neg } from '../kit';
import type { Cut, Grip, Look } from '../spec';
import { type CoilWalk, coilWalk } from './coilwalk';
import { type Part, type Surf, allOf, anyOf, coil, coilTurn, plane } from '../surface';

/** How wide the wedges are, from the mouth on, and their colours. */
const WEDGES = [20, 30, 40, 50, 60, 70, 90];
const EDGES = WEDGES.map((_, i) => WEDGES.slice(0, i).reduce((a, b) => a + b, 0));

/**
 * The shell is 1 from the axis to its farthest point. It gets twice as wide in a full turn, and its cross-section is as good as a
 * circle: both came out of four photos (tools/assorted/coilfit.py; docs/walls-and-blades.md). `level` is half the middle layer.
 */
export const SHELL_SIZES = {
  tall: 1.02, level: 0.113, hub: 0.046, cap: 0.215,
  look: { plastic: '#19191b', border: 0, corner: 0, round: 0.016, ridge: 0.016, inner: 0.01, skin: 'paint', through: true } as Look,
};
const flat = (n: Vec3, d: number) => ({ kind: 'plane', n, d }) as const;
/** Where the mouth is, in degrees from the front: it opens towards the front, and the slice stands from the front to the back. */
const MOUTH = 90;
const HUB = WEDGES.length;
/** A clockwise turn of the top lowers the angle, one of the other two layers raises it. Twelve half turns or thirteen: no arrangement is farther away. */
let walk: CoilWalk | undefined;
export const shellWalk = () => (walk ??= coilWalk([...WEDGES].reverse().map((w) => w / 10), (MOUTH - 360) / 10, [-1, 1, 1], 12));

function nautilus(): Draft {
  const { tall, level, hub, cap, look } = SHELL_SIZES;
  const shell = coil(MOUTH, tall) as Extract<Surf, { kind: 'coil' }>;
  /** Beyond it lies what comes within half a turn after the line `t` degrees from the mouth. */
  const after = (t: number): Surf => plane(aim(MOUTH - t - 90));
  const six = Array.from({ length: 6 }, (_, k) => flat(aim(60 * k), hub * Math.cos(30 * D)));
  const bore = { kind: 'cylinder', q: [0, 0, 0], a: Y, r: hub + 0.004 } as const;
  const [, twenty, fifty, ninety, hundredForty] = EDGES;
  // Two of the edges run on over the axis; the other three end there.
  const out = [0, 1] as const;
  const cuts: Cut[] = [
    { s: bore },
    { s: plane(Y, level), within: [out] }, { s: plane(neg(Y), level), within: [out] },
    { s: after(twenty), within: [out] }, { s: after(ninety), within: [out] },
    { s: after(fifty), within: [out, [3, 1]] }, { s: after(hundredForty), within: [out, [3, 1]] }, { s: after(0), within: [out, [3, -1]] },
    // The hub is parted by the slice.
    { s: plane(aim(90)), within: [[0, -1]] },
  ];
  const around: Grip['region'] = [[bore, 1]];
  return {
    name: 'FanXin Nautilus Cube',
    kind: "Snail's shell",
    meta: 'FanXin · after the Rainbow Nautilus by Tim Selkirk',
    about: 'A shell of 21 wedges in three layers, seven widths from 20° to 90°. Every layer turns by 10° at a time. Where an edge between two wedges runs straight across in all three layers, half the shell turns over – like a Square-1 – and wedges change layers and the shell its shape.',
    // The hub, a black hexagon, stays where it is when a layer turns; half of it goes with the slice.
    body: [{ s: shell, color: 0 }, ...[...six, flat(Y, cap), flat(neg(Y), cap)].map((s) => ({ s, color: HUB, part: 1, bare: s.n[1] === 0 }))],
    // Of the hub only the ends count, without their corners: with all three layers turned alike round it the shell is as good as solved.
    specks: ([x, y, z]) => Math.hypot(x, z) < bore.r && (Math.abs(y) < cap - 0.001 || Math.hypot(x, z) > hub * Math.cos(30 * D) - 0.002),
    // Nothing is between the hub and its bore.
    holes: [allOf([bore, -1], [anyOf(...six.map((q): Part => [q, 1])), -1])],
    colors: ['#f0509a', '#6b2486', '#2596d1', '#7fc31c', '#f6e500', '#ff8a14', '#e0141e', look.plastic],
    dye: (p: Vec3) => { if (Math.hypot(p[0], p[2]) < bore.r) return HUB; const t = coilTurn(shell, p); return EDGES.filter((e) => e <= t).length - 1; },
    cuts,
    grips: [
      grip('U', 'top layer', 'Layers', Y, [[plane(Y, level), 1], ...around], 10, 2),
      { ...grip('E', 'middle layer, turning like the bottom', 'Layers', neg(Y), [[plane(Y, level), -1], [plane(neg(Y), level), -1], ...around], 10, 2), slice: true },
      grip('D', 'bottom layer', 'Layers', neg(Y), [[plane(neg(Y), level), 1], ...around], 10, 2),
      grip('S', 'slice: half the shell', 'Slice', aim(90), [[plane(aim(90)), 1]], 180, 1),
    ],
    slice: 'S',
    group: [[1, 0, 0, 0, 1, 0, 0, 0, 1]],
    look,
    views: { corner: { dir: aim(38, 42), up: Y }, face: { dir: Y, up: neg(Z) }, edge: { dir: aim(45), up: Y } },
    bandaged: true,
    shifts: true,
    scramble: 12,
    draw: (rng) => shellWalk().draw(rng),
    example: 'S U18 S U18',
  };
}

export const SHELLS: Family = { 'fanxin-nautilus-cube': nautilus };
