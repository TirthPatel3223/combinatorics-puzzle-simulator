/** The threaded pieces of the Screw-Enigma and their frame. */
import type { Vec3 } from '../../puzzle/vec';
import { type P2, lay, turned } from '../puzzles/flat';
import { CLIMB, FACES, HALF, MM, OUTER, SCREW, SCREW_DISCS, type ScrewTile } from '../puzzles/screw';
import { inside, rays } from './flat';
import { type BuiltPart, MeshBuilder } from './mesh';
import { union } from './rings';

const D = Math.PI / 180;
/** Half the depth of the thread and half the gap between two walls. */
const DEPTH = 0.55 * MM;
const PLAY = 0.14 * MM;
/** Ridges lie flat for this much of the way to the next groove. */
const FLAT = 0.12;
/** How thick a sticker is, and the plastic left beside it. */
const STICKER = 0.35 * MM;
const BORDER = 1.45 * MM;
const BEVEL = 0.6 * MM;

/** The thread of the circle round `c` at a height: 1 on a ridge of what is inside, -1 in a groove. `at`: degrees round `c`. Its ridges climb a step in 60°. */
const phase = (at: number) => HALF + (CLIMB * at) / 60;
function thread(at: number, h: number): number {
  const u = (((h - phase(at)) / CLIMB) % 1 + 1) % 1;
  const t = 2 * Math.min(u, 1 - u);
  return 1 - 2 * Math.min(1, Math.max(0, (t - FLAT) / (1 - 2 * FLAT)));
}

/** A wall along the circle round `c`, from one angle to another, between two heights. */
function wall(out: MeshBuilder, c: P2, from: number, to: number, side: number, [low, high]: readonly [number, number], flip = false): void {
  const n = Math.max(6, Math.ceil(Math.abs(to - from) / 4.5));
  const angles = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  const ends = angles.map((a) => Math.min(1, Math.min(Math.abs(a - from), Math.abs(a - to)) / 4));
  const shapes = [FLAT / 2, 0.5 - FLAT / 2, 0.5 + FLAT / 2, 1 - FLAT / 2];
  const phases = angles.map(phase);
  const first = Math.floor((low - Math.max(...phases)) / CLIMB) - 1;
  const last = Math.ceil((high - Math.min(...phases)) / CLIMB) + 1;
  const rings: Vec3[][] = [];
  for (let k = first; k <= last; k++) {
    for (const s of shapes) {
      const heights = phases.map((p) => Math.min(high, Math.max(low, p + CLIMB * (k + s))));
      if (heights.every((h) => h === low || h === high) && rings.length && heights.every((h, i) => h === rings[rings.length - 1][i][1])) continue;
      rings.push(angles.map((a, i) => {
        // Towards its ends and at the rims a ridge runs out.
        const run = Math.min(ends[i], (heights[i] - low) / (0.8 * MM), (high - heights[i]) / (0.8 * MM));
        const w = side < 0 ? -1 + run * (thread(a, heights[i]) + 1) : 1 + run * (thread(a, heights[i]) - 1);
        const r = 1 + DEPTH * w + side * PLAY;
        const [x, y] = turned([r, 0], a);
        return lay([c[0] + x, c[1] + y], heights[i]);
      }));
    }
  }
  out.skin(rings, -1, { open: true, flip });
}

const angleOf = (p: P2, c: P2) => Math.atan2(p[1] - c[1], p[0] - c[0]) / D;
const ringAt = (at: readonly P2[], h: number): Vec3[] => at.map((p) => lay(p, h));

function piece(t: ScrewTile): BuiltPart {
  const out = new MeshBuilder();
  const angles = rays(t, 12);
  // A plain body behind the thread closes the corners.
  const deep = DEPTH + PLAY;
  const body = inside(t, angles, deep + 0.0008, 0.01);
  const rim = inside(t, angles, deep + BEVEL, 0.015);
  out.skin([[lay(t.middle, t.foot)], ringAt(rim, t.foot), ringAt(body, t.foot + BEVEL), ringAt(body, HALF - BEVEL), ringAt(rim, HALF), [lay(t.middle, HALF)]], -1);
  const order = [...t.corners].sort((a, b) => angleOf(a, t.middle) - angleOf(b, t.middle));
  order.forEach((p, i) => {
    const q = order[(i + 1) % order.length];
    const off = ({ c, r = 1 }: (typeof t.walls)[number]) => Math.abs(Math.hypot(p[0] - c[0], p[1] - c[1]) - r) + Math.abs(Math.hypot(q[0] - c[0], q[1] - c[1]) - r);
    const w = t.walls.reduce((a, b) => (off(b) < off(a) ? b : a));
    const a = angleOf(p, w.c);
    wall(out, w.c, a, a + ((((angleOf(q, w.c) - a + 180) % 360) + 360) % 360) - 180, w.side, [t.foot + BEVEL, HALF - BEVEL]);
  });
  for (const { middle, walls, color } of t.patches) {
    const patch = { ...t, middle, walls };
    const all = Array.from({ length: 72 }, (_, i) => (2 * Math.PI * i) / 72);
    const edge = inside(patch, all, BORDER, 0.03);
    const top = inside(patch, all, BORDER + 0.15 * MM, 0.03);
    out.skin([ringAt(edge, HALF - 0.1 * MM), ringAt(edge, HALF + STICKER - 0.12 * MM), ringAt(top, HALF + STICKER), [lay(middle, HALF + STICKER)]], color);
  }
  return out.done();
}

function frame(): BuiltPart {
  const out = new MeshBuilder();
  const at = (more: number, h: number) => ringAt(union(SCREW_DISCS, more, 1080), h);
  const wide = OUTER - 1;
  const lip = DEPTH + PLAY;
  for (const s of [1, -1]) out.skin([at(lip, s * (HALF - 0.8 * MM)), at(lip + BEVEL, s * HALF), at(wide - 1.6 * MM, s * HALF), at(wide - 1.2 * MM, s * (HALF - 0.1 * MM)), at(wide, s * (HALF - 1.6 * MM)), at(wide, 0)], -1, { flip: s > 0 });
  // The other circle's rim is crossed at 45°.
  wall(out, SCREW_DISCS[0].at, 45, 315, 1, [0.8 * MM - HALF, HALF - 0.8 * MM], true);
  wall(out, SCREW_DISCS[1].at, -135, 135, 1, [0.8 * MM - HALF, HALF - 0.8 * MM], true);

  const [near, far] = [1 + 1.6 * MM, OUTER - 2.5 * MM];
  /** From `a` to `b` degrees round a circle, 1.5 mm short of the line that parts it from the next; `open` ends go on to x = 0. */
  const arc = (c: P2, r: number, a: number, b: number, openA: boolean, openB: boolean): P2[] => {
    const short = Math.asin((1.5 * MM) / r) / D;
    const seam = Math.acos(Math.abs(c[0]) / r) / D;
    const end = (v: number) => (c[0] < 0 ? Math.sign(v) * seam : v > 0 ? 180 - seam : seam - 180);
    const [from, to] = [openA ? end(a) : a + short, openB ? end(b) : b - short];
    return Array.from({ length: 25 }, (_, i): P2 => {
      const [x, y] = turned([r, 0], from + ((to - from) * i) / 24);
      return [c[0] + x, c[1] + y];
    });
  };
  const strip = (inner: readonly P2[], outer: readonly P2[], color: number) => {
    const line = (k: number): P2[] => inner.map((p, i) => {
      const e = Math.min(1, Math.min(i, inner.length - 1 - i) === 0 ? 0.86 : 1);
      const t = 0.5 + (k - 0.5) * e;
      return [p[0] + t * (outer[i][0] - p[0]), p[1] + t * (outer[i][1] - p[1])];
    });
    const [a, b] = [line(0), line(1)];
    const around = [...b, ...[...a].reverse()];
    const [low, high] = [HALF - 0.1 * MM, HALF + STICKER];
    out.skin([ringAt(around, low), ringAt(around, high)], color);
    out.skin([ringAt(b, high), ringAt(line(0.5), high), ringAt(a, high)], color, { open: true });
  };
  const colorAt = (c: P2, degrees: number) => {
    const [x, y] = turned([Math.SQRT2, 0], degrees);
    return FACES.find((f) => Math.hypot(f.at[0] - c[0] - x, f.at[1] - c[1] - y) < 1e-3)!.color;
  };
  const [l, r] = SCREW_DISCS.map((d) => d.at);
  for (const k of [120, 180, 240]) strip(arc(l, near, k - 30, k + 30, false, false), arc(l, far, k - 30, k + 30, false, false), colorAt(l, k));
  for (const k of [-60, 0, 60]) strip(arc(r, near, k - 30, k + 30, false, false), arc(r, far, k - 30, k + 30, false, false), colorAt(r, k));
  // Two run round the notch from one circle to the other.
  const both = (rad: number, up: boolean) => (up ? [...arc(r, rad, 90, 180, false, true), ...arc(l, rad, 45, 90, true, false).slice(1)] : [...arc(l, rad, -90, -45, false, true), ...arc(r, rad, -180, -90, true, false).slice(1)]);
  strip(both(near, true), both(far, true), colorAt(l, 60));
  strip(both(near, false), both(far, false), colorAt(l, 300));
  return out.done();
}

export const buildScrew = (): BuiltPart[] => [...SCREW.map(piece), frame()];
