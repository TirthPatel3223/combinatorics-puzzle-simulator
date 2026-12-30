/**
 * The long edge of Tony Fisher's Overlapping Cube family: a rounded bar with a round notch at one end, where the middle layer passes.
 * Everywhere else it is solid, right up to the centres beside it. Only a thin lip covers the notch from outside.
 */

import { type Vec3, add, dot, cross, scale, sub } from '../puzzle/vec';
import type { Mesher, Rounding } from './geom';

/** Room between the notch and the corners of the centres that turn in it. */
const CLEAR = 0.006;
/** Steps of a rounded edge along the bar's end, round its inner and its outer corners, and along half its lip. */
const END = 4;
const INNER = 4;
const OUTER = 3;
const LIP = 6;

/** Square section from `near` to `far` both ways, length from 0 to `length`, notch from 0 to `notch`. `far` is the outside of the puzzle. */
export interface NotchedBar {
  readonly out: readonly [Vec3, Vec3];
  readonly along: Vec3;
  readonly near: number;
  readonly far: number;
  readonly notch: number;
  readonly length: number;
}

/** A point of a section: a corner or side of the square core, and which way the rounding goes from there. */
interface Rib { readonly u: number; readonly v: number; readonly nu: number; readonly nv: number }
interface Vertex { readonly p: Vec3; readonly n: Vec3 }

/**
 * How far the notch reaches from the axis: past all that turns with the centres, which are rounded like the bar. With wide gaps, as in
 * the icons, at least far enough to run out through the rounded edge of the lip.
 */
export const notchRadius = ({ near, far }: Pick<NotchedBar, 'near' | 'far'>, { gap, radius }: Rounding): number =>
  Math.max(Math.hypot(near - gap - radius, far - radius) + radius + CLEAR, Math.hypot(near + gap + radius, far - radius) + 1e-4);

export function notchedBar(out: Mesher, bar: NotchedBar, look: Rounding): void {
  const { out: [p1, p2], along, near, far, notch, length } = bar;
  const { gap, radius: r } = look;
  const [lo, hi] = [near + gap + r, far - r];
  const reach = notchRadius(bar, look);
  const at = (u: number, v: number, t: number): Vec3 => add(add(scale(p1, u), scale(p2, v)), scale(along, t));
  const swap = ({ u, v, nu, nv }: Rib): Rib => ({ u: v, v: u, nu: nv, nv: nu });
  const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
  const turn = (u: number, v: number, a: number): Rib => ({ u, v, nu: -Math.cos(a), nv: Math.sin(a) });

  /** The lip in a section whose edges are rounded by q: from the notch over the outer corner to the notch again. */
  const lip = (q: number): Rib[] => {
    let from = Math.PI / 2;
    let u = lo;
    if (Math.hypot(lo, hi + q) > reach) {
      let below = 0;
      for (let i = 0; i < 40; i++) {
        const mid = (below + from) / 2;
        if (Math.hypot(lo - q * Math.cos(mid), hi + q * Math.sin(mid)) > reach) from = mid;
        else below = mid;
      }
    } else u = Math.sqrt(reach * reach - (hi + q) * (hi + q));
    const half = [
      ...steps(INNER).map((s) => turn(u, hi, from + s * (Math.PI / 2 - from))),
      ...steps(LIP).slice(1).map((s): Rib => ({ u: u + s * (hi - u), v: hi, nu: 0, nv: 1 })),
      ...steps(OUTER).slice(1).map((s): Rib => ({ u: hi, v: hi, nu: Math.sin((s * Math.PI) / 4), nv: Math.cos((s * Math.PI) / 4) })),
    ];
    return [...half, ...half.slice(0, -1).reverse().map(swap)];
  };
  /** A section at height t, its rounding turned towards an end of the bar by `tilt` (-1 the notch's, 0 neither, 1 the other). */
  const section = (ribs: readonly Rib[], q: number, t: number, tilt: number): Vertex[] => ribs.map(({ u, v, nu, nv }) => ({
    p: at(u + q * nu, v + q * nv, t),
    n: add(scale(add(scale(p1, nu), scale(p2, nv)), Math.sqrt(1 - tilt * tilt)), scale(along, tilt)),
  }));

  const same = (a: Vertex, b: Vertex) => Math.hypot(...sub(a.p, b.p)) < 1e-9;
  const triangle = (a: Vertex, b: Vertex, c: Vertex) => {
    if (same(a, b) || same(b, c) || same(c, a)) return;
    const outwards = dot(cross(sub(b.p, a.p), sub(c.p, a.p)), add(add(a.n, b.n), c.n)) >= 0;
    out.indices.push(...(outwards ? [a, b, c] : [a, c, b]).map(({ p, n }) => out.vertex(p, n, -1)));
  };
  const strip = (a: readonly Vertex[], b: readonly Vertex[]) => {
    for (let i = 0; i + 1 < a.length; i++) {
      triangle(a[i], b[i], b[i + 1]);
      triangle(a[i], b[i + 1], a[i + 1]);
    }
  };
  const flat = (list: readonly Vertex[], n: Vec3): Vertex[] => list.map(({ p }) => ({ p, n }));
  const fan = (middle: Vec3, ring: readonly Vertex[], n: Vec3) => {
    const r = flat(ring, n);
    for (let i = 0; i + 1 < r.length; i++) triangle({ p: middle, n }, r[i], r[i + 1]);
  };

  // The lip, from its rounded end to the end of the notch, and the round notch behind it.
  const wall = notch + gap;
  const rings = [...steps(END).map((s) => {
    const a = (s * Math.PI) / 2;
    const [q, t] = [r * Math.sin(a), gap + r * (1 - Math.cos(a))];
    return { t, ribs: lip(q), q, tilt: -Math.cos(a) };
  }), { t: wall, ribs: lip(r), q: r, tilt: 0 }];
  const outside = rings.map(({ ribs, q, t, tilt }) => section(ribs, q, t, tilt));
  // Points of the round side lie behind those of the first section, so that the flat end between the two is made of narrow strips.
  const angle = ({ p }: Vertex) => Math.atan2(dot(p, p2), dot(p, p1));
  const spread = outside[0].map((v) => (angle(v) - angle(outside[0][0])) / (angle(outside[0][outside[0].length - 1]) - angle(outside[0][0])));
  const round = outside.map((ring, k): Vertex[] => {
    const [from, to] = [angle(ring[0]), angle(ring[ring.length - 1])];
    return spread.map((s) => {
      const a = from + s * (to - from);
      return { p: at(reach * Math.cos(a), reach * Math.sin(a), rings[k].t), n: scale(add(scale(p1, Math.cos(a)), scale(p2, Math.sin(a))), -1) };
    });
  });
  for (let k = 0; k + 1 < rings.length; k++) {
    strip(outside[k], outside[k + 1]);
    strip(round[k], round[k + 1]);
  }
  const back = scale(along, -1);
  strip(flat(outside[0], back), flat(round[0], back));

  // The rest is a whole bar. Its sections go on round the three inner corners.
  const over = lip(r);
  const start = Math.atan2(over[0].nv, -over[0].nu);
  const up = steps(INNER).map((s) => turn(lo, hi, s * start));
  const under: Rib[] = [
    ...up.map(swap).reverse(),
    ...steps(2 * OUTER).map((s): Rib => ({ u: lo, v: lo, nu: -Math.sin((s * Math.PI) / 2), nv: -Math.cos((s * Math.PI) / 2) })),
    ...up,
  ];
  const all = [...over, ...under.slice(1)];
  const last = [...steps(END).map((s) => {
    const a = (s * Math.PI) / 2;
    return section(all, r * Math.cos(a), length - gap - r + r * Math.sin(a), Math.sin(a));
  })];
  strip(section(all, r, wall, 0), last[0]);
  for (let k = 0; k + 1 < last.length; k++) strip(last[k], last[k + 1]);
  const mid = (lo + hi) / 2;
  fan(at(mid, mid, length - gap), last[last.length - 1], along);
  // The end of the notch.
  const low = section(under, r, wall, 0);
  fan(at(lo + 0.2, lo + 0.2, wall), [...round[round.length - 1], ...low.slice(1)], back);
}
