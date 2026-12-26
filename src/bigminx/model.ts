import { FACES, FACE_COUNT, GROUP, adjacent } from '../petaminx/geometry';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, cross, dot, mat3Vec, scale, sub } from '../puzzle/vec';
import type { BigminxId } from './ids';
import { BIGMINX_SPECS, type BigminxSpec, DOME_POWER, LOOK } from './specs';

/**
 * Pieces of a Megaminx with n cuts per face. All tiles are worked out on one face, U, laid flat: 5n lines cut its
 * pentagon into 5n^2 + 5n + 1 tiles. One fifth of them, turned by the 60 rotations, gives every tile of the puzzle;
 * tiles whose cells coincide belong to one piece (an edge has two, a corner three).
 */

/** Dihedral: neighbouring normals have this cosine and sine. */
const COS = 1 / Math.sqrt(5);
const SIN = 2 * COS;
/** Inradius of a face. */
export const R0 = (Math.sqrt(5) - 1) / 2;
const N = FACES[0].n;
/** The five faces round U, in order round it. */
export const AROUND: readonly number[] = FACES.map((_, i) => i).filter((i) => adjacent(0, i)).sort((a, b) => Math.atan2(FACES[a].n[0], FACES[a].n[2]) - Math.atan2(FACES[b].n[0], FACES[b].n[2]));
const E: readonly Vec3[] = AROUND.map((g) => scale(sub(FACES[g].n, scale(N, COS)), 1 / SIN));
const U = E[0];
const V = cross(N, U);
type P2 = [number, number];
/** Directions from the middle of the face to its five sides, laid flat. */
const E2: readonly P2[] = E.map((e) => [dot(e, U), dot(e, V)]);
const along = (i: number, p: P2) => E2[i][0] * p[0] + E2[i][1] * p[1];

/** Height of the domed face over the flat face: 1 along its (blunted) sides, 1 + bulge in the middle. */
export const domed = (bulge: number) => (p: P2): number => {
  const k = -DOME_POWER;
  const sum = E2.reduce((s, _, i) => s + Math.max(1e-9, 1 - along(i, p) / (R0 * (1 - LOOK.edge))) ** k, 0);
  return 1 + bulge * (sum / 5) ** (1 / k);
};
/** How far a point lies in from the puzzle's nearest edge. */
export const fromEdge = (p: P2): number => R0 - Math.max(...E2.map((_, i) => along(i, p)));

/** One side of a tile: it runs along cut `cut` of the neighbour `i`, or along the puzzle's edge (-1). `up`: the tile lies nearer the neighbour. */
interface Side {
  readonly i: number;
  readonly cut: number;
  readonly up: boolean;
}
export interface Tile {
  /** Row towards each of the five neighbours: 0 along the edge, n beyond the last cut. */
  readonly rows: readonly number[];
  /** Sides, anticlockwise seen from outside; corner j lies between sides j - 1 and j. */
  readonly sides: readonly Side[];
  readonly flat: readonly P2[];
}

/** Cuts the flat face along every line. */
export function tilesOf(cuts: readonly number[]): Tile[] {
  const corner = (i: number): P2 => {
    const s = R0 / Math.cos(Math.PI / 5);
    const m: P2 = [E2[i][0] + E2[(i + 4) % 5][0], E2[i][1] + E2[(i + 4) % 5][1]];
    const l = Math.hypot(...m);
    return [(m[0] * s) / l, (m[1] * s) / l];
  };
  // The neighbours go round anticlockwise when their angles grow.
  const order = [0, 1, 2, 3, 4];
  if (Math.atan2(E2[1][1], E2[1][0]) < 0) order.reverse();
  let cells: Tile[] = [{ rows: [0, 0, 0, 0, 0], sides: order.map((i) => ({ i, cut: -1, up: false })), flat: order.map((i, j) => (order[0] === 0 ? corner(i) : corner(order[(j + 4) % 5]))) }];
  for (let i = 0; i < 5; i++) cuts.forEach((c, k) => {
    const x = (c - COS) / SIN;
    cells = cells.flatMap((t) => {
      const d = t.flat.map((p) => along(i, p) - x);
      if (d.every((v) => v > -1e-9)) return [t];
      const rows = t.rows.map((r, j) => (j === i ? k + 1 : r));
      if (d.every((v) => v < 1e-9)) return [{ ...t, rows }];
      const half = (up: boolean): Tile => {
        const sides: Side[] = [];
        const flat: P2[] = [];
        t.flat.forEach((p, j) => {
          const q = t.flat[(j + 1) % t.flat.length];
          const [a, b] = [d[j], d[(j + 1) % d.length]].map((v) => (up ? v : -v));
          if (a > 1e-9) {
            flat.push(p);
            sides.push(t.sides[j]);
          }
          if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) {
            const s = a / (a - b);
            flat.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]);
            sides.push(a > 0 ? { i, cut: k, up } : t.sides[j]);
          } else if (Math.abs(a) <= 1e-9) {
            flat.push(p);
            sides.push(b > 1e-9 ? t.sides[j] : { i, cut: k, up });
          }
        });
        return { rows: up ? t.rows : rows, sides, flat };
      };
      return [half(true), half(false)];
    });
  });
  return cells;
}

/** A ring round a tile: how far in from its cuts and from the puzzle's edge, and the height it lies at. */
export interface Ring {
  readonly inset: number;
  readonly rim: number;
  readonly z: (p: P2) => number;
}
/** The curve a side follows at a ring's height: it stays in the plane of its cut. */
const reach = (cuts: readonly number[], s: Side, ring: Ring, p: P2): number => (s.cut < 0 ? R0 - ring.rim : (cuts[s.cut] + (s.up ? ring.inset : -ring.inset) - COS * ring.z(p)) / SIN);

/** The outline of a tile at a ring, `steps[j]` points along side j, the first of them its corner. */
export function outline(cuts: readonly number[], t: Tile, ring: Ring, steps: readonly number[]): P2[][] {
  const n = t.sides.length;
  const corners = t.flat.map((start, j): P2 => {
    const [a, b] = [t.sides[(j + n - 1) % n], t.sides[j]];
    const [ea, eb] = [E2[a.i], E2[b.i]];
    const det = ea[0] * eb[1] - ea[1] * eb[0];
    let p = start;
    for (let k = 0; k < 14; k++) {
      const [x, y] = [reach(cuts, a, ring, p), reach(cuts, b, ring, p)];
      p = [(x * eb[1] - y * ea[1]) / det, (y * ea[0] - x * eb[0]) / det];
    }
    return p;
  });
  return t.sides.map((s, j) => {
    const [p, q] = [corners[j], corners[(j + 1) % n]];
    return Array.from({ length: steps[j] }, (_, k): P2 => {
      let r: P2 = [p[0] + ((q[0] - p[0]) * k) / steps[j], p[1] + ((q[1] - p[1]) * k) / steps[j]];
      if (k) for (let it = 0; it < 14; it++) {
        const by = reach(cuts, s, ring, r) - along(s.i, r);
        r = [r[0] + by * E2[s.i][0], r[1] + by * E2[s.i][1]];
      }
      return r;
    });
  });
}
/** A point of the laid-flat face at a height, back on U. */
export const onFace = (p: P2, z: number): Vec3 => [0, 1, 2].map((a) => N[a] * z + U[a] * p[0] + V[a] * p[1]) as unknown as Vec3;
export const sideDirection = (s: Side): Vec3 => scale(E[s.i], s.cut >= 0 && s.up ? -1 : 1);

/** The dark inside of the piece under a tile: its cell, cut off below the coloured part. */
export function bodyOf(cuts: readonly number[], t: Tile, gap: number, top: number): ConvexPolyhedron {
  const planes: Plane[] = [halfSpace(N, top), halfSpace(scale(N, -1), -(cuts[0] + gap))];
  t.rows.forEach((r, i) => {
    const n = FACES[AROUND[i]].n;
    const hi = r === 0 ? top : cuts[r - 1] - gap;
    const lo = r === cuts.length ? -cuts[r - 1] + gap : cuts[r] + gap;
    planes.push(halfSpace(n, hi), halfSpace(scale(n, -1), -lo));
  });
  const p = polyhedronFromPlanes(planes, 1e-12);
  if (!p) throw new Error(`a piece came out empty: rows ${t.rows.join()}`);
  return p;
}

export interface Sticker {
  readonly tile: Tile;
  /** The rotation (index into GROUP) that carries the tile from U to its place on the kind's first piece. */
  readonly turn: number;
}
export interface Kind {
  readonly body: ConvexPolyhedron;
  readonly rep: Vec3;
  readonly stickers: readonly Sticker[];
  /** Rotations that carry the first piece to all of them. */
  readonly home: readonly number[];
  readonly first: number;
}
export interface BigminxModel {
  readonly spec: BigminxSpec;
  readonly kinds: readonly Kind[];
  /** Kind, home rotation and middle of every piece. */
  readonly pieces: readonly { readonly kind: number; readonly home: number; readonly rep: Vec3 }[];
  readonly stickers: number;
}

const near = (a: Vec3, b: Vec3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
export function buildModel(spec: BigminxSpec): BigminxModel {
  const { cuts } = spec;
  // One fifth of the face, and the middle.
  const sector = tilesOf(cuts).filter((t) => {
    const m = [0, 1].map((a) => t.flat.reduce((s, p) => s + p[a], 0) / t.flat.length);
    if (Math.hypot(m[0], m[1]) < 1e-9) return true;
    const a = Math.atan2(m[1], m[0]) + 1e-7;
    return a >= -Math.PI / 5 && a < Math.PI / 5;
  });
  const cells = sector.map((tile) => ({ tile, body: bodyOf(cuts, tile, LOOK.gap, LOOK.skirt) }));
  const kinds: Kind[] = [];
  const pieces: BigminxModel['pieces'][number][] = [];
  for (const { body } of cells) {
    const rep = body.centroid;
    if (kinds.some((k) => GROUP.some((g) => near(mat3Vec(g, rep), k.rep)))) continue;
    const stickers: Sticker[] = [];
    const seen = new Set<number>();
    for (const c of cells) GROUP.forEach((g, turn) => {
      if (!near(mat3Vec(g, c.body.centroid), rep)) return;
      const up = mat3Vec(g, N);
      const face = FACES.findIndex((f) => dot(f.n, up) > 0.999);
      if (seen.has(face)) return;
      seen.add(face);
      stickers.push({ tile: c.tile, turn });
    });
    const at: Vec3[] = [];
    const home: number[] = [];
    GROUP.forEach((g, i) => {
      const p = mat3Vec(g, rep);
      if (at.some((q) => near(p, q))) return;
      at.push(p);
      home.push(i);
    });
    kinds.push({ body, rep, stickers, home, first: pieces.length });
    home.forEach((h, i) => pieces.push({ kind: kinds.length - 1, home: h, rep: at[i] }));
  }
  return { spec, kinds, pieces, stickers: kinds.reduce((n, k) => n + k.stickers.length * k.home.length, 0) };
}

const MODELS = new Map<BigminxId, BigminxModel>();
export function bigminxModel(id: BigminxId): BigminxModel {
  let m = MODELS.get(id);
  if (!m) MODELS.set(id, (m = id === '1x1-megaminx' ? { spec: BIGMINX_SPECS[id], kinds: [], pieces: [], stickers: FACE_COUNT } : buildModel(BIGMINX_SPECS[id])));
  return m;
}

/** Slab of a point along a face's axis, counted from that face: 0 its layer, n the middle, 2n the opposite face's. */
export function slabOf(cuts: readonly number[], p: Vec3, face: number): number {
  const t = dot(FACES[face].n, p);
  const n = cuts.length;
  for (let i = 0; i < n; i++) if (t > cuts[i]) return i;
  for (let i = n - 1; i >= 0; i--) if (t > -cuts[i]) return 2 * n - 1 - i;
  return 2 * n;
}
