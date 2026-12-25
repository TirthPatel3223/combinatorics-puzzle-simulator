/**
 * Sticker outlines: the part of a face that belongs to a piece, with the border taken off on every side alike.
 * Cuts meet a flat face in a line, a circle or a conic, traced from the exact curve.
 */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, normalize, scale } from '../../puzzle/vec';
import { V } from '../frame';
import type { Model, Shape, Wall } from '../model';
import type { Face } from '../solid';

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

/** Pieces on the same side of every cut share an area; the sticker is the part round this piece's middle. */
function nearest(parts: P2[][], x: number, y: number): P2[][] {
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
