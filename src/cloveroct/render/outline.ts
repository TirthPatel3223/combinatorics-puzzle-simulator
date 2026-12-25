/**
 * Exact sticker outlines of the VeryPuzzle Clover Octahedron Fragmentation.
 *
 * Every cut meets a flat face in a conic (an ellipse or one arm of a hyperbola) and every ridge in a straight
 * line. A border is drawn at a fixed distance from those curves, computed from the curve and its exact normal
 * rather than traced from a mesh: smooth at any zoom, and the same width on every side.
 */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, normalize, scale } from '../../puzzle/vec';
import { APEX, CONE_ANGLE } from '../config';
import { FACE_DIST, FACE_NORMAL, coneNormal } from '../geometry';
import type { PieceShape } from '../pieces';
import { faceFrame } from './body';

export type P2 = readonly [number, number];

const LINES = 720;
/** Curves are followed this far from the cone's tip; the solid ends well inside. */
const FAR = 6;

/**
 * The curve a cone draws on a face, moved by `move` (outwards when positive), as a closed convex polygon in
 * the face's frame. An open curve is closed far outside the solid. Null where the cone misses the face.
 */
export function conicOnFace(axis: Vec3, face: number, move: number): P2[] | null {
  const { u, w, n } = faceFrame(face);
  const e = normalize(cross(Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], axis));
  const f = cross(axis, e);
  const tip = scale(axis, APEX);
  const gap = FACE_DIST - dot(tip, n);
  const at = (t: number): P2 | null => {
    const d = add(scale(axis, Math.cos(CONE_ANGLE)), scale(add(scale(e, Math.cos(t)), scale(f, Math.sin(t))), Math.sin(CONE_ANGLE)));
    const k = dot(d, n);
    if (k <= gap / FAR) return null;
    const p = add(tip, scale(d, gap / k));
    const m = coneNormal(p, axis);
    const [a, b] = [dot(m, u), dot(m, w)];
    const l = Math.hypot(a, b);
    return [dot(p, u) + (move * a) / l, dot(p, w) + (move * b) / l];
  };
  const pts = Array.from({ length: LINES }, (_, i) => at((2 * Math.PI * i) / LINES));
  const start = pts.indexOf(null);
  // Begin just after a gap, so the points run along the curve in one piece.
  let first = 0;
  if (start >= 0) while (first < LINES && !(pts[first] && !pts[(first + LINES - 1) % LINES])) first++;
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

/** The ridges of a face as half planes m·p <= d in the face's frame. */
export function ridgesOf(face: number): readonly { readonly m: P2; readonly d: number }[] {
  const { u, w, n } = faceFrame(face);
  return FACE_NORMAL.flatMap((g) => {
    const t = dot(n, g);
    if (t < 0.2 || t > 0.9) return [];
    const s = Math.sqrt(1 - t * t);
    return [{ m: [dot(g, u) / s, dot(g, w) / s] as const, d: (FACE_DIST * (1 - t)) / s }];
  });
}

/**
 * The closed outlines (anticlockwise, in the face's frame) of a shape's sticker on `face`: `margin` from
 * every edge of the piece, corners rounded with radius `corner`. There should be exactly one.
 */
export function stickerOutlines(wasm: ManifoldToplevel, shape: PieceShape, face: number, margin: number, corner: number): P2[][] {
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  // Pull every border in by the margin and the corner radius, then round it back out by the radius.
  const pull = margin + corner;
  const { CrossSection } = wasm;
  const poly = (loop: readonly P2[]) => keep(new CrossSection([loop.map((p): [number, number] => [p[0], p[1]])]));
  const ridges = ridgesOf(face)
    .map((r) => ({ a: Math.atan2(r.m[1], r.m[0]), d: r.d - pull }))
    .sort((p, q) => p.a - q.a);
  let area = poly(
    ridges.map((p, i): P2 => {
      const q = ridges[(i + 1) % ridges.length];
      const det = Math.sin(q.a - p.a);
      return [(p.d * Math.sin(q.a) - q.d * Math.sin(p.a)) / det, (q.d * Math.cos(p.a) - p.d * Math.cos(q.a)) / det];
    }),
  );
  for (const a of shape.inside) {
    const loop = conicOnFace(a, face, -pull);
    if (loop) area = keep(area.intersect(poly(loop)));
  }
  for (const a of shape.outside) {
    const loop = conicOnFace(a, face, pull);
    if (loop) area = keep(area.subtract(poly(loop)));
  }
  const loops = keep(keep(area.offset(corner, 'Round', 2, 64)).simplify(2e-5)).toPolygons().map((l) => l.map((p): P2 => [p[0], p[1]]));
  owned.forEach((c) => c.delete());
  return loops;
}
