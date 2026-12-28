/**
 * Sticker outlines: the part of a face that belongs to a piece, with the border taken off on every side alike.
 * Cuts meet a flat face in a line, a circle or a conic, traced from the exact curve.
 */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { V } from '../frame';
import type { Model, Shape, Wall } from '../model';
import { type Face, cutDistance, cutNormal } from '../solid';

export type P2 = readonly [number, number];
type Ring = [number, number][];
const FAR = 6;
const LINES = 360;

/** The part of a face's plane inside a cut, as a polygon in the face's frame (closed far away where it is open). Null if none. */
export function trace(face: Face, wall: Wall): Ring | null {
  const { u, w, n, d } = face;
  const s = wall.surface;
  const [au, aw, an] = [dot(wall.a, u), dot(wall.a, w), dot(wall.a, n)];
  if (s.kind === 'plane') {
    const l = Math.hypot(au, aw);
    const off = s.h - an * d;
    if (l < 1e-9) return off < 0 ? [[-FAR, -FAR], [FAR, -FAR], [FAR, FAR], [-FAR, FAR]] : null;
    const [x, y, o] = [au / l, aw / l, off / l];
    const at = (a: number, b: number): [number, number] => [x * a - y * b, y * a + x * b];
    return [at(o, -FAR), at(o + 2 * FAR, -FAR), at(o + 2 * FAR, FAR), at(o, FAR)];
  }
  if (s.kind === 'ball') {
    const h = d - s.c * an;
    const r2 = s.r * s.r - h * h;
    if (r2 <= 0) return null;
    const r = Math.sqrt(r2);
    return Array.from({ length: LINES }, (_, i) => {
      const t = (2 * Math.PI * i) / LINES;
      return [s.c * au + r * Math.cos(t), s.c * aw + r * Math.sin(t)];
    });
  }
  const e = normalize(cross(Math.abs(wall.a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], wall.a));
  const f = cross(wall.a, e);
  const tip = scale(wall.a, s.t);
  const gap = d - dot(tip, n);
  if (gap <= 0) return null;
  const pts = Array.from({ length: LINES }, (_, i): [number, number] | null => {
    const t = (2 * Math.PI * i) / LINES;
    const dir: Vec3 = add(scale(wall.a, Math.cos(s.w)), scale(add(scale(e, Math.cos(t)), scale(f, Math.sin(t))), Math.sin(s.w)));
    const k = dot(dir, n);
    if (k <= gap / FAR) return null;
    const p = add(tip, scale(dir, gap / k));
    return [dot(p, u), dot(p, w)];
  });
  let first = 0;
  if (pts.includes(null)) while (first < LINES && !(pts[first] && !pts[(first + LINES - 1) % LINES])) first++;
  const loop = pts.flatMap((_, i) => {
    const p = pts[(first + i) % LINES];
    return p ? [p] : [];
  });
  if (loop.length < 3) return null;
  let area = 0;
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  return area > 0 ? loop : loop.reverse();
}

/** The outlines of a shape's sticker on one face: one, unless the border is too wide for a neck in it. */
export function stickerOutline(wasm: ManifoldToplevel, model: Model, shape: Shape, face: number, border: number, corner: number): P2[][] {
  const { CrossSection: C } = wasm;
  const f = model.spec.solid.faces[face];
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  try {
    let area = keep(new C(f.corners.map((p): [number, number] => [dot(p, f.u), dot(p, f.w)]), 'NonZero'));
    const { cap } = shape;
    const rim = (a: Vec3) => trace(f, { a, surface: { kind: 'plane', h: model.spec.overhang!.plane }, family: 0, layer: 0, axis: -1, within: -1, also: -1 });
    if (cap) area = keep(area.intersect(keep(new C(rim(cap)!, 'NonZero'))));
    else if (model.spec.overhang) for (const v of V) if (dot(v.a, f.n) > 0.5) area = keep(area.subtract(keep(new C(rim(v.a)!, 'NonZero'))));
    for (const i of cap ? [] : [...shape.inside, ...shape.outside]) {
      const isIn = shape.inside.includes(i);
      const ring = trace(f, model.walls[i]);
      if (!ring) {
        if (isIn) return [];
        continue;
      }
      const cut = keep(new C(ring, 'NonZero'));
      area = keep(isIn ? area.intersect(cut) : area.subtract(cut));
    }
    const { knob } = model.spec;
    if (knob) {
      for (const v of V) {
        const ring = dot(v.a, f.n) > 0.5 && trace(f, { a: v.a, surface: { kind: 'ball', c: knob.at, r: knob.r }, family: 0, layer: 0, axis: -1, within: -1, also: -1 });
        if (ring) area = keep(area.subtract(keep(new C(ring, 'NonZero'))));
      }
    }
    const small = keep(area.offset(-(border + corner), 'Miter', 4, 48));
    let done = keep(small.offset(corner, 'Round', 2, 48));
    if (done.numVert() > 60) done = keep(done.simplify(2e-5));
    const at = shape.middles[shape.faces.indexOf(face)];
    const [x, y] = [dot(at, f.u), dot(at, f.w)];
    const parts = done.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]]));
    return parts.length < 2 ? parts : nearest(parts, x, y);
  } finally {
    owned.forEach((c) => c.delete());
  }
}

/** The point of a hollow face over a place in the face's frame. */
export function inDish(f: Face, x: number, y: number): Vec3 {
  const { c, r } = f.dish!;
  return add(scale(f.n, c - Math.sqrt(Math.max(0, r * r - x * x - y * y))), add(scale(f.u, x), scale(f.w, y)));
}

const STEPS = 130;

/**
 * The outline of a sticker in a hollow face, seen square to the face: the places at least `border` from every cut and
 * from every ridge to a neighbouring face, measured along the surface.
 */
export function dishOutline(wasm: ManifoldToplevel, model: Model, shape: Shape, face: number, border: number, corner: number): P2[][] {
  const { faces } = model.spec.solid;
  const f = faces[face];
  const own = scale(f.n, f.dish!.c);
  const near = faces.flatMap((g) => (g !== f && g.dish && dot(g.n, f.n) > 0.5 ? [{ at: scale(g.n, g.dish.c), r: g.dish.r }] : []));
  const walls = [...shape.inside.map((i) => [model.walls[i], -1] as const), ...shape.outside.map((i) => [model.walls[i], 1] as const)];
  const inset = border + corner;
  const wide = Math.max(...f.corners.map((p) => length(sub(p, scale(f.n, f.d))))) + 0.02;
  const room = (x: number, y: number): number => {
    const p = inDish(f, x, y);
    const n = normalize(sub(own, p));
    const across = (m: Vec3) => Math.sqrt(Math.max(1e-4, 1 - dot(m, n) ** 2));
    let least = Infinity;
    for (const g of near) {
      const v = sub(p, g.at);
      const l = length(v);
      least = Math.min(least, (l - g.r) / across(scale(v, 1 / l)));
    }
    for (const [w, sign] of walls) least = Math.min(least, (sign * cutDistance(w.surface, w.a, p)) / across(cutNormal(w.surface, w.a, p)));
    return least - inset;
  };
  // Marching squares, joined end to end.
  const h = (2 * wide) / STEPS;
  const at = (i: number) => i * h - wide;
  const v = Array.from({ length: STEPS + 1 }, (_, i) => Float64Array.from({ length: STEPS + 1 }, (_, j) => room(at(i), at(j)) || 1e-12));
  const next = new Map<string, readonly [string, P2]>();
  for (let i = 0; i < STEPS; i++) {
    for (let j = 0; j < STEPS; j++) {
      // Corners anticlockwise; the outline runs with the inside on its left.
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
      const val = c.map(([a, b]) => v[a][b]);
      const starts: [string, P2][] = [];
      const ends: string[] = [];
      for (let e = 0; e < 4; e++) {
        const [a, b] = [c[e], c[(e + 1) % 4]];
        const [va, vb] = [val[e], val[(e + 1) % 4]];
        if (va > 0 === vb > 0) continue;
        const flip = a[0] + a[1] > b[0] + b[1];
        const [p, q, vp, vq] = flip ? [b, a, vb, va] : [a, b, va, vb];
        const t = vp / (vp - vq);
        const key = `${p[0]},${p[1]},${q[0]}`;
        // Leaving the inside along the rim of the cell starts a stretch of outline; entering it ends one.
        if (va > 0) starts.push([key, [at(p[0]) + t * h * (q[0] - p[0]), at(p[1]) + t * h * (q[1] - p[1])]]);
        else ends.push(key);
      }
      starts.forEach(([key, p], k) => next.set(key, [ends[k], p]));
    }
  }
  const loops: [number, number][][] = [];
  while (next.size) {
    const loop: [number, number][] = [];
    let key: string | undefined = next.keys().next().value;
    while (key !== undefined && next.has(key)) {
      const [to, p]: readonly [string, P2] = next.get(key)!;
      next.delete(key);
      loop.push([p[0], p[1]]);
      key = to;
    }
    if (loop.length > 8) loops.push(loop);
  }
  if (!loops.length) return [];
  const raw = new wasm.CrossSection(loops, 'NonZero');
  const grown = raw.offset(corner, 'Round', 2, 48);
  const done = grown.simplify(4e-5);
  const parts = done.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]]));
  for (const c of [raw, grown, done]) c.delete();
  const m = shape.middles[shape.faces.indexOf(face)];
  return parts.length < 2 ? parts : nearest(parts, dot(m, f.u), dot(m, f.w));
}

/** Pieces on the same side of every cut share an area; the sticker is the part round this piece's middle. */
export function nearest(parts: P2[][], x: number, y: number): P2[][] {
  const holds = (q: readonly P2[]) => {
    let isIn = false;
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) isIn = !isIn;
    });
    return isIn;
  };
  const mine = parts.filter(holds);
  return mine.length ? mine : parts;
}
