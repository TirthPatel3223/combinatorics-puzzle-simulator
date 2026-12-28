/** Pieces of flat puzzles, bounded by arcs of circles. Lengths are in radii of a turning circle; x to the right, y up on the puzzle, seen from above. */
import type { Vec3 } from '../../puzzle/vec';
import type { Part } from '../spec';
import type { Outline } from './petals.data';

export type P2 = readonly [x: number, y: number];
/** Outside a circle of radius 1 (1) or inside it (-1). */
export interface Wall {
  readonly c: P2;
  readonly side: number;
  /** Its radius, if not 1. */
  readonly r?: number;
}
/** A sticker on a piece that has several. */
export interface Mark {
  readonly at: readonly P2[];
  readonly color: number;
}
export interface Tile extends Part {
  readonly middle: P2;
  readonly walls: readonly Wall[];
  readonly corners: readonly P2[];
  /** Of its one sticker, -1 if it has `marks` instead. */
  readonly color: number;
  readonly marks?: readonly Mark[];
}

/** Colours of a frame, after those of the stickers: milky acrylic, screws (steel or brass), what is dark below. */
export const FRAME_INK = (brass = false): readonly string[] => ['#e9e7e0', brass ? '#b8903c' : '#b4b8bd', '#0e0f11'];

/** The puzzle lies on the table: its y points away from the viewer. */
export const lay = ([x, y]: P2, height = 0): Vec3 => [x, height, -y];
export const turned = ([x, y]: P2, degrees: number): P2 => {
  const a = (degrees * Math.PI) / 180;
  return [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
};
const angleOf = ([x, y]: P2) => Math.atan2(y, x);
const from = (p: P2, o: P2): P2 => [p[0] - o[0], p[1] - o[1]];

/** Corners in the order round the middle, with points on the arcs between them. */
export function around(middle: P2, walls: readonly Wall[], corners: readonly P2[], between: number): P2[] {
  const order = [...corners].sort((a, b) => angleOf(from(a, middle)) - angleOf(from(b, middle)));
  return order.flatMap((p, i) => {
    const q = order[(i + 1) % order.length];
    const off = (w: Wall, r: P2) => Math.abs(Math.hypot(...from(r, w.c)) - 1);
    const { c } = walls.reduce((a, b) => (off(b, p) + off(b, q) < off(a, p) + off(a, q) ? b : a));
    const a = angleOf(from(p, c));
    const way = ((((angleOf(from(q, c)) - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    return [p, ...Array.from({ length: between }, (_, k): P2 => {
      const t = a + (way * (k + 1)) / (between + 1);
      return [c[0] + Math.cos(t), c[1] + Math.sin(t)];
    })];
  });
}

/** A piece of a given shape, put in its place. */
export function tile(kind: string, shape: Outline, middle: P2, degrees: number, color: number, marks?: readonly Mark[]): Tile {
  const put = (p: P2): P2 => {
    const [x, y] = turned(p, degrees);
    return [x + middle[0], y + middle[1]];
  };
  const walls = shape.walls.map(([x, y, side]): Wall => ({ c: put([x, y]), side }));
  const corners = shape.corners.map(([x, y]) => put([x, y]));
  return { kind, center: lay(middle), middle, walls, corners, color, marks, outline: around(middle, walls, corners, 5).map((p) => lay(p)) };
}
