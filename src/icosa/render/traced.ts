/** Corner pieces whose outlines were traced off a photo (Lovebird): the wedge of space under those outlines, and the stickers. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import type { Model, Shape } from '../model';
import type { Face } from '../solid';
import type { P2 } from './outline';

type Ring = [number, number][];
/** A sticker: an outline and the holes in it. */
export type Patch = readonly (readonly P2[])[];

export interface Traced {
  /** Everything under the outlines, from the middle of the puzzle outwards. The caller deletes it. */
  mesh(): Manifold;
  /** Distance outside that wedge along the face over p, and the way out. */
  g(p: Vec3): number;
  n(p: Vec3): Vec3;
  stickers(face: number): readonly Patch[];
}

const PETAL_STEPS = 24;

/** Half of the slit between two pieces on a pentagon, at a distance from its middle: a slender lens. */
const slit = (s: number, inner: number, edge: number, wide: number) => wide * Math.sin(Math.PI * Math.min(1, Math.max(0, (s - inner) / (edge - inner)))) + 0.003;

export function tracedOf(wasm: ManifoldToplevel, model: Model, shape: Shape): Traced | null {
  const { traced, solid, look } = model.spec;
  if (!traced || shape.faces.length !== 3) return null;
  const { CrossSection: C, Manifold: M } = wasm;
  const corner = solid.faces[shape.faces[0]].corners.find((p) => shape.faces.every((f) => Math.abs(dot(solid.faces[f].n, p) - solid.faces[f].d) < 1e-6))!;
  const pentagon = shape.faces.find((i) => solid.faces[i].corners.length === 5)!;

  /** From the frame of the tracing (y to the corner, x to the right seen from outside) into the face's own. */
  const laid = (i: number) => {
    const f = solid.faces[i];
    const y = normalize(sub(corner, scale(f.n, f.d)));
    const x = cross(y, f.n);
    // The bird was traced with the pentagon on its left.
    const s = i !== pentagon && dot(solid.faces[pentagon].n, x) > 0 ? -1 : 1;
    return (loop: readonly P2[]): Ring => {
      const out = loop.map(([a, b]): [number, number] => {
        const p = add(scale(x, a * s), scale(y, b));
        return [dot(p, f.u), dot(p, f.w)];
      });
      let area = 0;
      out.forEach((p, k) => (area += p[0] * out[(k + 1) % out.length][1] - out[(k + 1) % out.length][0] * p[1]));
      return area > 0 ? out : out.reverse();
    };
  };

  const petal = (f: Face): P2[] => {
    const half = Math.PI / f.corners.length;
    const apothem = length(sub(corner, scale(f.n, f.d))) * Math.cos(half);
    const { inner, wide } = traced.slit;
    const side = Array.from({ length: PETAL_STEPS + 1 }, (_, k): P2 => {
      const s = inner + ((apothem * 1.04 - inner) * k) / PETAL_STEPS;
      const w = slit(s, inner, apothem, wide);
      // Along the line from the middle to the middle of an edge, then square to it into the piece.
      return [s * Math.sin(half) - w * Math.cos(half), s * Math.cos(half) + w * Math.sin(half)];
    });
    return [...side, [0, (apothem * 1.04) / Math.cos(half)], ...side.map(([a, b]): P2 => [-a, b]).reverse()];
  };

  const regions = shape.faces.map((i) => {
    const f = solid.faces[i];
    if (i === pentagon) return { f, loop: laid(i)(petal(f)) };
    const raw = new C([laid(i)(traced.bird)], 'NonZero');
    const wide = raw.offset(look.border, 'Round', 2, 48);
    const fair = wide.simplify(2e-4);
    const loop = fair.toPolygons()[0].map((p): [number, number] => [p[0], p[1]]);
    for (const c of [raw, wide, fair]) c.delete();
    return { f, loop };
  });
  const over = (p: Vec3) => regions.reduce((a, b) => (dot(b.f.n, p) / b.f.d > dot(a.f.n, p) / a.f.d ? b : a));
  /** The nearest place on the outline of the face over p, in that face's plane. */
  const nearest = (p: Vec3) => {
    const { f, loop } = over(p);
    const k = f.d / dot(f.n, p);
    const [x, y] = [dot(p, f.u) * k, dot(p, f.w) * k];
    let best = Infinity;
    let normal: P2 = [1, 0];
    let isIn = false;
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) isIn = !isIn;
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const l2 = dx * dx + dy * dy;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
      const d = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
      if (d < best) [best, normal] = [d, [dy / Math.sqrt(l2), -dx / Math.sqrt(l2)]];
    });
    return { f, k, d: isIn ? -best : best, normal };
  };

  return {
    mesh: () => {
      const parts = regions.map(({ f, loop }) => {
        const section = new C([loop], 'NonZero');
        // A pyramid with its tip in the middle of the puzzle, standing out through the face.
        const high = f.d * 1.15;
        const big = section.scale(1.15);
        const spike = big.extrude(high, 0, 0, [0, 0]);
        const { u, w, n } = f;
        const put = spike.transform([...u, 0, ...w, 0, ...scale(n, -1), 0, ...scale(n, high), 1]);
        for (const c of [section, big, spike]) c.delete();
        return put;
      });
      const all = M.union(parts);
      parts.forEach((p) => p.delete());
      return all;
    },
    g: (p) => {
      const { d, k } = nearest(p);
      return d / k;
    },
    n: (p) => {
      const { f, normal } = nearest(p);
      const out = add(scale(f.u, normal[0]), scale(f.w, normal[1]));
      // The walls run towards the middle of the puzzle.
      return normalize(sub(out, scale(p, dot(out, p) / dot(p, p))));
    },
    stickers: (i) => {
      const lay = laid(i);
      if (i === pentagon) return traced.claws.map((c) => [lay(c)]);
      const { x, y, r } = traced.eye;
      const eye = Array.from({ length: 28 }, (_, k): P2 => [x + r * Math.cos((k * Math.PI) / 14), y + r * Math.sin((k * Math.PI) / 14)]);
      return [[lay(traced.bird), lay(eye).reverse()]];
    },
  };
}
