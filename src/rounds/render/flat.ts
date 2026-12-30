/** Flat pieces with a sticker each, and the frame of white acrylic with its screws they lie in. */
import * as THREE from 'three';
import type { Vec3 } from '../../puzzle/vec';
import { type P2, type Tile, lay } from '../puzzles/flat';
import { type Frame, rim } from '../puzzles/frames';
import { type BuiltPart, MeshBuilder, reach, softMax } from './mesh';

/** Heights: the middle of the puzzle's thickness is at 0. */
const TOP = 0.09;
const FLOOR = -0.09;
const PLATE = 0.115;
/** How far a sticker is above the piece it is on, and how far its edge is from the cut. */
const STICKER = 0.006;
export const BORDER = 0.037;

export type Height = (p: P2) => number;

/** Directions in which the outline is looked for: more of them near the corners. */
export function rays({ middle, corners }: Tile, per: number): number[] {
  const angles = corners.map(([x, y]) => Math.atan2(y - middle[1], x - middle[0])).sort((a, b) => a - b);
  return angles.flatMap((a, i) => {
    const b = i + 1 < angles.length ? angles[i + 1] : angles[0] + 2 * Math.PI;
    return Array.from({ length: per }, (_, k) => {
      const t = k / per;
      return a + (b - a) * (t - (0.8 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI));
    });
  });
}

/** The outline of a piece, moved inwards, its corners rounded off. */
export function inside(t: Tile, angles: readonly number[], inset: number, round: number): P2[] {
  const field = (x: number, y: number) => softMax(t.walls.map(({ c, side, r = 1 }) => (r - Math.hypot(x - c[0], y - c[1])) * side), round) + inset;
  return angles.map((a): P2 => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = reach((q) => field(t.middle[0] + q * c, t.middle[1] + q * s), 1, 0.012);
    return [t.middle[0] + r * c, t.middle[1] + r * s];
  });
}

/** One piece: black walls and a black edge round its sticker. `both`: the same again on the underside. */
export function flatPiece(t: Tile, top: Height, foot: Height, both = false): BuiltPart {
  const out = new MeshBuilder();
  const angles = rays(t, 10);
  const small = Math.min(...t.corners.map(([x, y]) => Math.hypot(x - t.middle[0], y - t.middle[1])));
  const round = Math.min(0.02, small * 0.2);
  const ring = (at: readonly P2[], h: Height, lift = 0): Vec3[] => at.map((p) => lay(p, h(p) + lift));
  const toMiddle = (at: readonly P2[], s: number): P2[] => at.map(([x, y]) => [t.middle[0] + s * (x - t.middle[0]), t.middle[1] + s * (y - t.middle[1])]);
  const wall = inside(t, angles, 0.006, round * 0.5);
  const bevel = inside(t, angles, 0.012, round * 0.6);
  const flat = inside(t, angles, 0.02, round * 0.7);
  const side = (h: Height, sign: 1 | -1) => {
    const up: Height = (p) => sign * h(p);
    const flip = sign < 0;
    out.skin([ring(wall, () => 0), ring(wall, up, -0.02 * sign)], -1, { flip });
    out.skin([ring(wall, up, -0.02 * sign), ring(bevel, up, -0.006 * sign), ring(flat, up)], -1, { flip });
    const border = Math.min(BORDER, small * 0.26);
    const edge = t.color < 0 ? null : inside(t, angles, border, round);
    out.skin([ring(flat, up), ...(edge ? [ring(edge, up)] : []), ring(toMiddle(edge ?? flat, 0.5), up), ring([t.middle], up)], -1, { flip });
    if (edge) {
      const inner = inside(t, angles, border + 0.006, round);
      out.skin([ring(edge, up), ring(edge, up, sign * STICKER * 0.6), ring(inner, up, sign * STICKER), ...[0.75, 0.5, 0.25].map((s) => ring(toMiddle(inner, s), up, sign * STICKER)), ring([t.middle], up, sign * STICKER)], t.color, { flip });
    }
    for (const { at, color } of t.marks ?? []) {
      const m: P2 = [at.reduce((s, p) => s + p[0], 0) / at.length, at.reduce((s, p) => s + p[1], 0) / at.length];
      // Rounded corners: each cut off by a small curve.
      const curve = at.flatMap((p, i) => {
        const [a, b] = [at[(i + at.length - 1) % at.length], at[(i + 1) % at.length]];
        const near = (q: P2, s: number): P2 => [p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])];
        const [u, v] = [near(a, 0.17), near(b, 0.17)];
        return [0, 0.25, 0.5, 0.75, 1].map((s): P2 => [(1 - s) ** 2 * u[0] + 2 * s * (1 - s) * p[0] + s * s * v[0], (1 - s) ** 2 * u[1] + 2 * s * (1 - s) * p[1] + s * s * v[1]]);
      }).sort((p, q) => Math.atan2(p[1] - m[1], p[0] - m[0]) - Math.atan2(q[1] - m[1], q[0] - m[0]));
      out.skin([ring(curve, up), ring(curve, up, sign * STICKER), ring([m], up, sign * STICKER)], color, { flip });
    }
  };
  side(top, 1);
  if (both) side(top, -1);
  else {
    out.skin([ring(wall, foot), ring(wall, () => 0)], -1);
    out.skin([ring(wall, foot), ring([t.middle], foot)], -1, { flip: true });
  }
  return out.done();
}

/** A closed line moved inwards by `by` along its normals. */
export function shrink(line: readonly P2[], by: number): P2[] {
  const n = line.length;
  return line.map((p, i): P2 => {
    const [a, b] = [line[(i + n - 1) % n], line[(i + 1) % n]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] - (by * dy) / l, p[1] + (by * dx) / l];
  });
}
/** The same line, its points evenly spaced and running anticlockwise. */
export function even(line: readonly P2[], step: number): P2[] {
  const area = line.reduce((s, p, i) => s + p[0] * line[(i + 1) % line.length][1] - p[1] * line[(i + 1) % line.length][0], 0);
  const way = area > 0 ? line : [...line].reverse();
  const out: P2[] = [];
  let carry = 0;
  way.forEach((p, i) => {
    const q = way[(i + 1) % way.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (; carry < l - 1e-9; carry += step) out.push([p[0] + ((q[0] - p[0]) * carry) / l, p[1] + ((q[1] - p[1]) * carry) / l]);
    carry -= l;
  });
  return out;
}

/** The plate with its hole, the floor below the pieces and the screws. `paint`: numbers of the colours of acrylic, screws and their holes. */
export function plate(frame: Frame, circles: readonly P2[], paint: { readonly acrylic: number; readonly screw: number; readonly dark: number }): BuiltPart {
  const out = new MeshBuilder();
  const { acrylic, screw, dark } = paint;
  const outer = even(frame.outline, 0.05);
  const hole = rim(circles, 1.012, 0.05).map(({ p }) => p);
  const bottom = -PLATE;
  const ring = (at: readonly P2[], h: number): Vec3[] => at.map((p) => lay(p, h));
  const bevel = 0.016;
  const top = shrink(outer, bevel);
  const wide = shrink(hole, -0.008);
  const level = (contour: readonly P2[], holes: readonly (readonly P2[])[], h: number, flip: boolean) => {
    const v = (p: P2) => new THREE.Vector2(p[0], p[1]);
    const faces = THREE.ShapeUtils.triangulateShape(contour.map(v), holes.map((q) => q.map(v)));
    out.add([...contour, ...holes.flat()].map((p) => lay(p, h)), faces.flat(), acrylic, flip);
  };
  level(top, [[...wide].reverse()], PLATE, false);
  level(shrink(outer, bevel), [], bottom, true);
  out.skin([ring(top, bottom), ring(outer, bottom + bevel)], acrylic);
  // Two sheets of acrylic, one on the other: a fine line runs round between them.
  out.skin([ring(outer, bottom + bevel), ring(outer, -0.006)], acrylic);
  out.skin([ring(outer, -0.006), ring(shrink(outer, 0.008), 0), ring(outer, 0.006)], acrylic);
  out.skin([ring(outer, 0.006), ring(outer, PLATE - bevel)], acrylic);
  out.skin([ring(outer, PLATE - bevel), ring(shrink(outer, bevel * 0.35), PLATE - bevel * 0.35), ring(top, PLATE)], acrylic);
  out.skin([ring(wide, PLATE), ring(hole, PLATE - 0.01), ring(hole, FLOOR - 0.002)], acrylic);
  out.add(hole.map((p) => lay(p, FLOOR - 0.002)), THREE.ShapeUtils.triangulateShape(hole.map((p) => new THREE.Vector2(p[0], p[1])), []).flat(), dark);
  const r = frame.head;
  const circle = (c: P2, q: number, h: number): Vec3[] => Array.from({ length: 20 }, (_, i): Vec3 => lay([c[0] + q * Math.cos((2 * Math.PI * i) / 20), c[1] + q * Math.sin((2 * Math.PI * i) / 20)], h));
  for (const c of frame.screws) {
    const rings = frame.brass ? [[1, 0], [1, 0.035], [0.96, 0.045], [0, 0.085]] : [[1, 0], [0.97, 0.018], [0.85, 0.034], [0.6, 0.044], [0.45, 0.046]];
    out.skin(rings.map(([q, h]) => (q ? circle(c, q * r, PLATE + h) : [lay(c, PLATE + h)])), screw);
    if (!frame.brass) out.skin([circle(c, 0.45 * r, PLATE + 0.046), circle(c, 0.42 * r, PLATE + 0.02), [lay(c, PLATE + 0.02)]], dark);
  }
  return out.done();
}

export const FLAT_TOP: Height = () => TOP;
export const FLAT_FOOT: Height = () => FLOOR;
