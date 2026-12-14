import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { type Vec3, cross, normalize, scale } from '../../puzzle/vec';
import { type BodyData, type FilletOptions, type MeshData, bodyData, creaseRemovers, findCreases, meshData } from '../../render/fillet';
import { CORE_R, LOOK, MM } from '../config';
import { type CubeFace, FACE_NORMAL, perpBasis } from '../geometry';
import type { Shape } from '../pieces';
import { type ShapeSurfaces, shapeSurfaces } from './surfaces';

/**
 * Meshes of the piece shapes, built with manifold-3d (robust mesh booleans in WebAssembly).
 *
 * Every cut passes through the centre: a cone with its apex there (a ruled surface, so one ring
 * of triangles is exact along its generators) or a plane. Bodies are shrunk by half the piece gap on
 * every cut: an offset cone is the same cone with its apex slid along the axis.
 */

export type { BodyData, MeshData };

export interface StickerData extends MeshData {
  /** Face of the shape (own frame) the sticker is on. */
  readonly face: CubeFace;
}

export interface ShapeGeometry {
  readonly body: BodyData;
  /** The same body with sharp edges: far fewer triangles, used (invisibly) for picking. */
  readonly pick: MeshData;
  readonly stickers: readonly StickerData[];
  /** Volume of the exact (gap-free) shape, for tests. */
  readonly volume: number;
}

export interface CsgOptions {
  readonly gap: number;
  readonly stickerInset: number;
  readonly stickerRadius: number;
  readonly stickerLift: number;
  readonly segments: number;
  /** Rounded edges; null keeps them sharp. */
  readonly fillet: FilletOptions | null;
}

export function defaultCsgOptions(): CsgOptions {
  return {
    gap: LOOK.gapMm * MM,
    stickerInset: LOOK.stickerInsetMm * MM,
    stickerRadius: LOOK.stickerRadiusMm * MM,
    stickerLift: LOOK.stickerLiftMm * MM,
    segments: LOOK.coneSegments,
    fillet: {
      outerRadius: LOOK.edgeRoundMm * MM,
      innerRadius: LOOK.cutRoundMm * MM,
      step: LOOK.filletStepMm * MM,
      arcStep: (LOOK.filletArcStepDeg * Math.PI) / 180,
    },
  };
}

/** Column-major 4x4 that maps +z to `axis` and the origin to `origin`. */
function frameTo(axis: Vec3, origin: Vec3): Mat4 {
  const [u, w] = perpBasis(axis);
  return [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, axis[0], axis[1], axis[2], 0, origin[0], origin[1], origin[2], 1];
}

/** Rotation (column-major 4x4) that maps the unit normal n to +z. */
function faceToTop(n: Vec3): { m: Mat4; inv: (p: Vec3) => Vec3 } {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  // Rows of the rotation are u, w, n (so p -> (u·p, w·p, n·p)); column-major storage.
  const m: Mat4 = [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1];
  const inv = (p: Vec3): Vec3 => [
    u[0] * p[0] + w[0] * p[1] + n[0] * p[2],
    u[1] * p[0] + w[1] * p[1] + n[1] * p[2],
    u[2] * p[0] + w[2] * p[1] + n[2] * p[2],
  ];
  return { m, inv };
}

/** Run `fn` with a list that deletes every WASM object pushed to it afterwards. */
function scoped<T>(fn: (keep: <M extends { delete(): void }>(m: M) => M) => T): T {
  const owned: Array<{ delete(): void }> = [];
  try {
    return fn((m) => {
      owned.push(m);
      return m;
    });
  } finally {
    for (const m of owned) m.delete();
  }
}

/** Records which input primitive (by manifold originalID) carries which analytic surfaces. */
interface Tracking {
  readonly surfaces: ShapeSurfaces;
  readonly prims: Map<number, readonly number[]>;
}

/**
 * The solid of a shape. `shrink` moves every cut surface into the piece by that distance (the cube
 * faces stay put), which leaves the gap between neighbouring pieces. With `track`, each primitive
 * is marked so the triangles of the result can be traced back to their surface. Surface indices
 * follow `shapeSurfaces`: the cube, then the bounds in order, then the core.
 */
function shapeSolid(
  wasm: ManifoldToplevel,
  shape: Shape,
  shrink: number,
  segments: number,
  keep: <M extends { delete(): void }>(m: M) => M,
  track?: Tracking,
): Manifold {
  const { Manifold } = wasm;
  const L = 3.2; // cone length: reaches past every cube point
  const mark = (m: Manifold, entry: number): Manifold => {
    if (!track) return m;
    const o = keep(m.asOriginal());
    track.prims.set(o.originalID(), track.surfaces.byConstraint[entry]);
    return o;
  };
  let solid = mark(keep(Manifold.cube([2, 2, 2], true)), 0);
  const { bounds } = shape.region;
  bounds.forEach((b, i) => {
    if (b.c > 0) {
      const sin = Math.sqrt(1 - b.c * b.c);
      const slide = shrink / sin; // offset cone = same cone with the apex slid along the axis
      const apex = b.side > 0 ? slide : -slide;
      const cone = keep(Manifold.cylinder(L, 0, (L * sin) / b.c, segments));
      const placed = mark(keep(cone.transform(frameTo(b.n, scale(b.n, apex)))), i + 1);
      solid = keep(b.side > 0 ? solid.intersect(placed) : solid.subtract(placed));
    } else {
      // The half space side * n·p > shrink, as a big box.
      const n = scale(b.n, b.side);
      const box = keep(keep(Manifold.cube([8, 8, 4], true)).translate([0, 0, 2]));
      const placed = mark(keep(box.transform(frameTo(n, scale(n, shrink)))), i + 1);
      solid = keep(solid.intersect(placed));
    }
  });
  solid = keep(solid.subtract(mark(keep(Manifold.sphere(CORE_R + shrink, 96)), bounds.length + 1)));
  return solid;
}

/**
 * The plastic body: the shrunk solid with every crease rounded by a rolling ball (see fillet.ts),
 * plus the original-surface lookup needed for its normals.
 */
function roundedBody(
  wasm: ManifoldToplevel,
  shape: Shape,
  opts: CsgOptions,
  keep: <M extends { delete(): void }>(m: M) => M,
): { body: Manifold; sharp: Manifold; track: Tracking } {
  const track: Tracking = { surfaces: shapeSurfaces(shape, opts.gap / 2), prims: new Map() };
  const sharp = shapeSolid(wasm, shape, opts.gap / 2, opts.segments, keep, track);
  if (!opts.fillet) return { body: sharp, sharp, track };
  const { surfaces } = track.surfaces;
  const removers = findCreases(sharp.getMesh(), surfaces, track.prims).flatMap((c) =>
    creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, opts.fillet!).map((m) => keep(m)),
  );
  if (!removers.length) return { body: sharp, sharp, track };
  return { body: keep(wasm.Manifold.difference([sharp, ...removers])), sharp, track };
}

/** Build the body and sticker meshes of one shape (in the shape's own frame). */
export function buildShapeGeometry(wasm: ManifoldToplevel, shape: Shape, opts: CsgOptions): ShapeGeometry {
  return scoped((keep) => {
    const { body, sharp, track } = roundedBody(wasm, shape, opts, keep);
    const exact = shapeSolid(wasm, shape, 0, opts.segments, keep);
    const stickers: StickerData[] = [];
    for (const face of shape.stickerFaces) {
      const n = FACE_NORMAL[face];
      const { m, inv } = faceToTop(n);
      const top = keep(exact.transform(m));
      const section = keep(top.slice(1 - 1e-4));
      // Inset by margin + radius, then grow by the radius: rounded corners at a uniform margin. A piece
      // whose face is only a millimetre or two wide (the corners of this puzzle) gets a smaller margin
      // instead of no sticker at all.
      let polys: Vec2[][] = [];
      for (const k of [1, 0.5, 0.25, 0.12]) {
        const sticker: CrossSection = keep(
          keep(section.offset(-(opts.stickerInset + opts.stickerRadius) * k, 'Round', 2, 48)).offset(opts.stickerRadius * k, 'Round', 2, 48),
        );
        polys = sticker.toPolygons();
        if (polys.length) break;
      }
      if (!polys.length) continue;
      const flat: Vec2[] = polys.flat();
      const tris = wasm.triangulate(polys, 1e-9);
      const positions = new Float32Array(flat.length * 3);
      flat.forEach((p, i) => {
        const q = inv([p[0], p[1], 1 + opts.stickerLift]);
        positions[3 * i] = q[0];
        positions[3 * i + 1] = q[1];
        positions[3 * i + 2] = q[2];
      });
      const indices = new Uint32Array(tris.length * 3);
      tris.forEach((t, i) => indices.set(t, 3 * i));
      stickers.push({ face, positions, indices });
    }
    return {
      body: bodyData(body.getMesh(), track.surfaces.surfaces, track.prims),
      pick: meshData(sharp.getMesh()),
      stickers,
      volume: exact.volume(),
    };
  });
}

/** Load manifold-3d. In the browser pass the URL of manifold.wasm; in Node it is found automatically. */
export async function loadManifold(wasmUrl?: string): Promise<ManifoldToplevel> {
  const { default: Module } = await import('manifold-3d');
  const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  wasm.setup();
  return wasm;
}
