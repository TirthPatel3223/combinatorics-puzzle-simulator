/**
 * Exact CSG solid, rolling-ball fillet, and flush toothed sticker geometry for Meffert's Gear Shift
 * (8-tooth large & 5-tooth small full-depth spherical bevel corner gears + 3-axis ribbed sliding core).
 */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { buildCreasedBodyData } from '../../gear3/render/pieces';
import { Outline, outsideSphere, planeSurface, radialWall } from '../../maltese/render/surfaces';
import { type Mat3, type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import {
  type BodyData,
  type FilletOptions,
  type MeshData,
  type Surface,
  bodyData,
  creaseRemovers,
  findCreases,
  meshData,
} from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { GEAR_PROFILE, SPEC } from '../config';
import { type CornerKind, prototypeBasis } from '../geometry';

export interface StickerMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
}

export interface CornerProtoGeometry {
  readonly body: BodyData;
  readonly pick: MeshData;
  /** 3 planar flush toothed stickers ordered [Y-face, Z-face, X-face] matching CornerSlot.faces. */
  readonly stickers: readonly [StickerMesh, StickerMesh, StickerMesh];
  readonly volume: number;
  readonly sharpVolume: number;
  readonly components: number;
}

export interface GearShiftGeometry {
  readonly large: CornerProtoGeometry;
  readonly small: CornerProtoGeometry;
  readonly coreHub: BodyData;
  readonly coreRails: BodyData;
}

type Keep = <M extends { delete(): void }>(m: M) => M;

const CONE_Z_MIN = 0.22;
const CONE_Z_MAX = 2.6;

export function defaultFillet(): FilletOptions {
  return {
    outerRadius: SPEC.roundOuter,
    innerRadius: SPEC.roundInner,
    step: SPEC.filletStep,
    arcStep: (SPEC.filletArcStepDeg * Math.PI) / 180,
    maxReach: SPEC.stickerInset - 0.008,
    maxTurn: (14 * Math.PI) / 180,
  };
}

function ortho(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(ref, n));
  return [u, cross(n, u)];
}

function halfSpace(wasm: ManifoldToplevel, keep: Keep, n: Vec3, d: number): Manifold {
  const unit = normalize(n);
  const [u, v] = ortho(unit);
  const L = 5;
  const box = keep(keep(wasm.Manifold.cube([2 * L, 2 * L, 2 * L])).translate([-L, -L, -2 * L]));
  return keep(
    box.transform([
      u[0], u[1], u[2], 0,
      v[0], v[1], v[2], 0,
      unit[0], unit[1], unit[2], 0,
      unit[0] * d, unit[1] * d, unit[2] * d, 1,
    ]),
  );
}

/**
 * 2D spherical bevel gear cross-section at z = 1 in the corner's local diagonal frame.
 * Matches the multi-photo fitted cosine-power involute profile from `tools/gear-shift/fit`.
 */
export function bevelGearPoly(kind: CornerKind): Vec2[] {
  const p = GEAR_PROFILE[kind];
  const pts: Vec2[] = [];
  const step = (2 * Math.PI) / p.teeth;
  const halfTip = p.tipFrac * 0.5;
  const halfRoot = p.rootFrac * 0.5;
  const gamma = Math.log(Math.max(0.05, Math.min(0.95, p.flankMid))) / Math.log(0.5);

  for (let k = 0; k < p.teeth; k++) {
    const a0 = p.phaseRad + k * step;
    for (let s = 0; s < p.samplesPerTooth; s++) {
      const u = s / p.samplesPerTooth - 0.5;
      const au = Math.abs(u);
      let h: number;
      if (au <= halfTip) {
        h = 1;
      } else if (au >= 0.5 - halfRoot) {
        h = 0;
      } else {
        const t = Math.max(0, Math.min(1, (au - halfTip) / Math.max(1e-6, 0.5 - halfRoot - halfTip)));
        const sc = 0.5 * (1 + Math.cos(Math.PI * t));
        h = sc ** gamma;
      }
      const alpha = p.rootAngle + (p.tipAngle - p.rootAngle) * h;
      const r = Math.tan(alpha);
      const a = a0 + u * step;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  return pts;
}

/** Radial cone extruded from z0 to z1 with exact scaleTop [z1/z0, z1/z0] around origin. */
function radialCone(region: CrossSection, keep: Keep, z0: number, z1: number): Manifold {
  const k = z1 / z0;
  return keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
}

function basisMat3(x: Vec3, y: Vec3, z: Vec3): Mat3 {
  // Row-major Mat3 whose columns are (x, y, z) for `radialWall`
  return [
    x[0], y[0], z[0],
    x[1], y[1], z[1],
    x[2], y[2], z[2],
  ];
}

function basisMat4(x: Vec3, y: Vec3, z: Vec3): Mat4 {
  // Column-major Mat4 for manifold-3d
  return [
    x[0], x[1], x[2], 0,
    y[0], y[1], y[2], 0,
    z[0], z[1], z[2], 0,
    0, 0, 0, 1,
  ];
}

function sliceSticker(
  wasm: ManifoldToplevel,
  keep: Keep,
  solid: Manifold,
  normal: Vec3,
  dist: number,
  margin: number,
  cornerR: number,
  lift: number,
): StickerMesh {
  const n = normalize(normal);
  const [u, v] = ortho(n);
  const toFace: Mat4 = [u[0], v[0], n[0], 0, u[1], v[1], n[1], 0, u[2], v[2], n[2], 0, 0, 0, 0, 1];
  const aligned = keep(solid.transform(toFace));
  const rawSlice = keep(aligned.slice(dist - 0.002));
  const shrunk = keep(rawSlice.offset(-(margin + cornerR), 'Round', 2, 18));
  const rounded = keep(keep(shrunk.offset(cornerR, 'Round', 2, 18)).simplify(0.0004));
  const polys = rounded.toPolygons();
  const flat: Vec2[] = polys.flat();
  const tris = wasm.triangulate(polys, 1e-8);
  const zLift = dist + lift;
  const positions = new Float32Array(flat.length * 3);
  const normals = new Float32Array(flat.length * 3);
  for (let i = 0; i < flat.length; i++) {
    const [pu, pv] = flat[i]!;
    positions.set(add(add(scale(u, pu), scale(v, pv)), scale(n, zLift)), 3 * i);
    normals.set(n, 3 * i);
  }
  const indices = new Uint32Array(tris.length * 3);
  const at = (idx: number): Vec3 => [positions[3 * idx]!, positions[3 * idx + 1]!, positions[3 * idx + 2]!];
  for (let t = 0; t < tris.length; t++) {
    const tri = tris[t]!;
    const a = at(tri[0]);
    const b = at(tri[1]);
    const c = at(tri[2]);
    // Enforce CCW winding facing outward along `n` so backface culling never drops triangles
    const flip = dot(cross(sub(b, a), sub(c, a)), n) < 0;
    indices[3 * t] = tri[0];
    indices[3 * t + 1] = flip ? tri[2] : tri[1];
    indices[3 * t + 2] = flip ? tri[1] : tri[2];
  }
  return { positions, normals, indices };
}

interface CornerTrackedSolid {
  readonly sharp: Manifold;
  readonly rounded: Manifold;
  readonly surfaces: readonly Surface[];
  readonly prims: ReadonlyMap<number, readonly number[]>;
}

/**
 * Build the tracked Manifold solid (sharp + optional rolling-ball rounded) for either the
 * Large (UFR, 8-tooth) or Small (UFL, 5-tooth) corner prototype.
 */
function buildTrackedCornerSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  kind: CornerKind,
  fillet: FilletOptions | null,
): CornerTrackedSolid {
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  let nextGroup = 0;

  const addSurf = (s: Surface) => surfaces.push(s) - 1;
  const mark = (m: Manifold, ...sIds: number[]): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), sIds);
    return o;
  };

  const h = SPEC.halfSize;
  const b = SPEC.bevel;
  const basis = prototypeBasis(kind);
  const xform = basisMat4(basis.x, basis.y, basis.z);
  const frameM3 = basisMat3(basis.x, basis.y, basis.z);

  // 1. Exact radial spherical bevel-gear cone (simplified slightly so outline normals stay smooth)
  const rawCs = keep(new wasm.CrossSection(bevelGearPoly(kind)));
  const cleanCs = keep(rawCs.simplify(0.0005));
  const polys = cleanCs.toPolygons().map((poly) => poly.map((v) => [v[0], v[1]] as [number, number]));
  const outline = new Outline(polys);
  const sWall = addSurf(radialWall(frameM3, outline, { kind: 'gear-wall', outer: false, group: nextGroup++ }));
  const gearCone = mark(keep(radialCone(cleanCs, keep, CONE_Z_MIN, CONE_Z_MAX).transform(xform)), sWall);

  // 2. Outer cube face planes + edge/vertex bevel planes around this corner's octant
  const sx: 1 | -1 = kind === 'large' ? 1 : -1; // UFR (+1,+1,+1) vs UFL (-1,+1,+1)
  const faceNormals: Vec3[] = [
    [0, 1, 0],
    [0, 0, 1],
    [sx, 0, 0],
  ];
  let solid = gearCone;
  for (const fn of faceNormals) {
    const sid = addSurf(planeSurface(fn, h, { kind: 'face', outer: true, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, fn, h), sid)));
  }

  // Opposite-octant bounding planes (just in case any deep tooth extends past the opposite face — never does, safe guard)
  const oppNormals: Vec3[] = [
    [0, -1, 0],
    [0, 0, -1],
    [-sx, 0, 0],
  ];
  for (const fn of oppNormals) {
    const sid = addSurf(planeSurface(fn, h, { kind: 'opp-face', outer: true, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, fn, h), sid)));
  }

  // 12 cube-edge bevel planes (each cuts the face plateau cleanly at `1 - b` along cube edges)
  const dEdge = (2 * h - b) / Math.SQRT2;
  const edgeNormals: Vec3[] = [
    [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0],
    [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
    [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1],
  ];
  for (const rawN of edgeNormals) {
    const u = normalize(rawN);
    const sid = addSurf(planeSurface(u, dEdge, { kind: 'edge-bevel', outer: true, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, u, dEdge), sid)));
  }

  // Cube-vertex chamfer plane (tiny soft flat at the corner tip before rolling-ball rounding)
  const dCorner = (3 * h - 1.35 * b) / Math.sqrt(3);
  const cornerN = normalize([sx, 1, 1]);
  const sCorner = addSurf(planeSurface(cornerN, dCorner, { kind: 'vertex-bevel', outer: true, group: nextGroup++ }));
  solid = keep(solid.intersect(mark(halfSpace(wasm, keep, cornerN, dCorner), sCorner)));

  // 3. Inner spherical core cavity (r = SPEC.bodyInnerRadius)
  const sInner = addSurf(outsideSphere(SPEC.bodyInnerRadius, { kind: 'core-cavity', outer: false, group: nextGroup++ }));
  const innerHole = mark(keep(wasm.Manifold.sphere(SPEC.bodyInnerRadius, 48)), sInner);
  const sharp = keep(solid.subtract(innerHole));

  if (!fillet) {
    return { sharp, rounded: sharp, surfaces, prims };
  }

  const creases = findCreases(sharp.getMesh(), surfaces, prims);
  const removers = creases.flatMap((c) =>
    creaseRemovers(wasm, surfaces[c.a]!, surfaces[c.b]!, c.points, fillet).map(keep),
  );
  if (!removers.length) {
    return { sharp, rounded: sharp, surfaces, prims };
  }
  const diff = keep(wasm.Manifold.difference([sharp, ...removers]));
  const parts = diff.decompose().map(keep);
  const rounded = parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : diff;
  return { sharp, rounded, surfaces, prims };
}

/** Build the exact Manifold solid for Large (UFR, 8T) or Small (UFL, 5T) prototype (used in tests). */
export function buildCornerPrototypeSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  kind: CornerKind,
  fillet: FilletOptions | null = defaultFillet(),
): { body: Manifold; sharp: Manifold } {
  const built = buildTrackedCornerSolid(wasm, keep, kind, fillet);
  return { body: built.rounded, sharp: built.sharp };
}

/**
 * Build the authentic dark matte 3-axis ribbed sliding core (matching Jim Storer's pulled-apart photo).
 * Fits strictly within r <= 0.545 (< bodyInnerRadius = 0.56) so it clears all 8 rotating gears at every
 * angle while bridging the entire split gap cleanly when pulled apart along X, Y, or Z!
 */
export function buildCoreSolids(
  wasm: ManifoldToplevel,
  keep: Keep,
): { hub: Manifold; rails: Manifold } {
  // Chamfered dark central core block inside r = 0.43
  const c = SPEC.coreRadius * 0.88;
  let hub = keep(wasm.Manifold.cube([2 * c, 2 * c, 2 * c], true));
  const hubSphere = keep(wasm.Manifold.sphere(SPEC.coreRadius, 36));
  hub = keep(hub.intersect(hubSphere));

  // 3 perpendicular ribbed square telescopic sliding rails along X, Y, Z, trimmed to fit r <= 0.54
  const w = SPEC.railHalfWidth * 2;
  const len = 2 * SPEC.railHalfLength;
  const ribW = w * 1.16;
  const ribT = w * 0.36;
  const zRailBase = keep(wasm.Manifold.cube([w, w, len], true));
  const zRibA = keep(wasm.Manifold.cube([ribW, ribT, len * 0.94], true));
  const zRibB = keep(wasm.Manifold.cube([ribT, ribW, len * 0.94], true));
  const zRail = keep(keep(zRailBase.add(zRibA)).add(zRibB));
  const xRail = keep(zRail.rotate([0, 90, 0]));
  const yRail = keep(zRail.rotate([90, 0, 0]));
  const rawRails = keep(keep(zRail.add(xRail)).add(yRail));
  // Clip rails cleanly inside r = 0.535 so no rotating corner cavity (r = 0.56) ever grazes a rail
  const clipBall = keep(wasm.Manifold.sphere(SPEC.bodyInnerRadius - 0.025, 36));
  const rails = keep(rawRails.intersect(clipBall));

  return { hub, rails };
}

function buildCornerProto(
  wasm: ManifoldToplevel,
  keep: Keep,
  kind: CornerKind,
  fillet: FilletOptions | null,
): CornerProtoGeometry {
  const built = buildTrackedCornerSolid(wasm, keep, kind, fillet);
  const xNormal: Vec3 = kind === 'large' ? [1, 0, 0] : [-1, 0, 0];
  // Ordered [Y-face, Z-face, X-face] to match CornerSlot.faces
  const normals: readonly [Vec3, Vec3, Vec3] = [
    [0, 1, 0],
    [0, 0, 1],
    xNormal,
  ];
  const stickers = normals.map((n) =>
    sliceSticker(
      wasm,
      keep,
      built.sharp,
      n,
      SPEC.halfSize,
      SPEC.stickerInset,
      SPEC.stickerRound,
      SPEC.stickerLift,
    ),
  ) as unknown as [StickerMesh, StickerMesh, StickerMesh];

  const roundedMesh = built.rounded.getMesh();
  const sharpMesh = built.sharp.getMesh();
  const body = fillet
    ? bodyData(roundedMesh, built.surfaces, built.prims)
    : buildCreasedBodyData(sharpMesh, 36);

  return {
    body,
    pick: meshData(sharpMesh),
    stickers,
    volume: built.rounded.volume(),
    sharpVolume: built.sharp.volume(),
    components: built.rounded.decompose().length,
  };
}

export function buildGearShiftGeometry(
  wasm: ManifoldToplevel,
  fillet: FilletOptions | null = defaultFillet(),
): GearShiftGeometry {
  return scoped((keep) => {
    const large = buildCornerProto(wasm, keep, 'large', fillet);
    const small = buildCornerProto(wasm, keep, 'small', fillet);
    const { hub, rails } = buildCoreSolids(wasm, keep);
    return {
      large,
      small,
      coreHub: buildCreasedBodyData(hub.getMesh(), 36),
      coreRails: buildCreasedBodyData(rails.getMesh(), 36),
    };
  });
}
