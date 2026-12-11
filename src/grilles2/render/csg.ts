/**
 * Meshes of the five piece shapes, built with manifold-3d (mesh booleans in WebAssembly).
 *
 * A body is the cube (edges rounded) cut by its shape's balls. Every cut is moved half the piece gap
 * into the piece, so neighbours never touch and a turning corner has radial clearance, and the creases
 * are rounded by a rolling ball (render/fillet.ts). A sticker is the shape's outline on a face of the
 * sharp cube, pulled in from the cuts and the cube edges and rounded at the corners.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import {
  type BodyData,
  type FilletOptions,
  type MeshData,
  type Surface,
  bodyData,
  creaseRemovers,
  findCreases,
} from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { type FaceId, LOOK, MM } from '../config';
import { FACE_NORMAL } from '../geometry';
import type { Shape } from '../pieces';

export interface StickerData extends MeshData {
  /** Face of the shape (own frame) the sticker is on. */
  readonly face: FaceId;
  /** Number of separate outlines. */
  readonly contours: number;
  /** Area in units squared. */
  readonly area: number;
}

export interface ShapeGeometry {
  readonly body: BodyData;
  readonly stickers: readonly StickerData[];
  /** Volume of the exact (sharp, gap-free) shape. */
  readonly volume: number;
}

export interface CsgOptions {
  readonly gap: number;
  readonly boxRound: number;
  readonly edgeMargin: number;
  readonly cutMargin: number;
  readonly cornerRadius: number;
  readonly lift: number;
  /** Segments around each cut sphere. */
  readonly segments: number;
  readonly fillet: FilletOptions | null;
}

export function defaultCsgOptions(): CsgOptions {
  return {
    gap: LOOK.gapMm * MM,
    boxRound: LOOK.boxRoundMm * MM,
    edgeMargin: LOOK.stickerEdgeMarginMm * MM,
    cutMargin: LOOK.stickerCutMarginMm * MM,
    cornerRadius: LOOK.stickerCornerMm * MM,
    lift: LOOK.stickerLiftMm * MM,
    segments: 144,
    fillet: {
      outerRadius: LOOK.edgeRoundMm * MM,
      innerRadius: LOOK.cutRoundMm * MM,
      step: LOOK.filletStepMm * MM,
      arcStep: (LOOK.filletArcStepDeg * Math.PI) / 180,
    },
  };
}

type Keep = <M extends { delete(): void }>(m: M) => M;

/** Half the cube's edge, in each direction. */
const HALF: Vec3 = [1, 1, 1];

/** The box with its edges and vertices rounded, as one smooth surface. */
function roundedBoxSurface(r: number): Surface {
  const inner: Vec3 = [HALF[0] - r, HALF[1] - r, HALF[2] - r];
  const q = (p: Vec3): Vec3 => [Math.abs(p[0]) - inner[0], Math.abs(p[1]) - inner[1], Math.abs(p[2]) - inner[2]];
  const sign = (v: number) => (v < 0 ? -1 : 1);
  return {
    kind: 'face',
    outer: true,
    group: 0,
    g: (p) => {
      const d = q(p);
      return Math.hypot(Math.max(d[0], 0), Math.max(d[1], 0), Math.max(d[2], 0)) + Math.min(Math.max(...d), 0) - r;
    },
    n: (p) => {
      const d = q(p);
      const out: Vec3 = [Math.max(d[0], 0) * sign(p[0]), Math.max(d[1], 0) * sign(p[1]), Math.max(d[2], 0) * sign(p[2])];
      if (length(out) > 1e-12) return normalize(out);
      const k = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2;
      return [k === 0 ? sign(p[0]) : 0, k === 1 ? sign(p[1]) : 0, k === 2 ? sign(p[2]) : 0];
    },
  };
}

function roundedBox(wasm: ManifoldToplevel, keep: Keep, r: number): Manifold {
  if (r <= 0) return keep(wasm.Manifold.cube([2 * HALF[0], 2 * HALF[1], 2 * HALF[2]], true));
  const ball = keep(wasm.Manifold.sphere(r, 64));
  const corners: Manifold[] = [];
  for (let i = 0; i < 8; i++) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    corners.push(keep(ball.translate([s[0] * (HALF[0] - r), s[1] * (HALF[1] - r), s[2] * (HALF[2] - r)])));
  }
  return keep(wasm.Manifold.hull(corners));
}

/** A cut sphere as seen by a body inside it (`inside`) or outside it. */
function sphereSurface(c: Vec3, radius: number, inside: boolean, group: number): Surface {
  const s = inside ? 1 : -1;
  return {
    kind: 'cut',
    g: (p) => s * (length(sub(p, c)) - radius),
    n: (p) => scale(normalize(sub(p, c)), s),
    outer: false,
    group,
  };
}

/**
 * A face-slab plane n·x = d (n a unit axis), as seen by a body beyond it (`inside`: n·x > d) or on the
 * other side of it.
 */
function planeSurface(n: Vec3, d: number, inside: boolean, group: number): Surface {
  const s = inside ? 1 : -1;
  return {
    kind: 'cut',
    g: (p) => -s * (dot(n, p) - d),
    n: () => scale(n, -s),
    outer: false,
    group,
  };
}

/** The largest connected part: shrinking the cuts can leave crumbs where two cuts only touch. */
function largest(keep: Keep, solid: Manifold): Manifold {
  const parts = solid.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

interface Solid {
  readonly solid: Manifold;
  readonly surfaces: Surface[];
  /** Which surfaces the triangles of each input primitive (by originalID) lie on. */
  readonly prims: Map<number, readonly number[]>;
}

/** The solid of a shape; `shrink` moves every cut into the piece, `round` rounds the box edges. */
export function shapeSolid(
  wasm: ManifoldToplevel,
  shape: Shape,
  shrink: number,
  round: number,
  segments: number,
  keep: Keep,
): Solid {
  const surfaces: Surface[] = [roundedBoxSurface(round)];
  const prims = new Map<number, readonly number[]>();
  const mark = (m: Manifold, id: number): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), [id]);
    return o;
  };
  let solid = mark(roundedBox(wasm, keep, round), 0);
  for (const cut of shape.cuts) {
    const id = surfaces.length;
    if (cut.kind === 'sphere') {
      const radius = cut.inside ? cut.radius - shrink : cut.radius + shrink;
      surfaces.push(sphereSurface(cut.centre, radius, cut.inside, id));
      const ball = keep(keep(wasm.Manifold.sphere(radius, segments)).translate([...cut.centre]));
      const tool = mark(ball, id);
      solid = keep(cut.inside ? solid.intersect(tool) : solid.subtract(tool));
    } else {
      // No gap at a flat slab cut: it would be a slit straight through the cube, showing the page behind
      // in a face-on view. Pieces slide flat on flat there, and the rounded creases still draw the line.
      const d = cut.offset;
      surfaces.push(planeSurface(cut.normal, d, cut.inside, id));
      // A large cube on the far side of the plane (from the body's side of it).
      const L = 8;
      const centre = scale(cut.normal, d + L / 2);
      const tool = mark(keep(keep(wasm.Manifold.cube([L, L, L], true)).translate([...centre])), id);
      solid = keep(cut.inside ? solid.intersect(tool) : solid.subtract(tool));
    }
  }
  return { solid: largest(keep, solid), surfaces, prims };
}

/** Rotation (column-major 4x4) that maps the unit normal n to +z, and its inverse. */
function faceToTop(n: Vec3) {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  const m: [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] = [
    u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1,
  ];
  const inv = (p: Vec3): Vec3 => [
    u[0] * p[0] + w[0] * p[1] + n[0] * p[2],
    u[1] * p[0] + w[1] * p[1] + n[1] * p[2],
    u[2] * p[0] + w[2] * p[1] + n[2] * p[2],
  ];
  const half = (axis: Vec3) => Math.abs(dot(axis, HALF));
  return { m, inv, halfU: half(u), halfV: half(w), height: Math.abs(dot(n, HALF)) };
}

/** Outlines smaller than this (units²) are crumbs, not stickers. */
const MIN_STICKER = 0.02;

function sticker(wasm: ManifoldToplevel, keep: Keep, exact: Manifold, face: FaceId, opts: CsgOptions): StickerData | null {
  const { m, inv, halfU, halfV, height } = faceToTop(FACE_NORMAL[face]);
  const section = keep(keep(exact.transform(m)).slice(height - 1e-4));
  const corner = opts.cornerRadius;
  const inset = opts.edgeMargin + corner;
  const frame = keep(wasm.CrossSection.square([2 * (halfU - inset), 2 * (halfV - inset)], true));
  // Pull in by margin + corner radius, then grow by the radius: rounded corners at an even margin.
  const pulled = keep(keep(section.offset(-(opts.cutMargin + corner), 'Round', 2, 96)).intersect(frame));
  const outline: CrossSection = keep(pulled.offset(corner, 'Round', 2, 96));
  const parts = outline.decompose().map(keep).filter((p) => p.area() > MIN_STICKER);
  if (!parts.length) return null;
  const polys = parts.flatMap((p) => p.toPolygons());
  const flat: Vec2[] = polys.flat();
  const tris = wasm.triangulate(polys, 1e-9);
  const positions = new Float32Array(flat.length * 3);
  flat.forEach((p, i) => positions.set(inv([p[0], p[1], height + opts.lift]), 3 * i));
  const indices = new Uint32Array(tris.length * 3);
  tris.forEach((t, i) => indices.set(t, 3 * i));
  return { face, positions, indices, contours: parts.length, area: parts.reduce((a, p) => a + p.area(), 0) };
}

/** Build the body and sticker meshes of one shape (in the shape's own frame). */
export function buildShapeGeometry(wasm: ManifoldToplevel, shape: Shape, opts: CsgOptions = defaultCsgOptions()): ShapeGeometry {
  return scoped((keep) => {
    const { solid, surfaces, prims } = shapeSolid(wasm, shape, opts.gap / 2, opts.boxRound, opts.segments, keep);
    let body = solid;
    if (opts.fillet) {
      const removers = findCreases(solid.getMesh(), surfaces, prims).flatMap((c) =>
        creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, opts.fillet!).map((r) => keep(r)),
      );
      if (removers.length) body = largest(keep, keep(wasm.Manifold.difference([solid, ...removers])));
    }
    const exact = shapeSolid(wasm, shape, 0, 0, opts.segments, keep).solid;
    const stickers: StickerData[] = [];
    for (const face of shape.faces) {
      const s = sticker(wasm, keep, exact, face, opts);
      if (s) stickers.push(s);
    }
    return { body: bodyData(body.getMesh(), surfaces, prims), stickers, volume: exact.volume() };
  });
}
