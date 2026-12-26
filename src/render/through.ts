/**
 * Stickerless puzzles are moulded in coloured plastic: a piece has the colours of its outside all the way through, and nothing
 * black shows when a layer turns. Every spot inside takes the colour of that one of the piece's own outer faces which it lies
 * nearest to, so a piece of two colours is parted along the plane from its edge towards the middle of the puzzle.
 */
import { type Vec3, dot, length, sub } from '../puzzle/vec';

/** An outer face of a piece: how far outside it a point lies (negative inside), and its colour. */
export interface OwnFace {
  readonly color: number;
  readonly depth: (p: Vec3) => number;
}
export const flatFace = (n: Vec3, d: number, color: number): OwnFace => ({ color, depth: (p) => dot(n, p) - d });

/** Triangles with a colour for each corner, all three alike; below 0 it is bare plastic. */
export interface PaintedMesh {
  readonly positions: ArrayLike<number>;
  readonly normals: ArrayLike<number>;
  readonly indices: ArrayLike<number>;
  readonly paint: ArrayLike<number>;
}
export interface PaintedLists {
  readonly positions: number[];
  readonly normals: number[];
  readonly indices: number[];
  readonly paint: number[];
}

interface Corner {
  readonly p: Vec3;
  readonly n: Vec3;
  readonly g: readonly number[];
}

/** Near the line between two colours, triangles on a piece with curved faces are divided down to this. */
const FINE = 0.08;

/** Gives the bare triangles the colours of `own`, divided along the lines where two colours meet. `curved`: some of the faces are not flat. */
export function colourThrough(mesh: PaintedMesh, own: readonly OwnFace[], curved = false): PaintedLists {
  if (!own.length) return { positions: Array.from(mesh.positions), normals: Array.from(mesh.normals), indices: Array.from(mesh.indices), paint: Array.from(mesh.paint) };
  const out: PaintedLists = { positions: [], normals: [], indices: [], paint: [] };
  const corner = (p: Vec3, n: Vec3): Corner => ({ p, n, g: own.map((f) => f.depth(p)) });
  const given = new Map<number, Corner>();
  const at = (i: number): Corner => {
    let c = given.get(i);
    if (!c) given.set(i, (c = corner([mesh.positions[3 * i], mesh.positions[3 * i + 1], mesh.positions[3 * i + 2]], [mesh.normals[3 * i], mesh.normals[3 * i + 1], mesh.normals[3 * i + 2]])));
    return c;
  };
  const made = new Map<string, number>();
  const emit = (poly: readonly Corner[], color: number): void => {
    const ids = poly.map(({ p, n }) => {
      const key = `${[...p, ...n].map((x) => Math.round(x * 1e5)).join()},${color}`;
      let i = made.get(key);
      if (i === undefined) {
        made.set(key, (i = out.paint.length));
        out.positions.push(...p);
        out.normals.push(...n);
        out.paint.push(color);
      }
      return i;
    });
    for (let i = 2; i < ids.length; i++) if (ids[0] !== ids[i - 1] && ids[i - 1] !== ids[i] && ids[i] !== ids[0]) out.indices.push(ids[0], ids[i - 1], ids[i]);
  };
  const between = (a: Corner, b: Corner, t: number): Corner => {
    const mix = (x: Vec3, y: Vec3): Vec3 => [x[0] + t * (y[0] - x[0]), x[1] + t * (y[1] - x[1]), x[2] + t * (y[2] - x[2])];
    return { p: mix(a.p, b.p), n: mix(a.n, b.n), g: a.g.map((x, i) => x + t * (b.g[i] - x)) };
  };
  // The same for both triangles on an edge, so that no crack opens.
  const before = (a: Vec3, b: Vec3) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const clip = (poly: readonly Corner[], v: (c: Corner) => number): Corner[] =>
    poly.flatMap((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const [x, y] = [v(a), v(b)];
      const cut = () => (before(a.p, b.p) < 0 ? between(a, b, x / (x - y)) : between(b, a, y / (y - x)));
      return [...(x >= 0 ? [a] : []), ...((x > 0 && y < 0) || (x < 0 && y > 0) ? [cut()] : [])];
    });
  /** The part of a triangle nearest to each face. A colour may reach in between corners that all belong to others. */
  const colour = (t: readonly Corner[]): void => {
    // Mostly one face is the nearest at all corners, and so in between.
    const top = t[0].g.indexOf(Math.max(...t[0].g));
    if (t.every(({ g }) => g.every((x, j) => j === top || x < g[top] - 1e-9))) {
      emit(t, own[top].color);
      return;
    }
    own.forEach((f, i) => {
      if (own.some((_, j) => t.every(({ g }) => g[j] > g[i]))) return;
      let part: readonly Corner[] = t;
      for (let j = 0; j < own.length && part.length > 2; j++) if (j !== i && own[j].color !== f.color) part = clip(part, (c) => c.g[i] - c.g[j]);
      // Among faces of one colour the nearest draws the spot, and the first of two in one plane.
      for (let j = 0; j < own.length && part.length > 2; j++) {
        if (j === i || own[j].color !== f.color) continue;
        if (j < i && part.every((c) => Math.abs(c.g[i] - c.g[j]) < 1e-9)) part = [];
        else part = clip(part, (c) => c.g[i] - c.g[j]);
      }
      if (part.length > 2) emit(part, f.color);
    });
  };
  /** Corners that had a colour already. */
  const kept = new Map<number, number>();
  const keep = (i: number): number => {
    let k = kept.get(i);
    if (k === undefined) {
      kept.set(i, (k = out.paint.length));
      out.positions.push(mesh.positions[3 * i], mesh.positions[3 * i + 1], mesh.positions[3 * i + 2]);
      out.normals.push(mesh.normals[3 * i], mesh.normals[3 * i + 1], mesh.normals[3 * i + 2]);
      out.paint.push(mesh.paint[i]);
    }
    return k;
  };
  const single = own.every((f) => f.color === own[0].color);
  const seam = ({ g }: Corner): number => {
    const top = Math.max(...g);
    const mine = own[g.indexOf(top)].color;
    return top - Math.max(...g.filter((_, i) => own[i].color !== mine));
  };
  const divide = (t: readonly [Corner, Corner, Corner], depth: number): void => {
    let e = -1;
    let longest = FINE;
    if (curved && depth < 14) {
      for (let i = 0; i < 3; i++) {
        const [a, b] = [t[i], t[(i + 1) % 3]];
        const l = length(sub(a.p, b.p));
        if (l > longest && Math.min(seam(a), seam(b)) < l) [longest, e] = [l, i];
      }
    }
    if (e < 0) {
      colour(t);
      return;
    }
    const [a, b, c] = [t[e], t[(e + 1) % 3], t[(e + 2) % 3]];
    const [x, y] = before(a.p, b.p) < 0 ? [a, b] : [b, a];
    const mid = between(x, y, 0.5);
    const m = corner(mid.p, mid.n);
    divide([a, m, c], depth + 1);
    divide([m, b, c], depth + 1);
  };
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [i, j, k] = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
    if (mesh.paint[i] >= 0) out.indices.push(keep(i), keep(j), keep(k));
    else if (single) emit([at(i), at(j), at(k)], own[0].color);
    else divide([at(i), at(j), at(k)], 0);
  }
  return out;
}
