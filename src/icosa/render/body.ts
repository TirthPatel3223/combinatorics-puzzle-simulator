/** The solid with its edges and corners rounded, as one exact surface: distance, normal and mesh. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { type Solid, solidOf } from '../solid';

export interface RoundBody {
  distance(p: Vec3): number;
  normal(p: Vec3): Vec3;
  /** The caller deletes it. */
  mesh(wasm: ManifoldToplevel): Manifold;
}

const STEPS = 3;

export function roundBody(solid: Solid, round: number): RoundBody {
  // Every point within `round` of the solid shrunk by it.
  const core = solidOf(solid.faces.map((f) => ({ n: f.n, d: f.d - round })));
  const edges: { from: Vec3; along: Vec3 }[] = [];
  const corners = new Map<string, { p: Vec3; faces: number[] }>();
  core.faces.forEach((f, i) =>
    f.corners.forEach((p, k) => {
      const q = f.corners[(k + 1) % f.corners.length];
      if (!edges.some((e) => length(sub(e.from, q)) < 1e-6 && length(sub(add(e.from, e.along), p)) < 1e-6)) edges.push({ from: p, along: sub(q, p) });
      const key = p.map((x) => Math.round(x * 1e4) + 0).join();
      const c = corners.get(key);
      if (c) c.faces.push(i);
      else corners.set(key, { p, faces: [i] });
    }),
  );
  const above = (p: Vec3) => {
    let most = -Infinity;
    for (const f of core.faces) most = Math.max(most, dot(f.n, p) - f.d);
    return most;
  };
  const inCore = (q: Vec3) => core.faces.every((f) => dot(f.n, q) <= f.d + 1e-9);
  const closest = (p: Vec3): Vec3 => {
    for (const f of core.faces) {
      const h = dot(f.n, p) - f.d;
      if (h <= 0) continue;
      const q = sub(p, scale(f.n, h));
      if (inCore(q)) return q;
    }
    let best = p;
    let least = Infinity;
    for (const { from, along } of edges) {
      const t = Math.min(1, Math.max(0, dot(sub(p, from), along) / dot(along, along)));
      const q = add(from, scale(along, t));
      const d = length(sub(p, q));
      if (d < least) [best, least] = [q, d];
    }
    return best;
  };
  return {
    distance(p) {
      const h = above(p);
      return (h <= 0 ? h : length(sub(p, closest(p)))) - round;
    },
    normal(p) {
      if (above(p) > 1e-7) return normalize(sub(p, closest(p)));
      return core.faces.reduce((a, b) => (dot(b.n, p) - b.d > dot(a.n, p) - a.d ? b : a)).n;
    },
    mesh(wasm) {
      const pts: [number, number, number][] = [];
      for (const { p, faces } of corners.values()) {
        // The ball at a corner shows between the normals of its faces.
        const mean = normalize(faces.reduce((a, f) => add(a, core.faces[f].n), [0, 0, 0] as Vec3));
        const u = normalize(cross(Math.abs(mean[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], mean));
        const v = cross(mean, u);
        const ring = faces.map((f) => core.faces[f].n).sort((a, b) => Math.atan2(dot(a, v), dot(a, u)) - Math.atan2(dot(b, v), dot(b, u)));
        ring.forEach((a, k) => {
          const b = ring[(k + 1) % ring.length];
          for (let i = 0; i <= STEPS; i++) {
            for (let j = 0; j <= i; j++) {
              const d = normalize(add(scale(mean, 1 - i / STEPS), add(scale(a, (i - j) / STEPS), scale(b, j / STEPS))));
              const q = add(p, scale(d, round));
              pts.push([q[0], q[1], q[2]]);
            }
          }
        });
      }
      return wasm.Manifold.hull(pts);
    },
  };
}
