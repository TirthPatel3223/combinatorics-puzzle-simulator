/**
 * Exact sticker outlines of the AJ Bauhinia Dodecahedron II.
 *
 * Every cap meets a flat face in a circle and every ridge in a straight line, and keeping a margin from a
 * circle just gives another circle. So a border is made of arcs and lines, computed here rather than traced
 * from a mesh: smooth at any zoom, and the same distance from the piece's edge on every side.
 */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { dot } from '../../puzzle/vec';
import { CUT_RADIUS } from '../config';
import { CUT_CENTERS, FACE_NORMAL } from '../geometry';
import type { PieceShape } from '../pieces';
import { faceFrame } from './body';

export type P2 = readonly [number, number];

export interface FaceCircle {
  readonly c: P2;
  readonly r: number;
}

/** The circle a cap draws on a face, in the face's frame; null where it misses the face's plane. */
export function capOnFace(axis: number, face: number): FaceCircle | null {
  const { u, w, n } = faceFrame(face);
  const c = CUT_CENTERS[axis];
  const h = dot(c, n) - 1;
  if (Math.abs(h) >= CUT_RADIUS) return null;
  return { c: [dot(c, u), dot(c, w)], r: Math.sqrt(CUT_RADIUS ** 2 - h * h) };
}

/** The ridges of a face as half planes m·p <= d in the face's frame. */
export function ridgesOf(face: number): readonly { readonly m: P2; readonly d: number }[] {
  const { u, w, n } = faceFrame(face);
  return FACE_NORMAL.flatMap((g) => {
    const t = dot(n, g);
    if (t < 0.4 || t > 0.9) return [];
    const s = Math.sqrt(1 - t * t);
    return [{ m: [dot(g, u) / s, dot(g, w) / s] as const, d: (1 - t) / s }];
  });
}

const CIRCLE = 900;
const disc = (c: P2, r: number): [number, number][] =>
  Array.from({ length: CIRCLE }, (_, i) => {
    const t = (2 * Math.PI * i) / CIRCLE;
    return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)];
  });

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
  const ridges = ridgesOf(face).map((r) => ({ a: Math.atan2(r.m[1], r.m[0]), d: r.d - pull })).sort((p, q) => p.a - q.a);
  let area = keep(
    new CrossSection([
      ridges.map((p, i): [number, number] => {
        const q = ridges[(i + 1) % ridges.length];
        const det = Math.sin(q.a - p.a);
        return [(p.d * Math.sin(q.a) - q.d * Math.sin(p.a)) / det, (q.d * Math.cos(p.a) - p.d * Math.cos(q.a)) / det];
      }),
    ]),
  );
  for (const k of shape.inside) {
    const s = capOnFace(k, face);
    if (s) area = keep(area.intersect(keep(new CrossSection([disc(s.c, s.r - pull)]))));
  }
  for (const k of shape.outside) {
    const s = capOnFace(k, face);
    if (s) area = keep(area.subtract(keep(new CrossSection([disc(s.c, s.r + pull)]))));
  }
  const loops = keep(area.offset(corner, 'Round', 2, 64)).toPolygons().map((l) => l.map((p): P2 => [p[0], p[1]]));
  owned.forEach((c) => c.delete());
  return loops;
}
