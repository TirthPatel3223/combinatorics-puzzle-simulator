/** Puzzles whose pieces are boxes of a grid: cubies, blocks of them, and cubies held together by tiles. */

import type { Vec3 } from '../puzzle/vec';
import { CUT, type P2, type Plane2, type Poly, box } from './geom';
import type { Art, Grip, Half, LookFrom, Piece, Tile } from './spec';

export type FaceId = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';
/** Colours are listed in this order. */
export const FACES: readonly FaceId[] = ['U', 'R', 'F', 'D', 'L', 'B'];
export const NORMAL: Readonly<Record<FaceId, Vec3>> = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
export const FACE_NAME: Readonly<Record<FaceId, string>> = { U: 'top', R: 'right', F: 'front', D: 'bottom', L: 'left', B: 'back' };
/** Seen from outside: to the right, and up. */
export const RIGHT: Readonly<Record<FaceId, Vec3>> = { U: [1, 0, 0], R: [0, 0, -1], F: [1, 0, 0], D: [1, 0, 0], L: [0, 0, 1], B: [-1, 0, 0] };
export const UP: Readonly<Record<FaceId, Vec3>> = { U: [0, 0, -1], R: [0, 1, 0], F: [0, 1, 0], D: [0, 0, 1], L: [0, 1, 0], B: [0, 1, 0] };

export type Cell = readonly [number, number, number];
const id = (c: Cell) => c.join();

/** The cell at a row and column of a face as seen from outside, the first row on top. */
export function cellAt(f: FaceId, row: number, col: number, [nx, ny, nz]: Cell): Cell {
  switch (f) {
    case 'U': return [col, ny - 1, row];
    case 'D': return [col, 0, nz - 1 - row];
    case 'F': return [col, ny - 1 - row, nz - 1];
    case 'B': return [nx - 1 - col, ny - 1 - row, 0];
    case 'R': return [nx - 1, ny - 1 - row, nz - 1 - col];
    default: return [0, ny - 1 - row, col];
  }
}

export interface GridOptions {
  /** Where the planes of the grid lie on each axis. */
  readonly at: readonly [readonly number[], readonly number[], readonly number[]];
  /**
   * Tiles as rows of letters per face, seen from outside, top row first (U: back row first, D: front row first). Equal letters are
   * one tile and hold their cubies together; a dot is a tile of its own.
   */
  readonly tiles?: Partial<Readonly<Record<FaceId, string>>>;
  /** Solid blocks, from cell to cell. */
  readonly blocks?: readonly (readonly [Cell, Cell])[];
  /** Cubies held together out of sight. */
  readonly glue?: readonly (readonly Cell[])[];
  /** Cells that are not there. */
  readonly without?: (c: Cell) => boolean;
  /** Colour of a facelet; by default the number of its face. */
  readonly color?: (f: FaceId, c: Cell) => number;
  readonly kind?: (cells: readonly Cell[]) => string;
  /**
   * Draw every piece as one solid, without lines between its cubies, and with one sticker on each side. Only the drawing changes:
   * the cells stay as they are for the cuts.
   */
  readonly whole?: boolean;
}

export interface GridPiece extends Piece {
  readonly own: readonly Cell[];
}

/**
 * The largest boxes that fit into some cells. Each of them shrunk and rounded alike, they overlap to exactly the shape of all the
 * cells shrunk and rounded: edges inside one box are covered by another.
 */
export function largestBoxes(cells: readonly Cell[]): (readonly [Cell, Cell])[] {
  const has = new Set(cells.map(id));
  const full = (a: Cell, b: Cell) => {
    for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) if (!has.has(id([i, j, k]))) return false;
    return true;
  };
  const all = cells.flatMap((a) => cells.filter((b) => a.every((x, i) => x <= b[i]) && full(a, b)).map((b) => [a, b] as const));
  return all.filter((p) => !all.some((q) => q !== p && within(p[0], q) && within(p[1], q)));
}
const within = (c: Cell, [a, b]: readonly [Cell, Cell]) => c.every((x, i) => x >= a[i] && x <= b[i]);

/** Cells that hang together side by side. */
function patches(cells: readonly Cell[]): Cell[][] {
  const left = new Map(cells.map((c) => [id(c), c]));
  const out: Cell[][] = [];
  for (const c of cells) {
    if (!left.delete(id(c))) continue;
    const own = [c];
    for (const p of own) for (const f of FACES) {
      const q = left.get(id(p.map((x, a) => x + NORMAL[f][a]) as unknown as Cell));
      if (q && left.delete(id(q))) own.push(q);
    }
    out.push(own);
  }
  return out;
}

export function gridPieces(o: GridOptions): GridPiece[] {
  const n: Cell = [o.at[0].length - 1, o.at[1].length - 1, o.at[2].length - 1];
  const parent = new Map<string, string>();
  const find = (a: string): string => {
    const p = parent.get(a)!;
    return p === a ? a : find(p);
  };
  const cells: Cell[] = [];
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) if (!o.without?.([i, j, k])) cells.push([i, j, k]);
  for (const c of cells) parent.set(id(c), id(c));
  const has = (c: Cell) => parent.has(id(c));
  const join = (a: Cell, b: Cell) => parent.set(find(id(b)), find(id(a)));

  const blockOf = new Map<string, readonly [Cell, Cell]>();
  for (const b of o.blocks ?? []) for (const c of cells) if (c.every((x, a) => x >= b[0][a] && x <= b[1][a])) {
    blockOf.set(id(c), b);
    join(b[0], c);
  }
  for (const g of o.glue ?? []) for (const c of g) join(g[0], c);

  /** Tiles: the facelets of each. */
  const tiles: { readonly f: FaceId; readonly cells: Cell[] }[] = [];
  const taken = new Set<string>();
  for (const f of FACES) {
    const map = o.tiles?.[f]?.trim().split(/\s+/);
    if (!map) continue;
    const letters = new Map<string, Cell[]>();
    map.forEach((r, row) => [...r].forEach((ch, col) => {
      if (ch === '.') return;
      const c = cellAt(f, row, col, n);
      letters.set(ch, [...(letters.get(ch) ?? []), c]);
      taken.add(f + id(c));
    }));
    for (const own of letters.values()) {
      own.forEach((c) => join(own[0], c));
      tiles.push({ f, cells: own });
    }
  }
  const seen = new Set<string>();
  for (const c of cells) {
    const b = blockOf.get(id(c));
    for (const f of FACES) {
      const next = c.map((x, a) => x + NORMAL[f][a]) as unknown as Cell;
      if (has(next) || taken.has(f + id(c))) continue;
      if (!b) tiles.push({ f, cells: [c] });
      else if (!seen.has(f + id(b[0]))) {
        seen.add(f + id(b[0]));
        const a = NORMAL[f].findIndex((x) => x !== 0);
        tiles.push({ f, cells: cells.filter((d) => blockOf.get(id(d)) === b && d[a] === c[a]) });
      }
    }
  }

  const lo = (c: Cell) => c.map((x, a) => o.at[a][x]) as unknown as Vec3;
  const hi = (c: Cell) => c.map((x, a) => o.at[a][x + 1]) as unknown as Vec3;
  const paint = (f: FaceId, c: Cell) => o.color?.(f, c) ?? FACES.indexOf(f);
  const groups = new Map<string, Cell[]>();
  for (const c of cells) groups.set(find(id(c)), [...(groups.get(find(id(c))) ?? []), c]);
  const open = (f: FaceId, c: Cell) => !has(c.map((x, a) => x + NORMAL[f][a]) as unknown as Cell);
  /** Hidden cubies between the ends of a visible piece can never leave it, so they are drawn as a part of it. */
  const filling = new Map<readonly Cell[], Cell[]>();
  const absorbed = new Set<readonly Cell[]>();
  if (o.whole) {
    const [seen, hidden] = [true, false].map((v) => [...groups.values()].filter((own) => own.some((c) => FACES.some((f) => open(f, c))) === v));
    for (const h of hidden) {
      const host = seen.find((own) => {
        const end = (pick: (...x: number[]) => number) => [0, 1, 2].map((a) => pick(...own.map((c) => c[a]))) as unknown as Cell;
        const span = [end(Math.min), end(Math.max)] as const;
        return h.every((c) => within(c, span));
      });
      if (!host) continue;
      absorbed.add(h);
      filling.set(host, [...(filling.get(host) ?? []), ...h]);
    }
  }
  const wholeOf = (own: readonly Cell[]): Pick<Piece, 'body' | 'tiles'> => ({
    body: absorbed.has(own) ? [] : largestBoxes([...own, ...(filling.get(own) ?? [])]).map(([a, b]) => box(lo(a), hi(b), (['R', 'L', 'U', 'D', 'F', 'B'] as const).map((f) => {
      const end = NORMAL[f][0] + NORMAL[f][1] + NORMAL[f][2] > 0 ? b : a;
      return open(f, end) ? paint(f, end) : CUT;
    }))),
    tiles: FACES.flatMap((f) => {
      const shown = own.filter((c) => open(f, c));
      return [...new Set(shown.map((c) => paint(f, c)))].flatMap((color) => patches(shown.filter((c) => paint(f, c) === color)).map((patch): Tile => {
        const [first, ...rest] = largestBoxes(patch).map(([a, b]) => tileOn(f, [[lo(a), hi(b)]], color));
        return rest.length ? { ...first, more: rest.map((t) => t.outline) } : first;
      }));
    }),
  });
  return [...groups.values()].map((own): GridPiece => {
    const done = new Set<readonly [Cell, Cell]>();
    const polys: Poly[] = [];
    for (const c of own) {
      const b = blockOf.get(id(c));
      if (b && done.has(b)) continue;
      if (b) done.add(b);
      const [from, to] = b ?? [c, c];
      const tags = (['R', 'L', 'U', 'D', 'F', 'B'] as const).map((f) => {
        const end = (NORMAL[f][0] + NORMAL[f][1] + NORMAL[f][2] > 0 ? to : from).map((x, a) => x + NORMAL[f][a]) as unknown as Cell;
        return has(end) ? CUT : paint(f, from);
      });
      polys.push(box(lo(from), hi(to), tags));
    }
    const mine = new Set(own.map(id));
    const flat = tiles.filter((t) => mine.has(id(t.cells[0]))).map((t): Tile => tileOn(t.f, t.cells.map((c) => [lo(c), hi(c)] as const), paint(t.f, t.cells[0])));
    return { kind: o.kind?.(own) ?? kindOf(flat.length), cells: polys, tiles: flat, hidden: !flat.length, own, ...(o.whole && wholeOf(own)) };
  });
}

const kindOf = (n: number) => ['inside', 'centre', 'edge', 'corner'][Math.min(n, 3)];

/** The tile that covers the given boxes on one side. */
export function tileOn(f: FaceId, boxes: readonly (readonly [Vec3, Vec3])[], color: number): Tile {
  const plane = planeOf(f, 0);
  const n = NORMAL[f];
  const pts = boxes.flatMap(([a, b]) => [a, b]);
  const along = (v: Vec3) => pts.map((p) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2]);
  const [xs, ys, h] = [along(plane.u), along(plane.v), Math.max(...along(n))];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { plane: planeOf(f, h), outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color };
}

/** The plane of a face at a distance from the centre, right and up as seen from outside. */
export const planeOf = (f: FaceId, h: number): Plane2 => ({ o: NORMAL[f].map((x) => x * h) as unknown as Vec3, u: RIGHT[f], v: UP[f] });

export const even = (n: number, size = 1): number[] => Array.from({ length: n + 1 }, (_, i) => (i - n / 2) * size);

const ORDER: readonly FaceId[] = ['R', 'L', 'U', 'D', 'F', 'B'];

/** Everything beyond a plane. */
export const beyond = (f: FaceId, d: number): Half => [NORMAL[f], d];

/** Face turns of a cube whose outer cuts lie at `d`. */
export const faceGrips = (d: number, degrees = 90): Grip[] =>
  ORDER.map((f) => ({ name: f, label: `${FACE_NAME[f]} face`, group: 'Faces', axis: NORMAL[f], degrees, region: [beyond(f, d)] }));

/** All the turns of an n-layer cube with cubies of size 1: faces, inner layers, and two layers together. */
export function cubeGrips(n: number): Grip[] {
  const grips = faceGrips(n / 2 - 1);
  if (n < 4) return grips;
  const layer = (f: FaceId, d: number): Half[] => [beyond(f, d), [NORMAL[f].map((x) => -x) as unknown as Vec3, -d - 1]];
  for (const f of ORDER) grips.push({ name: `2${f}`, label: `second layer from the ${FACE_NAME[f]}`, group: 'Inner layers', axis: NORMAL[f], degrees: 90, region: layer(f, n / 2 - 2) });
  if (n === 5) for (const [name, f] of [['M', 'L'], ['E', 'D'], ['S', 'F']] as const) grips.push({ name, label: 'middle layer', group: 'Middle layers', axis: NORMAL[f], degrees: 90, region: layer(f, -0.5) });
  for (const f of ORDER) grips.push({ name: `${f}w`, label: `two ${FACE_NAME[f]} layers`, group: 'Two layers at once', axis: NORMAL[f], degrees: 90, region: [beyond(f, n / 2 - 2)], rank: -1 });
  return grips;
}

export const CUBE_VIEWS: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>> = {
  corner: { dir: [1, 0.78, 1], up: [0, 1, 0] },
  face: { dir: [0, 0, 1], up: [0, 1, 0] },
  edge: { dir: [0, 1, 1], up: [0, 1, -1] },
};

/** A shape drawn on a face, in that face's own right and up, about a point of it. */
export function drawn(f: FaceId, h: number, [x, y]: P2, outline: readonly P2[], color: number, layer = 0, holes?: readonly (readonly P2[])[]): Art {
  const at = (p: P2): P2 => [p[0] + x, p[1] + y];
  return { plane: planeOf(f, h), outline: outline.map(at), holes: holes?.map((q) => q.map(at)), color, layer };
}
