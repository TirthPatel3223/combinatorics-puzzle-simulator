/**
 * Meshes of the six piece shapes, built with manifold-3d (mesh booleans in WebAssembly).
 *
 * A piece's part of the shell is a convex cell of the eight cut planes inside the cube, rounded by
 * placing a ball at every vertex of the shrunk cell and taking the hull, less the hollow middle (and,
 * for a centre, its window). Its part of the inner ball is the ball cut by the eight cones. Every cut
 * is moved half the piece gap into the piece, so neighbours never touch.
 *
 * A shell piece also carries a floor under its edges (see BACKING in config.ts), which does overlap its
 * neighbours' floors: it is what stops the ball showing through the grooves.
 *
 * A shell sticker is the piece's outline on a face of the sharp cube, pulled in and rounded at the
 * corners. A ball sticker is a curved patch of the sphere.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { Plane } from '../../puzzle/planes';
import { polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, cross, dot, normalize, scale } from '../../puzzle/vec';
import { type BodyData, type MeshData, bodyData } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import {
  BACKING,
  BALL_RADIUS,
  CORE_RADIUS,
  CUT,
  type FaceId,
  INNER_ANGLE_DEG,
  LOOK,
  MM,
  SHELL_RADIUS,
  WINDOW_HALF,
  WINDOW_ROUND,
} from '../config';
import { CORNERS, FACE_NORMAL } from '../geometry';
import { type Layer, type PieceKind, SHAPES, type Shape } from '../pieces';

export interface StickerData extends MeshData {
  /** Face of the shape (own frame) the sticker is on. */
  readonly face: FaceId;
  readonly layer: Layer;
  /** Unit vertex normals. */
  readonly normals: Float32Array;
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
  readonly cutRound: number;
  readonly margin: number;
  readonly cornerRadius: number;
  readonly lift: number;
  /** Segments around a sphere or a cone. */
  readonly segments: number;
}

export function defaultCsgOptions(): CsgOptions {
  return {
    gap: LOOK.gapMm * MM,
    boxRound: LOOK.boxRoundMm * MM,
    cutRound: LOOK.cutRoundMm * MM,
    margin: LOOK.stickerMarginMm * MM,
    cornerRadius: LOOK.stickerCornerMm * MM,
    lift: LOOK.stickerLiftMm * MM,
    segments: 144,
  };
}

type Keep = <M extends { delete(): void }>(m: M) => M;

const RAD = Math.PI / 180;
export const INNER_ANGLE = INNER_ANGLE_DEG * RAD;
const AXES: readonly Vec3[] = CORNERS.map((c) => normalize(c.vertex));

export const SHELL_KINDS: readonly PieceKind[] = ['edge', 'bar', 'centre', 'corner'];
export const BALL_KINDS: readonly PieceKind[] = ['core', 'ballCorner', 'edge'];

/** The window of a centre, as its shadow on the face. */
export function windowSection(wasm: ManifoldToplevel, keep: Keep, grow = 0): CrossSection {
  const half = WINDOW_HALF + grow;
  const r = WINDOW_ROUND + grow;
  const core = keep(wasm.CrossSection.square([2 * (half - r), 2 * (half - r)], true));
  return keep(keep(core.offset(r, 'Round', 2, 96)).rotate(45));
}

/** The hole through a centre on the front face, flared a little at its mouth. */
export function windowHole(wasm: ManifoldToplevel, keep: Keep, chamfer: number): Manifold {
  const straight = keep(keep(windowSection(wasm, keep).extrude(1.2)).translate([0, 0, 0.3]));
  if (chamfer <= 0) return straight;
  const slab = (z: number, grow: number) =>
    keep(keep(windowSection(wasm, keep, grow).extrude(1e-4)).translate([0, 0, z]));
  const mouth = keep(wasm.Manifold.hull([slab(1 - chamfer, 0), slab(1 + 1e-3, chamfer)]));
  return keep(straight.add(mouth));
}

/** The half-spaces of a shell cell: the cube, and either side of the eight cuts, moved in by `shrink`. */
function cellPlanes(caps: readonly number[], shrinkCut: number, shrinkFace: number): Plane[] {
  const planes: Plane[] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const s of [1, -1]) {
      const n: [number, number, number] = [0, 0, 0];
      n[axis] = s;
      planes.push({ n, d: 1 - shrinkFace });
    }
  }
  const depth = CUT / Math.sqrt(3);
  AXES.forEach((a, k) => {
    planes.push(caps.includes(k) ? { n: scale(a, -1), d: -depth - shrinkCut } : { n: a, d: depth - shrinkCut });
  });
  return planes;
}

function vertices(planes: readonly Plane[]): Vec3[] {
  const poly = polyhedronFromPlanes(planes);
  if (!poly) throw new Error('empty cell');
  return [...poly.vertices];
}

function roundedBox(wasm: ManifoldToplevel, keep: Keep, r: number): Manifold {
  if (r <= 0) return keep(wasm.Manifold.cube([2, 2, 2], true));
  const ball = keep(wasm.Manifold.sphere(r, 48));
  const corners: Manifold[] = CORNERS.map((c) => keep(ball.translate([...scale(c.vertex, 1 - r)])));
  return keep(wasm.Manifold.hull(corners));
}

/**
 * The shell part of a shape; with no gap and no rounding it is the exact cell. `grow` moves the cube's
 * faces out (exact cell only), for outlines that are about to be pulled in again.
 */
export function shellSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  shape: Shape,
  gap: number,
  boxRound: number,
  cutRound: number,
  grow = 0,
): Manifold {
  let solid: Manifold;
  if (cutRound > 0) {
    // The faces keep their place: rounding them with the same ball leaves their flats at the cube.
    const ball = keep(wasm.Manifold.sphere(cutRound, 24));
    const centres = vertices(cellPlanes(shape.caps, gap / 2 + cutRound, cutRound));
    const balls = centres.map((v) => keep(ball.translate([...v])));
    solid = keep(keep(wasm.Manifold.hull(balls)).intersect(roundedBox(wasm, keep, boxRound)));
  } else {
    solid = keep(wasm.Manifold.hull(vertices(cellPlanes(shape.caps, gap / 2, -grow)).map((v) => [...v] as [number, number, number])));
  }
  solid = keep(solid.subtract(keep(wasm.Manifold.sphere(SHELL_RADIUS, 128))));
  if (shape.kind === 'centre') solid = keep(solid.subtract(windowHole(wasm, keep, cutRound)));
  return solid;
}

/**
 * The floor under a shell piece: the shape's cell, grown past its cuts, within a thin spherical band.
 * It turns with the piece, and a turn slides the floors along each other about the cut's own axis, so
 * the grooves stay covered part way through too.
 */
export function backingSolid(wasm: ManifoldToplevel, keep: Keep, shape: Shape): Manifold {
  // each kind at its own radius, so that overlapping floors never lie in the same surface
  const step = SHELL_KINDS.indexOf(shape.kind) * 4e-4;
  const cell = keep(
    wasm.Manifold.hull(vertices(cellPlanes(shape.caps, -BACKING.grow, 0)).map((v) => [...v] as [number, number, number])),
  );
  const outer = keep(wasm.Manifold.sphere(BACKING.outer - step, 128));
  const inner = keep(wasm.Manifold.sphere(BACKING.inner + step, 128));
  let floor = keep(keep(cell.intersect(outer)).subtract(inner));
  if (shape.kind === 'centre') floor = keep(floor.subtract(windowHole(wasm, keep, 0)));
  return largest(keep, floor);
}

/** The cone of half-angle INNER_ANGLE about the unit vector `axis`, its apex moved `shift` along it. */
function cone(wasm: ManifoldToplevel, keep: Keep, axis: Vec3, shift: number, segments: number): Manifold {
  const h = 1.5;
  const up = keep(keep(keep(wasm.Manifold.cylinder(h, h * Math.tan(INNER_ANGLE), 0, segments)).translate([0, 0, -h])).mirror([0, 0, 1]));
  const ref: Vec3 = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, axis));
  const w = cross(axis, u);
  const p = scale(axis, shift);
  return keep(up.transform([u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, axis[0], axis[1], axis[2], 0, p[0], p[1], p[2], 1]));
}

/** The ball part of a shape. */
export function ballSolid(wasm: ManifoldToplevel, keep: Keep, shape: Shape, gap: number, segments: number): Manifold {
  const shift = gap / 2 / Math.sin(INNER_ANGLE);
  let solid = keep(wasm.Manifold.sphere(BALL_RADIUS, segments));
  if (shape.kind !== 'core') solid = keep(solid.subtract(keep(wasm.Manifold.sphere(CORE_RADIUS + gap, segments))));
  AXES.forEach((axis, k) => {
    solid = shape.caps.includes(k)
      ? keep(solid.intersect(cone(wasm, keep, axis, shift, segments)))
      : keep(solid.subtract(cone(wasm, keep, axis, -shift, segments)));
  });
  if (shape.kind === 'core') solid = keep(solid.add(keep(wasm.Manifold.sphere(CORE_RADIUS, segments))));
  return solid;
}

/** The largest connected part: the cuts can leave crumbs where two of them only touch. */
function largest(keep: Keep, solid: Manifold): Manifold {
  const parts = solid.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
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
  return { m, inv };
}

/** `cell` is the exact cell with the cube's faces moved out by half the gap. */
function shellSticker(wasm: ManifoldToplevel, keep: Keep, cell: Manifold, face: FaceId, opts: CsgOptions): StickerData {
  const normal = FACE_NORMAL[face];
  const { m, inv } = faceToTop(normal);
  const section = keep(keep(cell.transform(m)).slice(1 - 1e-4));
  const corner = opts.cornerRadius;
  // Pull in by half the gap, the margin and the corner radius, then grow by the radius: rounded
  // corners, the margin from every side of the piece (the cube's edges were moved out to match).
  const inset = opts.gap / 2 + opts.margin + corner;
  const pulled = keep(section.offset(-inset, 'Round', 2, 96));
  const outline: CrossSection = keep(pulled.offset(corner, 'Round', 2, 96));
  const parts = outline.decompose().map(keep).filter((p) => p.area() > 1e-3);
  const polys = parts.flatMap((p) => p.toPolygons());
  const flat: Vec2[] = polys.flat();
  const tris = wasm.triangulate(polys, 1e-9);
  const positions = new Float32Array(flat.length * 3);
  const normals = new Float32Array(flat.length * 3);
  flat.forEach((p, i) => {
    positions.set(inv([p[0], p[1], 1 + opts.lift]), 3 * i);
    normals.set(normal, 3 * i);
  });
  const indices = new Uint32Array(tris.length * 3);
  tris.forEach((t, i) => indices.set(t, 3 * i));
  const area = parts.reduce((a, p) => a + p.area(), 0);
  return { face, layer: 'shell', positions, normals, indices, contours: parts.length, area };
}

const angle = (a: Vec3, b: Vec3): number => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

/** Maximum with the corner where the two meet rounded off over `k`. */
function smoothMax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

/**
 * Where a ball sticker is: `outside` is an angle that is negative inside it, and `seed` a direction
 * well inside it, from which its outline is traced.
 */
export function ballStickerRegion(shape: Shape, face: FaceId): { outside: (d: Vec3) => number; seed: Vec3 } {
  const n = FACE_NORMAL[face];
  const margin = (shape.kind === 'core' ? LOOK.ballCentreMarginDeg : LOOK.ballMarginDeg) * RAD;
  const round = LOOK.ballStickerCornerDeg * RAD;
  const limits: ((d: Vec3) => number)[] = AXES.map((axis, k) =>
    shape.caps.includes(k)
      ? (d: Vec3) => angle(d, axis) - (INNER_ANGLE - margin)
      : (d: Vec3) => INNER_ANGLE + margin - angle(d, axis),
  );
  let seed: Vec3 = n;
  if (shape.kind === 'ballCorner') {
    const axis = AXES[shape.caps[0]];
    // The screw's side of the lobe.
    limits.push((d) => LOOK.ballCornerInnerDeg * RAD - angle(d, axis));
    // Between the corner direction (54.7° from the face's middle) and the middle.
    seed = normalize(add(scale(n, 1), scale(axis, 1.1)));
  } else if (shape.kind === 'edge') {
    limits.push((d) => angle(d, n) - LOOK.ballEdgeOuterDeg * RAD);
    const mid = normalize(add(AXES[shape.caps[0]], AXES[shape.caps[1]]));
    const towards = normalize(add(mid, scale(n, -dot(mid, n))));
    seed = normalize(add(scale(n, Math.cos(23 * RAD)), scale(towards, Math.sin(23 * RAD))));
  }
  return { outside: (d) => limits.reduce((m, f) => smoothMax(m, f(d), round), -Math.PI), seed };
}

const RAYS = 96;
const RINGS = 8;

/** A curved patch on the ball: rings from the seed out to the outline. */
function ballSticker(shape: Shape, face: FaceId, opts: CsgOptions): StickerData {
  const { outside, seed } = ballStickerRegion(shape, face);
  if (outside(seed) >= 0) throw new Error(`ball sticker seed outside: ${shape.kind} ${face}`);
  const ref: Vec3 = Math.abs(seed[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = normalize(cross(ref, seed));
  const e2 = cross(seed, e1);
  const dir = (a: number, t: number): Vec3 =>
    add(scale(seed, Math.cos(t)), scale(add(scale(e1, Math.cos(a)), scale(e2, Math.sin(a))), Math.sin(t)));

  const reach = Array.from({ length: RAYS }, (_, i) => {
    const a = (2 * Math.PI * i) / RAYS;
    let lo = 0;
    let hi = 0;
    while (outside(dir(a, hi)) < 0 && hi < 1.2) {
      lo = hi;
      hi += 0.02;
    }
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (outside(dir(a, mid)) < 0) lo = mid;
      else hi = mid;
    }
    return lo;
  });

  const radius = BALL_RADIUS + opts.lift;
  const points: Vec3[] = [seed];
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let i = 0; i < RAYS; i++) points.push(dir((2 * Math.PI * i) / RAYS, (reach[i] * ring) / RINGS));
  }
  const at = (ring: number, i: number) => 1 + (ring - 1) * RAYS + (i % RAYS);
  const tris: number[] = [];
  for (let i = 0; i < RAYS; i++) {
    tris.push(0, at(1, i), at(1, i + 1));
    for (let ring = 1; ring < RINGS; ring++) {
      tris.push(at(ring, i), at(ring + 1, i), at(ring + 1, i + 1));
      tris.push(at(ring, i), at(ring + 1, i + 1), at(ring, i + 1));
    }
  }
  const positions = new Float32Array(points.length * 3);
  const normals = new Float32Array(points.length * 3);
  points.forEach((p, i) => {
    positions.set(scale(p, radius), 3 * i);
    normals.set(p, 3 * i);
  });
  let area = 0;
  for (let k = 0; k < tris.length; k += 3) {
    const [a, b, d] = [points[tris[k]], points[tris[k + 1]], points[tris[k + 2]]];
    const x = cross(add(b, scale(a, -1)), add(d, scale(a, -1)));
    area += (Math.hypot(...x) / 2) * radius * radius;
  }
  return { face, layer: 'ball', positions, normals, indices: Uint32Array.from(tris), contours: 1, area };
}

/** Build the body and sticker meshes of one shape (in the shape's own frame). */
export function buildShapeGeometry(wasm: ManifoldToplevel, shape: Shape, opts: CsgOptions = defaultCsgOptions()): ShapeGeometry {
  return scoped((keep) => {
    const hasShell = SHELL_KINDS.includes(shape.kind);
    const hasBall = BALL_KINDS.includes(shape.kind);
    const parts: Manifold[] = [];
    if (hasShell) {
      parts.push(largest(keep, shellSolid(wasm, keep, shape, opts.gap, opts.boxRound, opts.cutRound)));
      parts.push(backingSolid(wasm, keep, shape));
    }
    if (hasBall) parts.push(largest(keep, ballSolid(wasm, keep, shape, opts.gap, opts.segments)));
    const body = keep(wasm.Manifold.compose(parts));

    let volume = 0;
    let cell: Manifold | null = null;
    if (hasShell) {
      volume += shellSolid(wasm, keep, shape, 0, 0, 0).volume();
      cell = shellSolid(wasm, keep, shape, 0, 0, 0, opts.gap / 2);
    }
    if (hasBall) volume += ballSolid(wasm, keep, shape, 0, opts.segments).volume();

    const stickers = shape.stickers.map((s) =>
      s.layer === 'shell' ? shellSticker(wasm, keep, cell!, s.face, opts) : ballSticker(shape, s.face, opts),
    );
    const smooth = keep(body.calculateNormals(0, 35));
    return { body: bodyData(smooth.getMesh(), [], new Map()), stickers, volume };
  });
}

export const buildAllShapes = (wasm: ManifoldToplevel, opts?: CsgOptions): Record<PieceKind, ShapeGeometry> =>
  Object.fromEntries(Object.values(SHAPES).map((s) => [s.kind, buildShapeGeometry(wasm, s, opts)])) as Record<
    PieceKind,
    ShapeGeometry
  >;
