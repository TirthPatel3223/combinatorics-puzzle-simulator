/**
 * Meshes of the six piece shapes, built with manifold-3d (mesh booleans in WebAssembly).
 *
 * A body is the cube cut by its shape's balls, shrunk by half the piece gap on every ball, with the
 * creases rounded by a rolling ball (see render/fillet.ts). A sticker is the shape's outline just
 * under the face, pulled in from the cuts and the cube's edges and rounded at the corners.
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
import { CUT_RADIUS, type CubeFaceId, LOOK, MM } from '../config';
import { FACE_NORMAL, sphereCenter } from '../geometry';
import type { PieceShape } from '../pieces';

export interface StickerData extends MeshData {
  /** Face of the shape (own frame) the sticker is on. */
  readonly face: CubeFaceId;
  /** Number of separate outlines (a pinched sticker would have more than one). */
  readonly contours: number;
  /** Area in units squared. */
  readonly area: number;
}

export interface ShapeGeometry {
  readonly body: BodyData;
  readonly stickers: readonly StickerData[];
  /** Volume of the exact (gap-free) shape. */
  readonly volume: number;
}

export interface CsgOptions {
  readonly gap: number;
  readonly outerMargin: number;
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
    outerMargin: LOOK.stickerOuterMarginMm * MM,
    cutMargin: LOOK.stickerCutMarginMm * MM,
    cornerRadius: LOOK.stickerCornerMm * MM,
    lift: LOOK.stickerLiftMm * MM,
    segments: 160,
    fillet: {
      outerRadius: LOOK.edgeRoundMm * MM,
      innerRadius: LOOK.cutRoundMm * MM,
      step: LOOK.filletStepMm * MM,
      arcStep: (LOOK.filletArcStepDeg * Math.PI) / 180,
    },
  };
}

type Keep = <M extends { delete(): void }>(m: M) => M;

/** A ball of the given radius on axis `axis`. */
function ball(wasm: ManifoldToplevel, keep: Keep, axis: number, radius: number, segments: number): Manifold {
  const c = sphereCenter(axis);
  return keep(keep(wasm.Manifold.sphere(radius, segments)).translate([c[0], c[1], c[2]]));
}

function faceSurface(face: CubeFaceId, group: number): Surface {
  const n = FACE_NORMAL[face];
  return { kind: 'face', g: (p) => dot(n, p) - 1, n: () => n, outer: true, group };
}

/** A cut sphere as seen by a body inside it (`inside`) or outside it. */
function sphereSurface(axis: number, radius: number, inside: boolean, group: number): Surface {
  const c = sphereCenter(axis);
  const s = inside ? 1 : -1;
  return {
    kind: 'cut',
    g: (p) => s * (length(sub(p, c)) - radius),
    n: (p) => scale(normalize(sub(p, c)), s),
    outer: false,
    group,
  };
}

interface Solid {
  readonly solid: Manifold;
  readonly surfaces: Surface[];
  /** Which surfaces the triangles of each input primitive (by originalID) lie on. */
  readonly prims: Map<number, readonly number[]>;
}

/**
 * The solid of a shape. `shrink` moves every cut into the piece by that distance (the cube faces stay
 * put), which leaves the gap between neighbouring pieces.
 */
export function shapeSolid(wasm: ManifoldToplevel, shape: PieceShape, shrink: number, segments: number, keep: Keep): Solid {
  const surfaces: Surface[] = (Object.keys(FACE_NORMAL) as CubeFaceId[]).map((f, i) => faceSurface(f, i));
  const prims = new Map<number, readonly number[]>();
  const mark = (m: Manifold, ids: readonly number[]): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), ids);
    return o;
  };
  let solid = mark(keep(wasm.Manifold.cube([2, 2, 2], true)), [0, 1, 2, 3, 4, 5]);
  const cut = (axis: number, inside: boolean) => {
    const radius = inside ? CUT_RADIUS - shrink : CUT_RADIUS + shrink;
    const id = surfaces.length;
    surfaces.push(sphereSurface(axis, radius, inside, id));
    const tool = mark(ball(wasm, keep, axis, radius, segments), [id]);
    solid = keep(inside ? solid.intersect(tool) : solid.subtract(tool));
  };
  for (const k of shape.inside) cut(k, true);
  for (const k of shape.outside) cut(k, false);
  return { solid, surfaces, prims };
}

/** Rotation (column-major 4x4) that maps the unit normal n to +z, and its inverse. */
function faceToTop(n: Vec3): { m: [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]; inv: (p: Vec3) => Vec3 } {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  return {
    m: [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1],
    inv: (p) => [
      u[0] * p[0] + w[0] * p[1] + n[0] * p[2],
      u[1] * p[0] + w[1] * p[1] + n[1] * p[2],
      u[2] * p[0] + w[2] * p[1] + n[2] * p[2],
    ],
  };
}

/** Radius of the largest circle that fits in a section. */
function inradius(keep: Keep, section: CrossSection): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (keep(section.offset(-mid, 'Round', 2, 32)).isEmpty()) hi = mid;
    else lo = mid;
  }
  return lo;
}

function sticker(
  wasm: ManifoldToplevel,
  keep: Keep,
  exact: Manifold,
  face: CubeFaceId,
  opts: CsgOptions,
): StickerData | null {
  const { m, inv } = faceToTop(FACE_NORMAL[face]);
  const section = keep(keep(exact.transform(m)).slice(1 - 1e-4));
  // The real sticker set keeps the same black rim everywhere except on its smallest triangle, whose
  // margin and rounding are smaller in proportion (measured areas: tools/andromeda/sticker_areas.py).
  const room = inradius(keep, section);
  const margin = Math.min(opts.cutMargin, 0.55 * room);
  const corner = Math.min(opts.cornerRadius, 0.35 * (room - margin));
  const half = 1 - opts.outerMargin - corner;
  const frame = keep(wasm.CrossSection.square([2 * half, 2 * half], true));
  // Pull in by margin + corner radius, then grow by the radius: rounded corners at an even margin.
  const pulled = keep(keep(section.offset(-(margin + corner), 'Round', 2, 64)).intersect(frame));
  const outline: CrossSection = keep(pulled.offset(corner, 'Round', 2, 64));
  const polys = outline.toPolygons();
  if (!polys.length) return null;
  const flat: Vec2[] = polys.flat();
  const tris = wasm.triangulate(polys, 1e-9);
  const positions = new Float32Array(flat.length * 3);
  flat.forEach((p, i) => positions.set(inv([p[0], p[1], 1 + opts.lift]), 3 * i));
  const indices = new Uint32Array(tris.length * 3);
  tris.forEach((t, i) => indices.set(t, 3 * i));
  return { face, positions, indices, contours: polys.length, area: outline.area() };
}

/** Build the body and sticker meshes of one shape (in the shape's own frame). */
export function buildShapeGeometry(wasm: ManifoldToplevel, shape: PieceShape, opts: CsgOptions): ShapeGeometry {
  return scoped((keep) => {
    const { solid, surfaces, prims } = shapeSolid(wasm, shape, opts.gap / 2, opts.segments, keep);
    let body = solid;
    if (opts.fillet) {
      const removers = findCreases(solid.getMesh(), surfaces, prims).flatMap((c) =>
        creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, opts.fillet!).map((r) => keep(r)),
      );
      if (removers.length) body = keep(wasm.Manifold.difference([solid, ...removers]));
    }
    const exact = shapeSolid(wasm, shape, 0, opts.segments, keep).solid;
    const stickers: StickerData[] = [];
    for (const face of shape.faces) {
      const s = sticker(wasm, keep, exact, face, opts);
      if (s) stickers.push(s);
    }
    return { body: bodyData(body.getMesh(), surfaces, prims), stickers, volume: exact.volume() };
  });
}
