/**
 * Exact CSG solid, rolling-ball fillet, and flush toothed sticker geometry for
 * Calvin's Puzzle Bram & Oskar Gear 2×2 (Original 20:7) & Gear 2×2 Plus (20:6 + exposed sliders).
 *
 * Every exterior solid (20-tooth corners, 7T/6T bevel gears, and Plus curved slider bars) is a
 * full-depth spherical bevel cone sliced flush by the bevelled outer cube [-1, +1]³, rounded with
 * rolling-ball fillets + analytic normals, with flush stickers sliced directly from the cube faces.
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
import { BRAM_SPECS, type BramGearSpec, type BramVariant, CUBE_HALF, type ToothProfile } from '../config';

export interface StickerMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly polygons: number;
}

export interface BramGear2Geometry {
  readonly spec: BramGearSpec;
  readonly cornerBody: BodyData;
  readonly cornerPick: MeshData;
  /** 3 planar stickers on prototype corner UFR ordered [U (+Y), F (+Z), R (+X)]. */
  readonly cornerStickers: readonly [StickerMesh, StickerMesh, StickerMesh];
  readonly cornerVolume: number;
  readonly cornerSharpVolume: number;
  readonly cornerComponents: number;
  readonly gearBody: BodyData;
  readonly gearPick: MeshData;
  /** Full flush 7-tooth or 6-tooth cog sticker on gear outer face (in FL local gear frame). */
  readonly gearSticker: StickerMesh;
  readonly gearVolume: number;
  readonly gearSharpVolume: number;
  readonly gearComponents: number;
  /** Exposed curved equatorial slider bar & sticker (in FL local carrier frame; Plus only). */
  readonly sliderBody: BodyData | null;
  readonly sliderPick: MeshData | null;
  readonly sliderSticker: StickerMesh | null;
  readonly sliderVolume: number;
  readonly sliderComponents: number;
  readonly core: BodyData;
}

type Keep = <M extends { delete(): void }>(m: M) => M;

const CONE_Z_MIN = 0.22;
const CONE_Z_MAX = 2.6;

export function defaultFillet(spec: BramGearSpec): FilletOptions {
  return {
    outerRadius: spec.roundOuter,
    innerRadius: spec.roundInner,
    step: spec.filletStep,
    arcStep: (spec.filletArcStepDeg * Math.PI) / 180,
    maxReach: Math.min(spec.cornerStickerInset, spec.gearStickerInset) - 0.004,
    maxTurn: (16 * Math.PI) / 180,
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

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function evalToothH(u: number, tipFrac: number, rootFrac: number, flankMid: number): number {
  const au = Math.abs(u);
  const ht = tipFrac * 0.5;
  const hr = rootFrac * 0.5;
  if (au <= ht) return 1;
  if (au >= 0.5 - hr) return 0;
  const t = Math.max(0, Math.min(1, (au - ht) / Math.max(1e-6, 0.5 - hr - ht)));
  const p = Math.log(0.5) / Math.log(Math.max(0.05, Math.min(0.95, flankMid)));
  return 1 - smoothstep(t ** p);
}

/**
 * 2D cone cross-section at z_cone = 1 for a spherical bevel gear (gear or corner ring).
 * If `invertElev` is true, `rootAngle` and `tipAngle` are elevations above the equator y = 0,
 * so the polar angle from +Y is π/2 - elev and r = cot(elev) = 1 / tan(elev).
 */
function bevelGearPoly(
  prof: ToothProfile,
  phaseRad: number,
  invertElev: boolean,
): Vec2[] {
  const pts: Vec2[] = [];
  const step = (2 * Math.PI) / prof.teeth;
  for (let k = 0; k < prof.teeth; k++) {
    const a0 = phaseRad + k * step;
    for (let s = 0; s < prof.samplesPerTooth; s++) {
      const u = s / prof.samplesPerTooth - 0.5;
      const h = evalToothH(u, prof.tipFrac, prof.rootFrac, prof.flankMid);
      let r: number;
      if (invertElev) {
        const elev = prof.rootAngle - (prof.rootAngle - prof.tipAngle) * h;
        r = 1 / Math.tan(elev);
      } else {
        const alpha = prof.rootAngle + (prof.tipAngle - prof.rootAngle) * h;
        r = Math.tan(alpha);
      }
      const a = a0 + u * step;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  return pts;
}

function radialCone(region: CrossSection, keep: Keep, z0: number, z1: number): Manifold {
  const k = z1 / z0;
  return keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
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
  const shrunk = keep(rawSlice.offset(-(margin + cornerR), 'Round', 2, 16));
  const rounded = keep(keep(shrunk.offset(cornerR, 'Round', 2, 16)).simplify(0.0004));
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
    const flip = dot(cross(sub(b, a), sub(c, a)), n) < 0;
    indices[3 * t] = tri[0];
    indices[3 * t + 1] = flip ? tri[2] : tri[1];
    indices[3 * t + 2] = flip ? tri[1] : tri[2];
  }
  return { positions, normals, indices, polygons: polys.length };
}

interface TrackedSolid {
  readonly sharp: Manifold;
  readonly rounded: Manifold;
  readonly surfaces: readonly Surface[];
  readonly prims: ReadonlyMap<number, readonly number[]>;
}

function applyFillets(
  wasm: ManifoldToplevel,
  keep: Keep,
  sharp: Manifold,
  surfaces: readonly Surface[],
  prims: ReadonlyMap<number, readonly number[]>,
  fillet: FilletOptions | null,
): Manifold {
  if (!fillet) return sharp;
  const creases = findCreases(sharp.getMesh(), surfaces, prims);
  const removers = creases.flatMap((c) =>
    creaseRemovers(wasm, surfaces[c.a]!, surfaces[c.b]!, c.points, fillet).map(keep),
  );
  if (!removers.length) return sharp;
  const diff = keep(wasm.Manifold.difference([sharp, ...removers]));
  const parts = diff.decompose().map(keep);
  return parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : diff;
}

/**
 * Home FL gear azimuth (rad): -22.5° on Original, -27.0° on Plus.
 */
function flHomeAzimuth(spec: BramGearSpec): number {
  return -Math.PI / 8 + spec.evenAzimuthShift;
}

/**
 * Transform a world-space unit normal `nw` into the FL prototype gear's local frame
 * where z_g = (sin φ, 0, cos φ), x_g = (cos φ, 0, -sin φ), y_g = (0, 1, 0).
 */
function worldNormalToFlLocal(nw: Vec3, phiFl: number): Vec3 {
  const s = Math.sin(phiFl);
  const c = Math.cos(phiFl);
  const xg: Vec3 = [c, 0, -s];
  const yg: Vec3 = [0, 1, 0];
  const zg: Vec3 = [s, 0, c];
  return [dot(nw, xg), dot(nw, yg), dot(nw, zg)];
}

function buildTrackedCornerSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  spec: BramGearSpec,
  fillet: FilletOptions | null,
): TrackedSolid {
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  let nextGroup = 0;
  const addSurf = (s: Surface) => surfaces.push(s) - 1;
  const mark = (m: Manifold, ...sIds: number[]): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), sIds);
    return o;
  };

  const h = CUBE_HALF;
  const b = spec.cubeBevel;

  // 1. 20-tooth corner bevel gear cone around +Y: x_c = (0,0,1), y_c = (1,0,0), z_c = (0,1,0)
  // Phase π/20 (9°) puts valleys at 0°, 18°, 36° and teeth at 9°, 27°, 45°!
  const coneToY: Mat4 = [
    0, 0, 1, 0,
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 0, 1,
  ];
  const frameM3: Mat3 = [
    0, 1, 0,
    0, 0, 1,
    1, 0, 0,
  ];
  const rawCs = keep(new wasm.CrossSection(bevelGearPoly(spec.cornerProfile, Math.PI / spec.cornerRingTeeth, true)));
  const cleanCs = keep(rawCs.simplify(0.0005));
  const polys = cleanCs.toPolygons().map((poly) => poly.map((v) => [v[0], v[1]] as [number, number]));
  const sWall = addSurf(radialWall(frameM3, new Outline(polys), { kind: 'corner-rack', outer: false, group: nextGroup++ }));
  let solid = mark(keep(radialCone(cleanCs, keep, CONE_Z_MIN, CONE_Z_MAX).transform(coneToY)), sWall);

  // 2. Outer cube faces + inner 2×2 seam planes (x >= cornerSeam, z >= cornerSeam)
  const outerFaces: readonly Vec3[] = [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ];
  for (const fn of outerFaces) {
    const sid = addSurf(planeSurface(fn, h, { kind: 'face', outer: true, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, fn, h), sid)));
  }

  const innerPlanes: readonly { n: Vec3; d: number }[] = [
    { n: [-1, 0, 0], d: -spec.cornerSeam },
    { n: [0, 0, -1], d: -spec.cornerSeam },
    { n: [0, -1, 0], d: 0 },
  ];
  for (const pl of innerPlanes) {
    const sid = addSurf(planeSurface(pl.n, pl.d, { kind: 'seam', outer: false, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, pl.n, pl.d), sid)));
  }

  // 3. Outer cube edge bevels, inner 2×2 seam bevels & corner vertex chamfer
  const dEdge = (2 * h - b) / Math.SQRT2;
  const edgeNormals: readonly Vec3[] = [
    [1, 1, 0],
    [1, 0, 1],
    [0, 1, 1],
  ];
  for (const rawN of edgeNormals) {
    const u = normalize(rawN);
    const sid = addSurf(planeSurface(u, dEdge, { kind: 'edge-bevel', outer: true, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, u, dEdge), sid)));
  }
  // Inner 2×2 seam bevels: keep mating walls tight at cornerSeam (0.2 mm) while giving the
  // exterior seam edges an authentic glossy bevel matching the real Calvin's 2×2!
  const seamBevel = 0.018;
  const dSeamEdge = (h - spec.cornerSeam - seamBevel) / Math.SQRT2;
  const seamEdgeNormals: readonly Vec3[] = [
    [-1, 1, 0],
    [0, 1, -1],
    [-1, 0, 1],
    [1, 0, -1],
  ];
  for (const rawN of seamEdgeNormals) {
    const u = normalize(rawN);
    const sid = addSurf(planeSurface(u, dSeamEdge, { kind: 'seam-bevel', outer: true, group: nextGroup++ }));
    solid = keep(solid.intersect(mark(halfSpace(wasm, keep, u, dSeamEdge), sid)));
  }
  const dCorner = (3 * h - 1.35 * b) / Math.sqrt(3);
  const cornerN = normalize([1, 1, 1]);
  const sCorner = addSurf(planeSurface(cornerN, dCorner, { kind: 'vertex-bevel', outer: true, group: nextGroup++ }));
  solid = keep(solid.intersect(mark(halfSpace(wasm, keep, cornerN, dCorner), sCorner)));

  // 4. Inner spherical core cavity
  const sInner = addSurf(outsideSphere(spec.bodyInnerRadius, { kind: 'core-cavity', outer: false, group: nextGroup++ }));
  const innerHole = mark(keep(wasm.Manifold.sphere(spec.bodyInnerRadius, 44)), sInner);
  const sharp = keep(solid.subtract(innerHole));

  const rounded = applyFillets(wasm, keep, sharp, surfaces, prims, fillet);
  return { sharp, rounded, surfaces, prims };
}

function buildTrackedGearSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  spec: BramGearSpec,
  fillet: FilletOptions | null,
): TrackedSolid {
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  let nextGroup = 0;
  const addSurf = (s: Surface) => surfaces.push(s) - 1;
  const mark = (m: Manifold, ...sIds: number[]): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), sIds);
    return o;
  };

  const h = CUBE_HALF;
  const b = spec.cubeBevel;
  const phiFl = flHomeAzimuth(spec);

  // 1. Exact 7-tooth (Original) or 6-tooth (Plus) radial bevel gear cone in FL local frame
  // Phase π puts Tooth 0 straight LEFT (-x_g, toward x = -1 outer corner edge)!
  const identityM3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const rawCs = keep(new wasm.CrossSection(bevelGearPoly(spec.gearProfile, Math.PI, false)));
  const cleanCs = keep(rawCs.simplify(0.0005));
  const polys = cleanCs.toPolygons().map((poly) => poly.map((v) => [v[0], v[1]] as [number, number]));
  const sWall = addSurf(radialWall(identityM3, new Outline(polys), { kind: 'gear-wall', outer: false, group: nextGroup++ }));
  let solid = mark(radialCone(cleanCs, keep, CONE_Z_MIN, CONE_Z_MAX), sWall);

  // 2. Slice flush with the outer bevelled cube in FL home orientation!
  const nFront = worldNormalToFlLocal([0, 0, 1], phiFl);
  const nLeft = worldNormalToFlLocal([-1, 0, 0], phiFl);
  const nEdge = normalize(worldNormalToFlLocal([-1, 0, 1], phiFl));
  const dEdge = (2 * h - b) / Math.SQRT2;

  const sFront = addSurf(planeSurface(nFront, h, { kind: 'face', outer: true, group: nextGroup++ }));
  solid = keep(solid.intersect(mark(halfSpace(wasm, keep, nFront, h), sFront)));

  const sLeft = addSurf(planeSurface(nLeft, h, { kind: 'side-face', outer: true, group: nextGroup++ }));
  solid = keep(solid.intersect(mark(halfSpace(wasm, keep, nLeft, h), sLeft)));

  const sEdge = addSurf(planeSurface(nEdge, dEdge, { kind: 'edge-bevel', outer: true, group: nextGroup++ }));
  solid = keep(solid.intersect(mark(halfSpace(wasm, keep, nEdge, dEdge), sEdge)));

  // 3. Inner spherical core cavity
  const sInner = addSurf(outsideSphere(spec.bodyInnerRadius, { kind: 'core-cavity', outer: false, group: nextGroup++ }));
  const innerHole = mark(keep(wasm.Manifold.sphere(spec.bodyInnerRadius, 44)), sInner);
  const sharp = keep(solid.subtract(innerHole));

  // Use a slightly gentler fillet on the slender gear tooth tips so tips keep full crisp silhouette
  const gearFillet: FilletOptions | null = fillet
    ? {
        ...fillet,
        outerRadius: Math.min(fillet.outerRadius, 0.012),
        innerRadius: Math.min(fillet.innerRadius, 0.008),
        maxReach: spec.gearStickerInset - 0.003,
      }
    : null;
  const rounded = applyFillets(wasm, keep, sharp, surfaces, prims, gearFillet);
  return { sharp, rounded, surfaces, prims };
}

function buildTrackedSliderSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  spec: BramGearSpec,
  fillet: FilletOptions | null,
): TrackedSolid | null {
  const sl = spec.sliderProfile;
  if (!sl) return null;

  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  let nextGroup = 0;
  const addSurf = (s: Surface) => surfaces.push(s) - 1;
  const mark = (m: Manifold, ...sIds: number[]): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), sIds);
    return o;
  };

  const h = CUBE_HALF;
  const phiFl = flHomeAzimuth(spec); // -27°
  // In world coordinates on F face (z = 1), the FL slider spans:
  //   x in [-tan(phiOut), -tan(phiIn)]  (left of x = 0 seam)
  //   elev in [-elevAngle, +elevAngle]
  // Build the spherical wedge directly in world coords, subtract the FL gear clearance cone,
  // intersect with z <= 1 and r >= bodyInnerRadius, then transform into FL local carrier frame!
  const xMin = -Math.tan(sl.phiOut);
  const xMax = -Math.tan(sl.phiIn);
  const wedgePts: Vec2[] = [];
  const N = 20;
  // Counter-clockwise winding: bottom edge left->right, then top edge right->left
  for (let i = 0; i <= N; i++) {
    const x = xMin + (xMax - xMin) * (i / N);
    const y = -Math.tan(sl.elevAngle) * Math.hypot(1, x);
    wedgePts.push([x, y]);
  }
  for (let i = N; i >= 0; i--) {
    const x = xMin + (xMax - xMin) * (i / N);
    const y = Math.tan(sl.elevAngle) * Math.hypot(1, x);
    wedgePts.push([x, y]);
  }

  // Transform world -> FL local frame: rows are (x_g, y_g, z_g)
  const s = Math.sin(phiFl);
  const c = Math.cos(phiFl);
  const worldToFl: Mat4 = [
    c, 0, s, 0,
    0, 1, 0, 0,
    -s, 0, c, 0,
    0, 0, 0, 1,
  ];
  const flFrameM3: Mat3 = [
    c, 0, -s,
    0, 1, 0,
    s, 0, c,
  ];

  // Radial cone along +Z (world) transformed into FL local frame
  const wedgeCs = keep(new wasm.CrossSection(wedgePts));
  const wedgePolys = wedgeCs.toPolygons().map((poly) => poly.map((v) => [v[0], v[1]] as [number, number]));
  const sWedgeWall = addSurf(
    radialWall(flFrameM3, new Outline(wedgePolys), { kind: 'slider-wall', outer: false, group: nextGroup++ }),
  );
  let solid = mark(keep(radialCone(wedgeCs, keep, CONE_Z_MIN, CONE_Z_MAX).transform(worldToFl)), sWedgeWall);

  // Subtract circular clearance cone around FL gear axle (local +Z) to carve the iconic concave arc!
  const clearR = Math.tan(spec.gearProfile.tipAngle + sl.gearClearAngle);
  const circPts: Vec2[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    circPts.push([clearR * Math.cos(a), clearR * Math.sin(a)]);
  }
  const circCs = keep(new wasm.CrossSection(circPts));
  const circPolys = circCs.toPolygons().map((poly) => poly.map((v) => [v[0], v[1]] as [number, number]));
  const identityM3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const sArc = addSurf(
    radialWall(identityM3, new Outline(circPolys), { kind: 'slider-arc', outer: false, group: nextGroup++ }),
  );
  const gearClearCone = mark(radialCone(circCs, keep, CONE_Z_MIN * 0.8, CONE_Z_MAX * 1.1), sArc);
  solid = keep(solid.subtract(gearClearCone));

  // Slice flush with front cube face (z <= 1 in world -> nFront in FL local)
  const nFront = worldNormalToFlLocal([0, 0, 1], phiFl);
  const sFront = addSurf(planeSurface(nFront, h, { kind: 'face', outer: true, group: nextGroup++ }));
  solid = keep(solid.intersect(mark(halfSpace(wasm, keep, nFront, h), sFront)));

  // Inner spherical core cavity
  const sInner = addSurf(outsideSphere(spec.bodyInnerRadius, { kind: 'core-cavity', outer: false, group: nextGroup++ }));
  const innerHole = mark(keep(wasm.Manifold.sphere(spec.bodyInnerRadius, 44)), sInner);
  const sharp = keep(solid.subtract(innerHole));

  // Gentle fillet on the slender slider bar
  const slFillet: FilletOptions | null = fillet
    ? {
        ...fillet,
        outerRadius: 0.008,
        innerRadius: 0.006,
        maxReach: sl.stickerInset - 0.003,
      }
    : null;
  const rounded = applyFillets(wasm, keep, sharp, surfaces, prims, slFillet);
  return { sharp, rounded, surfaces, prims };
}

export function buildCornerSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  spec: BramGearSpec,
  fillet: FilletOptions | null = defaultFillet(spec),
): { body: Manifold; sharp: Manifold } {
  const built = buildTrackedCornerSolid(wasm, keep, spec, fillet);
  return { body: built.rounded, sharp: built.sharp };
}

export function buildGearSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  spec: BramGearSpec,
  fillet: FilletOptions | null = defaultFillet(spec),
): Manifold {
  return buildTrackedGearSolid(wasm, keep, spec, fillet).rounded;
}

export function buildSliderSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  spec: BramGearSpec,
  fillet: FilletOptions | null = defaultFillet(spec),
): Manifold | null {
  const built = buildTrackedSliderSolid(wasm, keep, spec, fillet);
  return built ? built.rounded : null;
}

export function buildCoreSolid(wasm: ManifoldToplevel, keep: Keep, spec: BramGearSpec): Manifold {
  return keep(wasm.Manifold.sphere(spec.coreRadius, 36));
}

export function buildBramGear2Geometry(
  wasm: ManifoldToplevel,
  variant: BramVariant,
  fillet?: FilletOptions | null,
): BramGear2Geometry {
  const spec = BRAM_SPECS[variant];
  const useFillet = fillet === undefined ? defaultFillet(spec) : fillet;
  return scoped((keep) => {
    const cornerBuilt = buildTrackedCornerSolid(wasm, keep, spec, useFillet);
    const gearBuilt = buildTrackedGearSolid(wasm, keep, spec, useFillet);
    const sliderBuilt = buildTrackedSliderSolid(wasm, keep, spec, useFillet);
    const coreManifold = buildCoreSolid(wasm, keep, spec);

    const cornerNormals: readonly [Vec3, Vec3, Vec3] = [
      [0, 1, 0], // U (plain square)
      [0, 0, 1], // F (toothed rack)
      [1, 0, 0], // R (toothed rack)
    ];
    const cornerStickers = cornerNormals.map((n, i) =>
      sliceSticker(
        wasm,
        keep,
        cornerBuilt.sharp,
        n,
        CUBE_HALF,
        i === 0 ? spec.udStickerInset : spec.cornerStickerInset,
        i === 0 ? spec.udStickerRound : spec.cornerStickerRound,
        spec.stickerLift,
      ),
    ) as unknown as [StickerMesh, StickerMesh, StickerMesh];

    // Flush 7-tooth or 6-tooth cog sticker on the FL gear's cube-sliced outer face
    const nFrontFl = worldNormalToFlLocal([0, 0, 1], flHomeAzimuth(spec));
    const gearSticker = sliceSticker(
      wasm,
      keep,
      gearBuilt.sharp,
      nFrontFl,
      CUBE_HALF,
      spec.gearStickerInset,
      spec.gearStickerRound,
      spec.stickerLift,
    );

    const cRoundedMesh = cornerBuilt.rounded.getMesh();
    const cSharpMesh = cornerBuilt.sharp.getMesh();
    const gRoundedMesh = gearBuilt.rounded.getMesh();
    const gSharpMesh = gearBuilt.sharp.getMesh();

    let sliderBody: BodyData | null = null;
    let sliderPick: MeshData | null = null;
    let sliderSticker: StickerMesh | null = null;
    let sliderVolume = 0;
    let sliderComponents = 0;
    if (sliderBuilt && spec.sliderProfile) {
      const sRoundedMesh = sliderBuilt.rounded.getMesh();
      const sSharpMesh = sliderBuilt.sharp.getMesh();
      sliderBody = useFillet
        ? bodyData(sRoundedMesh, sliderBuilt.surfaces, sliderBuilt.prims)
        : buildCreasedBodyData(sSharpMesh, 36);
      sliderPick = meshData(sSharpMesh);
      sliderSticker = sliceSticker(
        wasm,
        keep,
        sliderBuilt.sharp,
        nFrontFl,
        CUBE_HALF,
        spec.sliderProfile.stickerInset,
        spec.sliderProfile.stickerRound,
        spec.stickerLift,
      );
      sliderVolume = sliderBuilt.rounded.volume();
      sliderComponents = sliderBuilt.rounded.decompose().length;
    }

    return {
      spec,
      cornerBody: useFillet
        ? bodyData(cRoundedMesh, cornerBuilt.surfaces, cornerBuilt.prims)
        : buildCreasedBodyData(cSharpMesh, 36),
      cornerPick: meshData(cSharpMesh),
      cornerStickers,
      cornerVolume: cornerBuilt.rounded.volume(),
      cornerSharpVolume: cornerBuilt.sharp.volume(),
      cornerComponents: cornerBuilt.rounded.decompose().length,
      gearBody: useFillet
        ? bodyData(gRoundedMesh, gearBuilt.surfaces, gearBuilt.prims)
        : buildCreasedBodyData(gSharpMesh, 36),
      gearPick: meshData(gSharpMesh),
      gearSticker,
      gearVolume: gearBuilt.rounded.volume(),
      gearSharpVolume: gearBuilt.sharp.volume(),
      gearComponents: gearBuilt.rounded.decompose().length,
      sliderBody,
      sliderPick,
      sliderSticker,
      sliderVolume,
      sliderComponents,
      core: buildCreasedBodyData(coreManifold.getMesh(), 40),
    };
  });
}
