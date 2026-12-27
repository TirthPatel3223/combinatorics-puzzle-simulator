/** Colours the outside of a stickerless piece: its mesh is divided along the exact lines where one colour ends. */

import { type Vec3, dot, length, sub } from '../../puzzle/vec';
import { outsideBy, partsOf } from '../body';
import type { Model, Piece } from '../model';
import { gap, normalAt } from '../surface';

interface Corner {
  readonly p: Vec3;
  readonly n: Vec3;
  /** Above 0 the face's colour, below it the black plastic. */
  readonly f: number;
  /** How far inside each face of the body. */
  readonly g: readonly number[];
}

export interface Painted {
  readonly positions: number[];
  readonly normals: number[];
  readonly paint: number[];
  readonly indices: number[];
}

/** Fine enough for a smooth line: an edge longer than this is divided where a line passes. */
const FINE = 0.04;
/** Walls of a groove in the face's own colour go this deep. */
const DEEP = 0.06;
const DEEP_COLORED = 0.075;
/** Beside the open slits of the even towers the walls show further down. */
const DEEP_OPEN = 0.3;

export function paintOutside(model: Model, piece: Piece, mesh: { readonly positions: ArrayLike<number>; readonly normals: ArrayLike<number>; readonly indices: ArrayLike<number> }): Painted {
  const { body, cuts, look } = model.spec;
  const parts = partsOf(body, piece.inner);
  const several = parts.length > 1;
  const near = cuts.filter((_, i) => piece.sides[i]).map((c) => c.s);
  const { border, corner } = look;

  /** A plain border along every groove, with rounded corners. */
  const tile = (p: Vec3, face: number): number => {
    const n = normalAt(body[face].s, p);
    let sum = 0;
    let least = Infinity;
    for (const s of near) {
      const away = Math.abs(gap(s, p)) / Math.sqrt(Math.max(0.01, 1 - dot(normalAt(s, p), n) ** 2));
      least = Math.min(least, away);
      sum += Math.max(0, border + corner - away) ** 2;
    }
    return sum > 0 ? corner - Math.sqrt(sum) : least - border;
  };
  const cornerAt = (p: Vec3, n: Vec3): Corner => {
    let g = body.map((b) => (!!b.inner === piece.inner ? gap(b.s, p) : -1e3));
    let face = g.indexOf(Math.max(...g));
    let deep = g[face];
    if (several) {
      // The point is on the part it is least outside of, and there on the nearest face; both change where these values meet.
      const all = g;
      ({ face, d: deep } = outsideBy(model.spec, p, piece.inner));
      g = g.map(() => -1e3);
      for (const part of parts) {
        const top = Math.max(...part.map((i) => all[i]));
        for (const i of part) if (!look.parted || !body[i].bare) g[i] = all[i] - 2 * top;
      }
    }
    return { p, n, g, f: border > 0 ? Math.min(tile(p, face), deep + DEEP) : deep + (model.spec.star ? DEEP_OPEN : DEEP_COLORED) };
  };
  const between = (a: Corner, b: Corner, t: number): Corner => {
    const mix = (x: Vec3, y: Vec3): Vec3 => [x[0] + t * (y[0] - x[0]), x[1] + t * (y[1] - x[1]), x[2] + t * (y[2] - x[2])];
    return { p: mix(a.p, b.p), n: mix(a.n, b.n), f: a.f + t * (b.f - a.f), g: a.g.map((x, i) => x + t * (b.g[i] - x)) };
  };
  // The same for both triangles on an edge, so that no crack opens.
  const before = (a: Vec3, b: Vec3) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const cut = (a: Corner, b: Corner, t: (x: Corner, y: Corner) => number) => (before(a.p, b.p) < 0 ? between(a, b, t(a, b)) : between(b, a, t(b, a)));

  // Between flat faces, with no border to round, every line is straight already.
  const fine = border > 0 || look.parted || body.some((b) => b.s.kind !== 'plane') ? FINE : Infinity;

  const out: Painted = { positions: [], normals: [], paint: [], indices: [] };
  const index = new Map<string, number>();
  const emit = (poly: readonly Corner[], tag: number) => {
    const at = poly.map(({ p, n }) => {
      const key = [...p, ...n].map((x) => Math.round(x * 1e5)).join() + tag;
      let i = index.get(key);
      if (i === undefined) {
        index.set(key, (i = out.paint.length));
        out.positions.push(...p);
        out.normals.push(...n);
        out.paint.push(tag);
      }
      return i;
    });
    for (let i = 2; i < at.length; i++) out.indices.push(at[0], at[i - 1], at[i]);
  };
  /** The part of a convex polygon where v is above 0. */
  const clip = (poly: readonly Corner[], v: (c: Corner) => number): Corner[] =>
    poly.flatMap((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const [x, y] = [v(a), v(b)];
      return [...(x >= 0 ? [a] : []), ...(x >= 0 !== y >= 0 ? [cut(a, b, (q, r) => v(q) / (v(q) - v(r)))] : [])];
    });
  const color = (poly: readonly Corner[]) => {
    if (poly.length < 3) return;
    const faces = [...new Set(poly.map((c) => c.g.indexOf(Math.max(...c.g))))];
    if (faces.length === 1) {
      emit(poly, faces[0]);
      return;
    }
    for (const i of faces) {
      let part: Corner[] = [...poly];
      for (const j of faces) if (j !== i) part = clip(part, (c) => (i < j ? c.g[i] - c.g[j] : -(c.g[j] - c.g[i])));
      if (part.length > 2) emit(part, i);
    }
  };
  const seam = (c: Corner) => {
    const [a, b] = [...c.g].sort((x, y) => y - x);
    return a - b;
  };
  const divide = (t: readonly [Corner, Corner, Corner], depth: number) => {
    let at = -1;
    let longest = fine;
    for (let e = 0; e < 3; e++) {
      const [a, b] = [t[e], t[(e + 1) % 3]];
      const l = length(sub(a.p, b.p));
      if (l <= longest) continue;
      const [fa, fb] = [a.f, b.f];
      // A line passes if the value could reach 0 within the edge's length.
      const border = fa < 0 !== fb < 0 || Math.min(Math.abs(fa), Math.abs(fb)) < l / 3;
      const ridge = Math.max(fa, fb) > 0 && Math.min(seam(a), seam(b)) < l / 3;
      if (border || ridge) [longest, at] = [l, e];
    }
    if (at < 0 || depth > 14) {
      if (t.every((c) => c.f < 0)) emit(t, -1);
      else if (t.every((c) => c.f >= 0)) color(t);
      else {
        emit(clip(t, (c) => -c.f), -1);
        color(clip(t, (c) => c.f));
      }
      return;
    }
    const [a, b, c] = [t[at], t[(at + 1) % 3], t[(at + 2) % 3]];
    const p = (i: 0 | 1 | 2) => (a.p[i] + b.p[i]) / 2;
    const q = (i: 0 | 1 | 2) => (a.n[i] + b.n[i]) / 2;
    const m = cornerAt([p(0), p(1), p(2)], [q(0), q(1), q(2)]);
    divide([a, m, c], depth + 1);
    divide([m, b, c], depth + 1);
  };
  const corners = Array.from({ length: mesh.positions.length / 3 }, (_, i) =>
    cornerAt([mesh.positions[3 * i], mesh.positions[3 * i + 1], mesh.positions[3 * i + 2]], [mesh.normals[3 * i], mesh.normals[3 * i + 1], mesh.normals[3 * i + 2]]),
  );
  for (let t = 0; t < mesh.indices.length; t += 3) divide([corners[mesh.indices[t]], corners[mesh.indices[t + 1]], corners[mesh.indices[t + 2]]], 0);
  return out;
}
