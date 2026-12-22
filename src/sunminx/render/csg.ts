/**
 * Plastic bodies and stickers of the eleven shapes, with manifold-3d. A shape is the dodecahedron
 * cut by exactly the balls that hold its seed (pieces.ts), every cut pulled back half the gap, the
 * creases rounded. A sticker is the flat of its plastic face, inset the same distance on every side.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import {
  type BodyData,
  type FilletOptions,
  type Surface,
  bodyData,
  creaseRemovers,
  findCreases,
} from '../../render/fillet';
import { scoped } from '../../render/manifold';
import type { P2 } from '../../render/polygon2d';
import { LOOK, MM } from '../config';
import { BALL_CENTRES, BALL_RADIUS, FACES, PHANTOM_CENTRES } from '../geometry';
import { SHAPES, shapeSamples } from '../pieces';

export interface StickerOutline {
  /** The face it lies on, in the canonical shape. */
  readonly face: number;
  /** Outline (CCW) in the face's basis, see faceBasis. */
  readonly outline: readonly P2[];
  /** The flat of the plastic it sits on, for tests: area and number of separate parts. */
  readonly plateauArea: number;
}

export interface ShapeMesh {
  readonly body: BodyData;
  readonly stickers: readonly StickerOutline[];
  /** Volume of the body, model units. */
  readonly volume: number;
}

const SPHERE_SEGMENTS = 256;

export function faceBasis(f: number): { origin: Vec3; u: Vec3; w: Vec3; normal: Vec3 } {
  const n = FACES[f].n;
  const u = normalize(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], n));
  return { origin: n, u, w: cross(n, u), normal: n };
}

/** Column-major 4x4 taking the face's frame (u, w, n) to (x, y, z). */
function faceToTop(f: number): Mat4 {
  const { u, w, normal: n } = faceBasis(f);
  return [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1];
}

const EDGE_FILLET: FilletOptions = {
  outerRadius: LOOK.bevelEdgeMm * MM,
  innerRadius: LOOK.bevelEdgeMm * MM,
  step: 0.9 * MM,
  arcStep: (12 * Math.PI) / 180,
};

const CUT_FILLET: FilletOptions = {
  outerRadius: LOOK.bevelCutMm * MM,
  innerRadius: LOOK.bevelInnerMm * MM,
  step: 0.8 * MM,
  arcStep: (18 * Math.PI) / 180,
  maxReach: LOOK.bevelCutMm * 1.2 * MM,
};

/** The sharp body of shape `s` (caller's `keep` frees it) and the surfaces that bound it. */
function sharpBody(
  wasm: ManifoldToplevel,
  s: number,
  keep: <T extends { delete(): void }>(m: T) => T,
): { solid: Manifold; surfaces: Surface[]; prims: Map<number, readonly number[]> } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  const shrink = (LOOK.gapMm / 2) * MM;
  const { seed } = SHAPES[s];
  const { centre, radius } = shapeSamples()[s];

  // The dodecahedron, restricted to a box around the piece.
  const reach = radius + 0.06;
  const box = keep(Manifold.cube([2 * reach, 2 * reach, 2 * reach], true));
  let solid: Manifold = keep(keep(box.translate([centre[0], centre[1], centre[2]])).asOriginal());
  prims.set(
    solid.originalID(),
    [0, 1, 2, 3, 4, 5].map((i) => {
      const axis = i >> 1;
      const sign = i & 1 ? 1 : -1;
      const n: Vec3 = [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
      return (
        surfaces.push({ kind: 'box', g: (p) => dot(n, sub(p, centre)) - reach, n: () => n, outer: false, group: -1 }) - 1
      );
    }),
  );
  FACES.forEach((f, i) => {
    const n = f.n;
    if (dot(n, centre) + radius < 1 - 0.05) return;
    const { u, w } = faceBasis(i);
    const half = keep(
      keep(Manifold.cube([6, 6, 3], true))
        .translate([0, 0, -1.5 + 1])
        .transform([u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, 0, 0, 0, 1]),
    );
    const prim = keep(half.asOriginal());
    const id = surfaces.push({ kind: 'face', g: (p) => dot(n, p) - 1, n: () => n, outer: true, group: i }) - 1;
    prims.set(prim.originalID(), [id, id, id]);
    solid = keep(solid.intersect(prim));
  });

  const ball = (c: Vec3, inside: boolean) => {
    const d = length(sub(centre, c));
    if (inside ? d + radius < BALL_RADIUS - 0.05 : d - radius > BALL_RADIUS + 0.05) return;
    const r = BALL_RADIUS + (inside ? -shrink : shrink);
    const sphere = keep(keep(Manifold.sphere(r, SPHERE_SEGMENTS)).translate([c[0], c[1], c[2]]));
    const prim = keep(sphere.asOriginal());
    const sign = inside ? 1 : -1;
    const group = 100 + surfaces.length;
    const id =
      surfaces.push({
        kind: 'cut',
        g: (p) => sign * (length(sub(p, c)) - r),
        n: (p) => scale(normalize(sub(p, c)), sign),
        outer: false,
        group,
      }) - 1;
    prims.set(prim.originalID(), [id]);
    solid = keep(inside ? solid.intersect(prim) : solid.subtract(prim));
  };
  const holds = (c: Vec3) => length(sub(seed, c)) < BALL_RADIUS;
  BALL_CENTRES.forEach((c, f) => {
    const own = holds(c);
    ball(c, own);
    if (own) for (const p of PHANTOM_CENTRES[f]) ball(p, holds(p));
  });
  return { solid, surfaces, prims };
}

/** The largest connected part of a solid (the cuts that share a groove leave slivers beside it). */
function largest(solid: Manifold, keep: <T extends { delete(): void }>(m: T) => T): Manifold {
  const parts = solid.decompose();
  parts.forEach((p) => keep(p));
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a), parts[0]);
}

/** The finished solid of shape `s` and what bounds it; `keep` frees everything made on the way. */
function roundedBody(wasm: ManifoldToplevel, s: number, keep: <T extends { delete(): void }>(m: T) => T) {
  const sharp = sharpBody(wasm, s, keep);
  const solid = largest(sharp.solid, keep);
  const removers = findCreases(solid.getMesh(), sharp.surfaces, sharp.prims).flatMap((c) => {
    const a = sharp.surfaces[c.a];
    const b = sharp.surfaces[c.b];
    return creaseRemovers(wasm, a, b, c.points, a.outer && b.outer ? EDGE_FILLET : CUT_FILLET).map(keep);
  });
  const rounded = removers.length ? largest(keep(wasm.Manifold.difference([solid, ...removers])), keep) : solid;
  return { rounded, sharp };
}

/** The finished solid of shape `s` alone, for checking clearances (the caller deletes it). */
export function shapeSolid(wasm: ManifoldToplevel, s: number): Manifold {
  return scoped((keep) => wasm.Manifold.compose([roundedBody(wasm, s, keep).rounded]));
}

export function buildShape(wasm: ManifoldToplevel, s: number): ShapeMesh {
  return scoped((keep) => {
    const { rounded, sharp } = roundedBody(wasm, s, keep);

    const stickers = SHAPES[s].faces.map((face): StickerOutline => {
      const top = keep(rounded.transform(faceToTop(face)));
      const plateau: CrossSection = keep(top.slice(1 - 2e-5));
      const corner = LOOK.stickerCornerMm * MM;
      const shrunk = keep(plateau.offset(-(LOOK.stickerInsetMm * MM + corner), 'Round', 2, 24));
      const round = keep(shrunk.offset(corner, 'Round', 2, 24));
      const clean = keep(round.simplify(0.04 * MM));
      const polys = clean.toPolygons();
      if (polys.length !== 1) throw new Error(`${SHAPES[s].name}: sticker in ${polys.length} parts`);
      return { face, outline: polys[0].map((p): P2 => [p[0], p[1]]), plateauArea: plateau.area() };
    });

    return { body: bodyData(rounded.getMesh(), sharp.surfaces, sharp.prims), stickers, volume: rounded.volume() };
  });
}
