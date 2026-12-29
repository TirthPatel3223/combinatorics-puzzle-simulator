import { type Mat3, type Vec3, add, dot, length, mat3Vec, scale, sub } from '../puzzle/vec';
import { short } from '../render/modelStore';
import { type Region, distanceTo } from './region';

/**
 * Finds the pieces of a solid cut by caps, one cap per axis. All points inside the same caps belong to one piece.
 * The rotations that keep the puzzle's shape carry pieces to pieces, so only one of each kind is worked out.
 */
export interface Solid {
  /** The faces: flat ones `n . x <= d`, or with `r` part of a ball of that radius which is highest at `d` on the axis; none for a ball. */
  readonly faces: readonly Face[];
  /** Radius of a ball-shaped puzzle. */
  readonly ball?: number;
  /** A hollow ball in the middle, with a window through every face: the space within all `walls` of one window. */
  readonly hollow?: { readonly r: number; /** Black between a window and the sticker round it, if not the usual border. */ readonly rim?: number; readonly windows: ReadonlyArray<{ readonly n: Vec3; readonly walls: ReadonlyArray<{ readonly n: Vec3; readonly d: number }> }> };
  /**
   * Middle pieces that sit down in their holes as rings: a ball of radius `top` closes them above, `window` goes through
   * them, and on every wall of it they carry a coloured bar between the radii `bar`.
   */
  readonly sunk?: { readonly top: number; readonly bar: readonly [number, number]; readonly windows: ReadonlyArray<{ readonly n: Vec3; readonly walls: ReadonlyArray<{ readonly n: Vec3; readonly d: number }> }> };
  /** On a ball: round stickers of one size in the middle of every face and a smaller one further out, `edge` and `corner` (angles) from it, on pieces of two and three colours. */
  readonly dots?: { readonly middle: number; readonly small: number; readonly edge: number; readonly corner: number };
  /** Where this puzzle's stickers differ from the rest. */
  readonly look?: { readonly border?: number; readonly rim?: number; readonly corner?: number; readonly groove?: number };
}
export interface Face {
  readonly n: Vec3;
  readonly d: number;
  readonly r?: number;
  /** A colour area on a ball that is all of this region; the others share out the rest. */
  readonly cap?: Region;
}
/** How far a point lies outside a face. */
export const faceDistance = (f: Face, p: Vec3): number => (f.r ? length(sub(p, scale(f.n, f.d - f.r))) - f.r : dot(f.n, p) - f.d);
/** How deep a point lies in the hollow or a window, negative in the shell. */
const hollowDistance = (h: NonNullable<Solid['hollow']>, p: Vec3): number => {
  let d = h.r - length(p);
  for (const w of h.windows) if (dot(w.n, p) > 0) d = Math.max(d, Math.min(...w.walls.map((q) => q.d - dot(q.n, p))));
  return d;
};
export const solidDistance = (s: Solid, p: Vec3): number => {
  let d = s.ball ? length(p) - s.ball : -Infinity;
  for (const f of s.faces) d = Math.max(d, faceDistance(f, p));
  return s.hollow ? Math.max(d, hollowDistance(s.hollow, p)) : d;
};

export interface CellKind {
  /** The caps the piece lies in, and all the caps whose cut runs along it. */
  readonly inside: readonly number[];
  readonly cuts: readonly number[];
  /** Faces of the solid it shows; [0] for a ball. */
  readonly faces: readonly number[];
  /** Points that span it, all a little inside its outline. */
  readonly points: readonly Vec3[];
  readonly volume: number;
  /** Rotations to all its places, the first one being none. */
  readonly at: readonly Mat3[];
  /** The part of the fixed middle that belongs to this face: between planes through the centre and the face's edges. */
  readonly wedge?: number;
  /** Separate lumps it is made of. */
  readonly lumps: number;
}

/** The face a direction points at. */
const faceAt = (s: Solid, p: Vec3): number => {
  let best = 0;
  for (let i = 1; i < s.faces.length; i++) if (dot(s.faces[i].n, p) / s.faces[i].d > dot(s.faces[best].n, p) / s.faces[best].d) best = i;
  return best;
};
const keyOf = (ids: readonly number[]) => ids.join();

/** Caps that share an axis are told apart by their shape. */
const shapeOf = (c: Region) => JSON.stringify({ ...c, n: 0 });

/** `ignore` names the caps that do not divide a cell, given the caps it lies in: real puzzles leave some cuts out. */
export function findCells(solid: Solid, caps: readonly Region[], group: readonly Mat3[], coarse: number, ignore: (inside: readonly number[]) => ReadonlySet<number> = () => new Set()): CellKind[] {
  const reach = solid.ball ?? 1.42;
  /** Which cap each rotation carries each cap to. */
  const shapes = caps.map(shapeOf);
  const carry = group.map((m) => caps.map((c, i) => {
    const n = mat3Vec(m, c.n);
    return caps.findIndex((o, j) => dot(o.n, n) > 1 - 1e-7 && shapes[j] === shapes[i]);
  }));
  const found = new Map<string, { inside: number[]; off: ReadonlySet<number>; lo: Vec3; hi: Vec3; n: number }>();
  const known = new Map<string, { inside: number[]; off: ReadonlySet<number> }>();
  /** Caps that hold a whole box, and those whose cut may run through it. Distances are never too large, so this is safe. */
  const sort = (mid: Vec3, r: number, among: readonly number[]) => {
    const holds: number[] = [];
    const open: number[] = [];
    for (const i of among) {
      const d = distanceTo(caps[i], mid);
      if (d < -r) holds.push(i);
      else if (d <= r) open.push(i);
    }
    return { holds, open };
  };
  const all = caps.map((_, i) => i);
  const halves = (i: number, j: number): boolean => {
    const [a, b] = [caps[i], caps[j]];
    return a.type === 'half' && b.type === 'half' && dot(a.n, b.n) < -1 + 1e-9 && Math.abs(a.d + b.d) < 1e-9;
  };
  // Points of a grid, off the planes of symmetry so that none lies on a cut, taken block by block.
  const every = (lo: Vec3, hi: Vec3, step: number, visit: (p: Vec3, holds: readonly number[], open: readonly number[]) => void) => {
    const B = 6;
    const wide = B * step;
    for (let x = lo[0]; x <= hi[0]; x += wide) for (let y = lo[1]; y <= hi[1]; y += wide) for (let z = lo[2]; z <= hi[2]; z += wide) {
      const mid: Vec3 = [x + wide / 2, y + wide / 2, z + wide / 2];
      const r = (wide * Math.sqrt(3)) / 2 + step;
      if (solidDistance(solid, mid) > r + 2 * step) continue;
      const { holds, open } = sort(mid, r, all);
      for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) for (let k = 0; k < B; k++) visit([x + step * (i + 0.31), y + step * (j + 0.23), z + step * (k + 0.17)], holds, open);
    }
  };
  every([-reach, -reach, -reach], [reach, reach, reach], coarse, (p, holds, open) => {
    if (solidDistance(solid, p) > 0) return;
    const more = open.filter((i) => distanceTo(caps[i], p) < 0);
    const all = more.length ? [...holds, ...more].sort((a, b) => a - b) : [...holds];
    const raw = keyOf(all);
    let cell = known.get(raw);
    if (!cell) {
      const off = ignore(all);
      known.set(raw, (cell = { inside: all.filter((i) => !off.has(i)), off }));
    }
    const { inside, off } = cell;
    const key = keyOf(inside);
    const hit = found.get(key);
    if (!hit) found.set(key, { inside, off, lo: p, hi: p, n: 1 });
    else {
      hit.lo = [Math.min(hit.lo[0], p[0]), Math.min(hit.lo[1], p[1]), Math.min(hit.lo[2], p[2])];
      hit.hi = [Math.max(hit.hi[0], p[0]), Math.max(hit.hi[1], p[1]), Math.max(hit.hi[2], p[2])];
      hit.n++;
    }
  });
  const kinds: CellKind[] = [];
  const done = new Set<string>();
  // The biggest of a kind is the best sampled one.
  for (const cell of [...found.values()].sort((a, b) => b.n - a.n)) {
    if (done.has(keyOf(cell.inside))) continue;
    const at: Mat3[] = [];
    // The fixed middle shows on every face; it is told apart by face, or it would be one very complex piece.
    const middle = !cell.inside.length && !solid.ball && solidDistance(solid, cell.lo) > -coarse * 3 ? 0 : -1;
    if (middle >= 0) {
      done.add('');
      const seen = new Set<number>();
      for (const m of group) {
        const f = faceAt(solid, mat3Vec(m, solid.faces[middle].n));
        if (!seen.has(f)) at.push(m);
        seen.add(f);
      }
    } else group.forEach((m, g) => {
      const key = keyOf(cell.inside.map((i) => carry[g][i]).sort((a, b) => a - b));
      if (done.has(key)) return;
      done.add(key);
      at.push(m);
    });
    // Crumbs inside, which the real pieces do without.
    if (cell.n * coarse ** 3 < 4e-4 && Math.max(solidDistance(solid, cell.lo), solidDistance(solid, cell.hi)) < -3 * coarse) continue;
    const pad: Vec3 = [coarse * 1.5, coarse * 1.5, coarse * 1.5];
    let [lo, hi] = [sub(cell.lo, pad), add(cell.hi, pad)];
    if (middle >= 0) [lo, hi] = boxOver(solid, middle);
    const size = Math.cbrt((hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]));
    const step = Math.min(coarse * 0.6, size / 34);
    const is = new Set(cell.inside);
    const cuts = new Set<number>();
    const faces = new Set<number>();
    const own: Vec3[] = [];
    const inner: boolean[] = [];
    let n = 0;
    every(lo, hi, step, (p, holds, open) => {
      const out = solidDistance(solid, p);
      if (middle >= 0 && faceAt(solid, p) !== middle) return;
      if (out > step * 1.5) return;
      let wrong = -1;
      let near = -Infinity;
      for (const i of open) {
        if (cell.off.has(i)) continue;
        const d = distanceTo(caps[i], p) * (is.has(i) ? 1 : -1);
        near = Math.max(near, d);
        if (d <= 0) continue;
        if (wrong >= 0) {
          if (!halves(wrong, i)) return;
          // The two halves of one cut change together.
          if (is.has(i)) continue;
        }
        wrong = i;
      }
      // The caps that hold the whole block must be the piece's own, but for one.
      let missing = 0;
      for (const i of holds) if (!is.has(i) && !cell.off.has(i)) {
        missing++;
        wrong = i;
      }
      for (const i of cell.inside) if (!holds.includes(i) && !open.includes(i)) {
        missing++;
        wrong = i;
      }
      if (missing > 1 || (missing && near > 0)) return;
      if (out > 0) {
        if (wrong >= 0) return;
        const f = solid.ball ? 0 : solid.faces.findIndex((q) => faceDistance(q, p) === out);
        if (f < 0) return;
        if (solid.ball || solid.faces.every((q, i) => i === f || faceDistance(q, p) < 0)) faces.add(f);
        return;
      }
      if (wrong >= 0) {
        cuts.add(wrong);
        return;
      }
      n++;
      own.push(p);
      inner.push(Math.max(near, out) < -step * 1.8);
    });
    if (!n) continue;
    const points = own.filter((_, i) => !inner[i]);
    const thin = Math.max(1, Math.floor(points.length / 900));
    kinds.push({ inside: cell.inside, cuts: [...cuts].sort((a, b) => a - b), faces: [...faces].sort((a, b) => a - b), points: points.filter((_, i) => i % thin === 0).map((p): Vec3 => [short(p[0]), short(p[1]), short(p[2])]), volume: n * step ** 3, at, ...(middle >= 0 && { wedge: middle }), lumps: lumpsOf(own, step) });
  }
  return kinds;
}

/** A box round the part of the solid between the centre and one face. */
function boxOver(s: Solid, face: number): [Vec3, Vec3] {
  const lo = [0, 0, 0];
  const hi = [0, 0, 0];
  for (let i = 0; i < 20000; i++) {
    const y = 1 - (2 * (i + 0.5)) / 20000;
    const a = i * 2.399963;
    const u: Vec3 = [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)];
    if (faceAt(s, u) !== face) continue;
    const r = s.faces[face].d / dot(s.faces[face].n, u);
    u.forEach((x, j) => {
      lo[j] = Math.min(lo[j], x * r);
      hi[j] = Math.max(hi[j], x * r);
    });
  }
  return [[lo[0] - 0.03, lo[1] - 0.03, lo[2] - 0.03], [hi[0] + 0.03, hi[1] + 0.03, hi[2] + 0.03]];
}

/** How many separate groups the grid points form; crumbs of a few points do not count. */
function lumpsOf(points: readonly Vec3[], step: number): number {
  const cell = (p: Vec3, d: readonly number[]) => p.map((x, i) => Math.round(x / step) + d[i]).join();
  const left = new Map(points.map((p) => [cell(p, [0, 0, 0]), p]));
  let lumps = 0;
  for (const [key, p] of left) {
    left.delete(key);
    const queue = [p];
    let n = 0;
    while (queue.length) {
      const q = queue.pop()!;
      n++;
      for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]]) {
        const k = cell(q, d);
        const next = left.get(k);
        if (next) {
          left.delete(k);
          queue.push(next);
        }
      }
    }
    if (n > 8) lumps++;
  }
  return lumps;
}

export const centreOf = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / pts.length);
