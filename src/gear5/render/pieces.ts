/**
 * Exact CSG solids, rolling-ball fillets, analytical normals, and calibrated stickers for
 * Oskar van Deventer's / CubeTwist Geared 5×5×5 (`75 mm`).
 *
 * Piece taxonomy (`prototype grids` in PROTO_GRID):
 *   - `core`: spherical core ball (R = 0.618).
 *   - `center` (`2`, `[0,0,2]`): raised inner tile + recessed 16-tooth bevel crown + axle.
 *   - `midge` (`4`, `[2,0,2]`): dual-face conical bevel gear teeth + side teeth + core arch `42`.
 *   - `corner` (`3`, `[2,2,2]`): tri-face conical bevel gear teeth + stalk `33` + slider foot `32`.
 *   - `xcenter` (`[1,1,2]`): square post + stepped shoulder + inner-track foot.
 *   - `tcenter` (`5`, `[0,1,2]`): carrier rail + two asymmetric inner `53` bullet wedges.
 *   - `tcenterPinion` (`51`): 4-petal spinning `+` pinion mounted on `5`.
 *   - `wing` (`52`, `[2,1,2]`): pivot-centered 4-flute wing gear + two `T` stickers.
 *   - `wingCarrier`: origin-centered carrier slider + two outer `53` bullet wedges.
 */

import type { Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import {
  Outline,
  insideSphere,
  planeSurface,
  prismWall,
  radialWall,
} from '../../maltese/render/surfaces';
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
import { SPEC } from '../config';
import type { PieceKind } from '../geometry';

export interface StickerMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly polygons: number;
}

export interface PieceProtoData {
  readonly body: BodyData;
  readonly pick: MeshData;
  /** Keyed by face normal (`'0,0,1'`), or `'0,0,1#L'` / `'0,0,1#R'` for split twin stickers. */
  readonly stickers: ReadonlyMap<string, StickerMesh>;
}

export interface Gear5Geometry {
  readonly protos: Readonly<Record<PieceKind, PieceProtoData>>;
  readonly wingCarrier: PieceProtoData;
  readonly tcenterPinion: PieceProtoData;
  readonly core: BodyData;
}

export interface Gear5ProtoSolids {
  readonly corner: Manifold;
  readonly midge: Manifold;
  readonly wing: Manifold;
  readonly wingCarrier: Manifold;
  readonly center: Manifold;
  readonly tcenter: Manifold;
  readonly tcenterPinion: Manifold;
  readonly xcenter: Manifold;
}

interface BuiltSolid {
  readonly solid: Manifold;
  readonly surfaces: readonly Surface[];
  readonly prims: ReadonlyMap<number, readonly number[]>;
}

type Keep = <M extends { delete(): void }>(m: M) => M;
type P2 = readonly [number, number];

export function normKey(n: Vec3): string {
  const rx = Math.round(n[0]);
  const ry = Math.round(n[1]);
  const rz = Math.round(n[2]);
  return `${rx === 0 ? 0 : rx},${ry === 0 ? 0 : ry},${rz === 0 ? 0 : rz}`;
}

export function defaultFillet(): FilletOptions {
  return {
    outerRadius: SPEC.roundOuter,
    innerRadius: SPEC.roundInner,
    step: SPEC.filletStep,
    arcStep: (SPEC.filletArcStepDeg * Math.PI) / 180,
    maxReach: 0.009,
  };
}

/** Wrap `keep` so returning/mutating WASM methods (`asOriginal`, single-part `decompose`) never double-delete. */
function makeDedupKeep(baseKeep: Keep): Keep {
  const seen = new Set<unknown>();
  return <M extends { delete(): void }>(m: M): M => {
    if (!seen.has(m)) {
      seen.add(m);
      baseKeep(m);
    }
    return m;
  };
}

function ensureCCW(pts: readonly P2[]): P2[] {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area >= 0 ? [...pts] : [...pts].reverse();
}

function rot90_2d(pts: readonly P2[], k: number): P2[] {
  const n = ((k % 4) + 4) % 4;
  return pts.map(([x, y]) => {
    let px = x;
    let py = y;
    for (let i = 0; i < n; i++) [px, py] = [-py, px];
    return [px, py];
  });
}

function ortho(n: Vec3): [Vec3, Vec3] {
  const up: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(up, n));
  const v = normalize(cross(n, u));
  return [u, v];
}

/** 2D rounded rectangle CCW polygon. */
export function roundedRect2d(cx: number, cy: number, hx: number, hy: number, r: number, segs = 6): P2[] {
  const rr = Math.min(r, hx * 0.98, hy * 0.98);
  const pts: P2[] = [];
  const corners: readonly [number, number, number][] = [
    [cx + hx - rr, cy + hy - rr, 0],
    [cx - hx + rr, cy + hy - rr, Math.PI * 0.5],
    [cx - hx + rr, cy - hy + rr, Math.PI],
    [cx + hx - rr, cy - hy + rr, Math.PI * 1.5],
  ];
  for (const [acx, acy, a0] of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = a0 + (Math.PI * 0.5) * (i / segs);
      pts.push([acx + rr * Math.cos(a), acy + rr * Math.sin(a)]);
    }
  }
  return pts;
}

/** Smooth 4-fold symmetric `+` silhouette for `tcenter` pinion 51. */
function cross51_2d(cx: number, cy: number, hubR: number, armR: number, power: number, buf = 0): P2[] {
  const pts: P2[] = [];
  const nQuad = 14;
  for (let q = 0; q < 4; q++) {
    const a0 = q * Math.PI * 0.5;
    for (let k = 0; k < nQuad; k++) {
      const t = k / nQuad;
      const phi = a0 + t * Math.PI * 0.5;
      const s = Math.abs(Math.cos(2 * (t * Math.PI * 0.5)));
      const r = hubR + (armR - hubR) * (s ** power) + buf;
      pts.push([cx + r * Math.cos(phi), cy + r * Math.sin(phi)]);
    }
  }
  return pts;
}

/** Asymmetric bullet wedge polygon along X from `xFlat` to `xTip`. */
function bullet2dAlongX(
  xFlat: number,
  xTip: number,
  cy: number,
  hwPosBase: number,
  hwNegBase: number,
  hwPosMid: number,
  hwNegMid: number,
  tipYOffset: number,
  expPos: number,
  expNeg: number,
  cornerR = 0.009,
): P2[] {
  const dir = xTip > xFlat ? 1 : -1;
  const L = Math.abs(xTip - xFlat);
  const steps = 18;
  const upper: P2[] = [];
  const lower: P2[] = [];

  const sideOff = (s: number, hwB: number, hwM: number, expN: number): number => {
    const u = s / L;
    if (s < cornerR) {
      const tc = (cornerR - s) / Math.max(1e-6, cornerR);
      return (hwB - cornerR) + cornerR * Math.sqrt(Math.max(0, 1 - tc * tc));
    }
    if (u < 0.42) {
      const tm = (u - cornerR / L) / Math.max(1e-6, 0.42 - cornerR / L);
      return hwB + (hwM - hwB) * tm;
    }
    const tn = (u - 0.42) / 0.58;
    return hwM * Math.sqrt(Math.max(0, 1 - tn ** expN));
  };

  for (let i = 0; i <= steps; i++) {
    const s = (L * i) / steps;
    const u = s / L;
    const px = xFlat + dir * s;
    const yc = cy + tipYOffset * (u ** 2.2);
    upper.push([px, yc + sideOff(s, hwPosBase, hwPosMid, expPos)]);
    lower.push([px, yc - sideOff(s, hwNegBase, hwNegMid, expNeg)]);
  }
  return ensureCCW([...upper, ...lower.reverse()]);
}

/** `T`-wing 2D sticker outline centered around `(cx, yOuter)`, opening inward along `inwardSign`. */
function twing2dInY(cx: number, yOuter: number, inwardSign: number): P2[] {
  const barHW = 0.166;
  const stemL = 0.214;
  // Start inside edge bevel (1 - edgeBevel = 0.989 => d >= 0.013) so the T crossbar sits 100% on flat cube plastic.
  const half: readonly [number, number][] = [
    [0.0, 0.013],
    [barHW - 0.040, 0.013],
    [barHW, 0.020],
    [barHW - 0.006, 0.029],
    [barHW * 0.60, 0.038],
    [0.064, 0.046],
    [0.040, 0.056],
    [0.031, 0.072],
    [0.029, 0.098],
    [0.034, 0.140],
    [0.032, 0.166],
    [0.023, 0.192],
    [0.009, stemL - 0.004],
    [0.0, stemL],
  ];
  const pts: P2[] = [];
  for (const [u, d] of half) pts.push([cx + u, yOuter + inwardSign * d]);
  for (let i = half.length - 2; i >= 1; i--) {
    const [u, d] = half[i]!;
    pts.push([cx - u, yOuter + inwardSign * d]);
  }
  return ensureCCW(pts);
}

/** Triangulate an exact 2D CCW polygon lying on world plane `n·p = dist`. */
function poly2dToStickerMesh(
  wasm: ManifoldToplevel,
  poly2d: readonly P2[],
  u: Vec3,
  v: Vec3,
  n: Vec3,
  dist: number,
  lift: number,
): StickerMesh {
  const ccw = ensureCCW(poly2d);
  const ring = ccw.map(([px, py]) => [px, py] as Vec2);
  const tris = wasm.triangulate([ring], 1e-8);
  const z = dist + lift;
  const positions = new Float32Array(ring.length * 3);
  const normals = new Float32Array(ring.length * 3);
  for (let i = 0; i < ring.length; i++) {
    const [pu, pv] = ring[i]!;
    positions.set(add(add(scale(u, pu), scale(v, pv)), scale(n, z)), 3 * i);
    normals.set(n, 3 * i);
  }
  const indices = new Uint32Array(tris.length * 3);
  const at = (k: number): Vec3 => [positions[3 * k]!, positions[3 * k + 1]!, positions[3 * k + 2]!];
  for (let t = 0; t < tris.length; t++) {
    const tri = tris[t]!;
    const a = at(tri[0]!);
    const b = at(tri[1]!);
    const c = at(tri[2]!);
    const flip = dot(cross(sub(b, a), sub(c, a)), n) < 0;
    indices[3 * t] = tri[0]!;
    indices[3 * t + 1] = flip ? tri[2]! : tri[1]!;
    indices[3 * t + 2] = flip ? tri[1]! : tri[2]!;
  }
  return { positions, normals, indices, polygons: 1 };
}

function halfSpace(wasm: ManifoldToplevel, keep: Keep, n: Vec3, d: number, L = 4.0): Manifold {
  const un = normalize(n);
  const [u, v] = ortho(un);
  const box = keep(keep(wasm.Manifold.cube([2 * L, 2 * L, 2 * L])).translate([-L, -L, -2 * L + d]));
  const m: Mat4 = [u[0], u[1], u[2], 0, v[0], v[1], v[2], 0, un[0], un[1], un[2], 0, 0, 0, 0, 1];
  return keep(box.transform(m));
}

function radialCone(
  wasm: ManifoldToplevel,
  keep: Keep,
  poly: readonly P2[],
  z0: number,
  z1: number,
  simplifyTol = 0.0005,
): Manifold {
  const raw = keep(new wasm.CrossSection([ensureCCW(poly) as Vec2[]]));
  const clean = simplifyTol > 0 ? keep(raw.simplify(simplifyTol)) : raw;
  const k = z1 / z0;
  return keep(keep(keep(clean.scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
}

function offsetFaceCrownCone(
  wasm: ManifoldToplevel,
  keep: Keep,
  poly: readonly P2[],
  z0: number,
  z1: number,
  anchorX: number,
  anchorY: number,
  backScale: number,
  simplifyTol = 0.0005,
): Manifold {
  const shifted = poly.map(([x, y]) => [x - anchorX, y - anchorY] as P2);
  const raw = keep(new wasm.CrossSection([ensureCCW(shifted) as Vec2[]]));
  const clean = simplifyTol > 0 ? keep(raw.simplify(simplifyTol)) : raw;
  const k = 1 / backScale;
  return keep(
    keep(keep(clean.scale([backScale, backScale])).extrude(z1 - z0, 0, 0, [k, k])).translate([anchorX, anchorY, z0]),
  );
}

function outerBevelCube(wasm: ManifoldToplevel, keep: Keep, half = SPEC.halfSize): Manifold {
  let solid = keep(wasm.Manifold.cube([2 * half, 2 * half, 2 * half], true));
  const eb = SPEC.edgeBevel;
  const vb = SPEC.vertexBevel;
  const inv2 = 1 / Math.SQRT2;
  const dEdge = (2 * half - eb) * inv2;
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    solid = keep(solid.intersect(halfSpace(wasm, keep, [a * inv2, b * inv2, 0], dEdge)));
    solid = keep(solid.intersect(halfSpace(wasm, keep, [a * inv2, 0, b * inv2], dEdge)));
    solid = keep(solid.intersect(halfSpace(wasm, keep, [0, a * inv2, b * inv2], dEdge)));
  }
  const inv3 = 1 / Math.sqrt(3);
  const dVtx = (3 * half - vb) * inv3;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        solid = keep(solid.intersect(halfSpace(wasm, keep, [sx * inv3, sy * inv3, sz * inv3], dVtx)));
      }
    }
  }
  return solid;
}

interface SurfaceTracker {
  readonly surfaces: Surface[];
  readonly prims: Map<number, number[]>;
  mark: (m: Manifold, surfIdx: number) => Manifold;
  addSurf: (s: Surface) => number;
}

function makeTracker(keep: Keep): SurfaceTracker {
  const surfaces: Surface[] = [];
  const prims = new Map<number, number[]>();
  const addSurf = (s: Surface) => surfaces.push(s) - 1;
  const mark = (m: Manifold, sid: number): Manifold => {
    const o = keep(m.asOriginal());
    prims.set(o.originalID(), [sid]);
    return o;
  };
  return { surfaces, prims, mark, addSurf };
}

function applyFilletsSafe(
  wasm: ManifoldToplevel,
  keep: Keep,
  sharp: Manifold,
  tracker: SurfaceTracker,
  fillet: FilletOptions | null,
): BuiltSolid {
  if (!fillet) return { solid: sharp, surfaces: tracker.surfaces, prims: tracker.prims };
  const creases = findCreases(sharp.getMesh(), tracker.surfaces, tracker.prims);
  const removers = creases.flatMap((c) =>
    creaseRemovers(wasm, tracker.surfaces[c.a]!, tracker.surfaces[c.b]!, c.points, fillet).map(keep),
  );
  if (!removers.length) return { solid: sharp, surfaces: tracker.surfaces, prims: tracker.prims };
  const diff = keep(wasm.Manifold.difference([sharp, ...removers]));
  const parts = diff.decompose().map(keep);
  const solid = parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : diff;
  return { solid, surfaces: tracker.surfaces, prims: tracker.prims };
}

function clipWithTrackedOuterCube(
  wasm: ManifoldToplevel,
  keep: Keep,
  solid: Manifold,
  tracker: SurfaceTracker,
  nextGroup: { val: number },
  half = SPEC.halfSize,
): Manifold {
  let out = solid;
  const faceNormals: readonly Vec3[] = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
  for (const n of faceNormals) {
    const sid = tracker.addSurf(planeSurface(n, half, { kind: 'face', outer: true, group: nextGroup.val++ }));
    const hs = tracker.mark(halfSpace(wasm, keep, n, half), sid);
    out = keep(out.intersect(hs));
  }
  return keep(out.intersect(outerBevelCube(wasm, keep, half)));
}

/** ---------------- Calibrated 2D Gear Crown Profiles (in z = 1 plane) ---------------- */

function centerFlangePoly2d(): P2[] {
  const root = SPEC.centerRootHalf;
  const sideEdge: P2[] = [
    [-0.195, root],
    [-0.182, root],
    [-0.145, root],
    [-0.115, root],
    [-0.108, root + 0.015],
    [-0.091, SPEC.centerToothTipInner - 0.014],
    [-0.082, SPEC.centerToothTipInner],
    [-0.068, SPEC.centerToothTipInner],
    [-0.059, SPEC.centerToothTipInner - 0.014],
    [-0.042, root + 0.015],
    [-0.035, root],
    [0.035, root],
    [0.042, root + 0.015],
    [0.059, SPEC.centerToothTipInner - 0.014],
    [0.068, SPEC.centerToothTipInner],
    [0.082, SPEC.centerToothTipInner],
    [0.091, SPEC.centerToothTipInner - 0.014],
    [0.108, root + 0.015],
    [0.115, root],
    [0.184, root],
    [0.200, root + 0.025],
    [0.214, SPEC.centerToothTipOuter - 0.012],
    [0.228, SPEC.centerToothTipOuter],
    [0.241, SPEC.centerToothTipOuter - 0.008],
    [0.248, root + 0.025],
    [0.240, 0.240],
  ];
  const allPts: P2[] = [];
  for (let k = 0; k < 4; k++) allPts.push(...rot90_2d(sideEdge, k));
  return ensureCCW(allPts);
}

function midgeFacePoly2d(): P2[] {
  const topHalf: P2[] = [
    [1.05, 0.216],
    [0.865, 0.216],
    [0.835, 0.240],
    [0.788, 0.292],
    [0.758, 0.296],
    [0.728, 0.290],
    [0.684, 0.232],
    [0.645, 0.224],
    [0.600, 0.238],
    [0.545, 0.248],
    [0.492, 0.238],
    [0.480, 0.228],
    [0.480, 0.212],
    [0.498, 0.194],
    [0.568, 0.172],
    [0.568, 0.132],
    [0.540, 0.114],
    [0.488, 0.094],
    [0.474, 0.084],
    [0.474, 0.070],
    [0.492, 0.056],
    [0.568, 0.036],
    [0.568, 0.0],
  ];
  const full: P2[] = [...topHalf];
  for (let i = topHalf.length - 2; i >= 0; i--) full.push([topHalf[i]![0], -topHalf[i]![1]]);
  return ensureCCW(full);
}

function cornerFacePoly2d(): P2[] {
  const half: P2[] = [
    [1.05, 1.05],
    [1.05, 0.586],
    [0.918, 0.586],
    [0.892, 0.548],
    [0.866, 0.496],
    [0.848, 0.492],
    [0.832, 0.498],
    [0.798, 0.556],
    [0.768, 0.594],
    [0.706, 0.596],
    [0.664, 0.542],
    [0.628, 0.486],
    [0.608, 0.482],
    [0.588, 0.490],
    [0.566, 0.532],
    [0.542, 0.542],
  ];
  const full: P2[] = [...half];
  for (let i = half.length - 2; i >= 1; i--) full.push([half[i]![1], half[i]![0]]);
  return ensureCCW(full);
}

function wingShaftSection2d(scaleTipV = 0.220, scaleTipW = 0.114): P2[] {
  const rHub = 0.068;
  const qPts: P2[] = [
    [scaleTipV, 0.0],
    [scaleTipV - 0.008, 0.040],
    [rHub + 0.024, 0.045],
    [rHub * 0.78, rHub * 0.78],
    [0.038, rHub + 0.015],
    [0.024, scaleTipW - 0.012],
    [0.016, scaleTipW],
    [0.0, scaleTipW],
  ];
  const full: P2[] = [];
  for (let i = 0; i < qPts.length; i++) full.push(qPts[i]!);
  for (let i = qPts.length - 2; i >= 0; i--) full.push([-qPts[i]![0], qPts[i]![1]]);
  for (let i = 1; i < qPts.length; i++) full.push([-qPts[i]![0], -qPts[i]![1]]);
  for (let i = qPts.length - 2; i >= 1; i--) full.push([qPts[i]![0], -qPts[i]![1]]);
  return ensureCCW(full);
}

/** ---------------- Piece CSG Builders ---------------- */

function buildCenterSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  const flange2d = centerFlangePoly2d();
  const sWall = tracker.addSurf(radialWall(I3, new Outline([flange2d]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  const flangeRaw = tracker.mark(radialCone(wasm, keep, flange2d, 0.780, SPEC.centerFlangeZ), sWall);
  const sTopFlange = tracker.addSurf(planeSurface([0, 0, 1], SPEC.centerFlangeZ, { kind: 'face', outer: true, group: nextGroup.val++ }));
  const hsTopF = tracker.mark(halfSpace(wasm, keep, [0, 0, 1], SPEC.centerFlangeZ), sTopFlange);
  const flange = keep(flangeRaw.intersect(hsTopF));

  const cap2d = roundedRect2d(0, 0, SPEC.centerBezelHalf, SPEC.centerBezelHalf, 0.028, 6);
  const sCapW = tracker.addSurf(radialWall(I3, new Outline([cap2d]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  const capRaw = tracker.mark(radialCone(wasm, keep, cap2d, 0.800, 1.010), sCapW);
  const capClipped = clipWithTrackedOuterCube(wasm, keep, capRaw, tracker, nextGroup, SPEC.halfSize);

  const stalk = keep(keep(wasm.Manifold.cylinder(0.24, 0.148, 0.148, 32)).translate([0, 0, 0.620]));
  const sphereCut = keep(wasm.Manifold.sphere(SPEC.coreRadius + 0.008, 32));
  const sharp = keep(keep(wasm.Manifold.union([flange, capClipped, stalk])).subtract(sphereCut));
  return applyFilletsSafe(wasm, keep, sharp, tracker, fillet);
}

function buildMidgeSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const flipDiagXZ: Mat4 = [0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1];
  const flipMat3: Mat3 = [0, 0, 1, 0, -1, 0, 1, 0, 0];
  const m2d = midgeFacePoly2d();
  const inv2 = 1 / Math.SQRT2;

  const sWallZ = tracker.addSurf(radialWall(I3, new Outline([m2d]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  // Taper Midge teeth slightly toward Midge center (0.76, 0) instead of cube origin (0,0) so teeth never dive into Wing axle!
  const rawZ = tracker.mark(offsetFaceCrownCone(wasm, keep, m2d, SPEC.crownBackZ, 1.04, 0.76, 0.0, 0.88), sWallZ);
  const crownZ = keep(rawZ.intersect(halfSpace(wasm, keep, [inv2, 0, -inv2], 0.02)));

  const sWallX = tracker.addSurf(radialWall(flipMat3, new Outline([m2d]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  const rawX = tracker.mark(keep(offsetFaceCrownCone(wasm, keep, m2d, SPEC.crownBackZ, 1.04, 0.76, 0.0, 0.88).transform(flipDiagXZ)), sWallX);
  const crownX = keep(rawX.intersect(halfSpace(wasm, keep, [-inv2, 0, inv2], 0.02)));

  const pedBox = keep(
    keep(keep(wasm.Manifold.cube([0.24, 0.236, 0.50], true)).translate([0, 0, 0.84])).transform([
      inv2, 0, inv2, 0,
      0, 1, 0, 0,
      -inv2, 0, inv2, 0,
      0, 0, 0, 1,
    ]),
  );

  const archShell = keep(
    keep(wasm.Manifold.sphere(SPEC.outerFootRMax, 36)).subtract(keep(wasm.Manifold.sphere(SPEC.outerFootRMin, 36))),
  );
  const archWingCut = keep(
    keep(
      keep(keep(wasm.Manifold.cube([2.4, 0.236, 2.4], true)).intersect(halfSpace(wasm, keep, [-inv2, 0, -inv2], -0.45))).intersect(
        halfSpace(wasm, keep, [inv2, 0, -inv2], 0.18),
      ),
    ).intersect(halfSpace(wasm, keep, [-inv2, 0, inv2], 0.18)),
  );
  const archFoot = keep(archShell.intersect(archWingCut));

  let solid = keep(wasm.Manifold.union([crownZ, crownX, pedBox, archFoot]));
  solid = clipWithTrackedOuterCube(wasm, keep, solid, tracker, nextGroup, SPEC.halfSize);
  solid = keep(solid.subtract(keep(wasm.Manifold.sphere(SPEC.outerFootRMin - 0.002, 32))));
  const parts = solid.decompose().map(keep);
  solid = parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : solid;
  return applyFilletsSafe(wasm, keep, solid, tracker, fillet);
}

function buildCornerSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const c2d = cornerFacePoly2d();

  const rot120Mat4: Mat4 = [0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1];
  const rot240Mat4: Mat4 = [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1];
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const R120: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
  const R240: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0];

  const inv2 = 1 / Math.SQRT2;
  const makeFaceCrown = (rot4: Mat4 | null, rot3: Mat3) => {
    // Taper Corner crown slightly toward Corner outer hub (0.79, 0.79) so bevel teeth pull away from Wing seams!
    const raw0 = offsetFaceCrownCone(wasm, keep, c2d, SPEC.crownBackZ, 1.04, 0.80, 0.80, 0.90);
    const trimmed = keep(
      keep(raw0.intersect(halfSpace(wasm, keep, [inv2, 0, -inv2], 0.02))).intersect(
        halfSpace(wasm, keep, [0, inv2, -inv2], 0.02),
      ),
    );
    const oriented = rot4 ? keep(trimmed.transform(rot4)) : trimmed;
    const sWall = tracker.addSurf(radialWall(rot3, new Outline([c2d]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
    return tracker.mark(oriented, sWall);
  };

  const cZ = makeFaceCrown(null, I3);
  const cX = makeFaceCrown(rot120Mat4, R120);
  const cY = makeFaceCrown(rot240Mat4, R240);

  const inv3 = 1 / Math.sqrt(3);
  const d3: Vec3 = [inv3, inv3, inv3];
  const [u3, v3] = ortho(d3);
  const stalkFrame: Mat4 = [u3[0], u3[1], u3[2], 0, v3[0], v3[1], v3[2], 0, d3[0], d3[1], d3[2], 0, 0, 0, 0, 1];
  const stalk = keep(keep(keep(wasm.Manifold.cylinder(0.62, 0.054, 0.076, 24)).translate([0, 0, 0.63])).transform(stalkFrame));
  const outerBlock = keep(keep(wasm.Manifold.cube([0.42, 0.42, 0.42], true)).translate([0.85, 0.85, 0.85]));

  const footCone = keep(keep(keep(wasm.Manifold.cylinder(0.75, 0.01, 0.130, 24)).translate([0, 0, 0.05])).transform(stalkFrame));
  const footShell = keep(
    keep(wasm.Manifold.sphere(SPEC.outerFootRMax, 36)).subtract(keep(wasm.Manifold.sphere(SPEC.outerFootRMin, 36))),
  );
  const foot = keep(footShell.intersect(footCone));

  let solid = keep(wasm.Manifold.union([cZ, cX, cY, stalk, outerBlock, foot]));
  solid = clipWithTrackedOuterCube(wasm, keep, solid, tracker, nextGroup, SPEC.halfSize);
  solid = keep(solid.subtract(keep(wasm.Manifold.sphere(SPEC.outerFootRMin - 0.002, 32))));
  return applyFilletsSafe(wasm, keep, solid, tracker, fillet);
}

function buildXCenterSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  const post2d = roundedRect2d(SPEC.axisCenter, SPEC.axisCenter, SPEC.xCenterPostHalf, SPEC.xCenterPostHalf, SPEC.xCenterPostCornerR, 6);
  const sPost = tracker.addSurf(radialWall(I3, new Outline([post2d]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  // Anchor bevel taper around post centerline (0.402, 0.402) so shaft stays strictly outside x,y >= 0.352!
  const post = tracker.mark(offsetFaceCrownCone(wasm, keep, post2d, 0.72, 1.02, SPEC.axisCenter, SPEC.axisCenter, 0.88, 0.0002), sPost);

  const collar2d = roundedRect2d(SPEC.axisCenter, SPEC.axisCenter, 0.062, 0.062, 0.018, 6);
  const collar = offsetFaceCrownCone(wasm, keep, collar2d, 0.63, 0.74, SPEC.axisCenter * 0.78, SPEC.axisCenter * 0.78, 0.85, 0.0002);
  const footShell = keep(
    keep(wasm.Manifold.sphere(SPEC.innerTrackRMax, 32)).subtract(keep(wasm.Manifold.sphere(SPEC.innerTrackRMin, 32))),
  );
  const axisVec = normalize([SPEC.axisCenter, SPEC.axisCenter, 1.0]);
  const [ux, vx] = ortho(axisVec);
  const xFrame: Mat4 = [ux[0], ux[1], ux[2], 0, vx[0], vx[1], vx[2], 0, axisVec[0], axisVec[1], axisVec[2], 0, 0, 0, 0, 1];
  const footCone = keep(keep(wasm.Manifold.cylinder(0.85, 0.02, 0.082, 24)).transform(xFrame));
  const foot = keep(footShell.intersect(footCone));
  // Diagonal cylindrical strut linking spherical foot (R=0.69 along axisVec) straight into post base (0.402, 0.402, 0.74)!
  const xP0: Vec3 = [axisVec[0] * 0.68, axisVec[1] * 0.68, axisVec[2] * 0.68];
  const xP1: Vec3 = [SPEC.axisCenter, SPEC.axisCenter, 0.75];
  const xDir = normalize(sub(xP1, xP0));
  const [xu, xv] = ortho(xDir);
  const xLen = Math.hypot(...sub(xP1, xP0));
  const xStrutFrame: Mat4 = [xu[0], xu[1], xu[2], 0, xv[0], xv[1], xv[2], 0, xDir[0], xDir[1], xDir[2], 0, xP0[0], xP0[1], xP0[2], 1];
  const strut = keep(keep(keep(wasm.Manifold.cylinder(xLen + 0.04, 0.046, 0.046, 20)).translate([0, 0, -0.02])).transform(xStrutFrame));
  void collar2d;
  void collar;

  let solid = keep(wasm.Manifold.union([post, foot, strut]));
  solid = clipWithTrackedOuterCube(wasm, keep, solid, tracker, nextGroup, SPEC.halfSize);
  return applyFilletsSafe(wasm, keep, solid, tracker, fillet);
}

function tcenterBulletPolys(): { readonly left: P2[]; readonly right: P2[] } {
  const opts = {
    cy: SPEC.axisCenter + 0.003,
    hwPosB: 0.038,
    hwNegB: 0.037,
    hwPosM: 0.038,
    hwNegM: 0.034,
    tipOff: -0.008,
    expPos: 1.55,
    expNeg: 2.2,
  };
  return {
    left: bullet2dAlongX(-0.168, -0.336, opts.cy, opts.hwPosB, opts.hwNegB, opts.hwPosM, opts.hwNegM, opts.tipOff, opts.expPos, opts.expNeg),
    right: bullet2dAlongX(+0.168, +0.336, opts.cy, opts.hwPosB, opts.hwNegB, opts.hwPosM, opts.hwNegM, opts.tipOff, opts.expPos, opts.expNeg),
  };
}

function wingOuterBullet2dOnF(): P2[] {
  return bullet2dAlongX(
    0.718, 0.478, SPEC.axisCenter + 0.003,
    0.049, 0.049, 0.044, 0.044,
    -0.010, 2.4, 1.55, 0.008,
  );
}

function buildTCenterCarrierSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const { left, right } = tcenterBulletPolys();

  const bar = keep(
    keep(wasm.Manifold.cube([SPEC.tCarrierHalfSpan * 2, SPEC.tCarrierHalfWidth * 2, 0.115], true))
      .translate([0, SPEC.axisCenter, 0.815]),
  );

  const makePlinth = (poly: P2[], anchorX: number) => {
    const cs = keep(new wasm.CrossSection([ensureCCW(poly) as Vec2[]]));
    const widened = keep(keep(cs.offset(SPEC.bulletMargin, 'Round', 2, 10)).simplify(0.0004));
    const outlinePts = widened.toPolygons()[0]!.map(([x, y]) => [x, y] as P2);
    const sid = tracker.addSurf(radialWall(I3, new Outline([outlinePts]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
    return tracker.mark(offsetFaceCrownCone(wasm, keep, outlinePts, 0.870, SPEC.bulletPlinthTopZ, anchorX, SPEC.axisCenter, 0.90, 0.0004), sid);
  };

  const footShell = keep(
    keep(wasm.Manifold.sphere(SPEC.innerTrackRMax, 32)).subtract(keep(wasm.Manifold.sphere(SPEC.innerTrackRMin, 32))),
  );
  const axisVec = normalize([0, SPEC.axisCenter, 1.0]);
  const [ut, vt] = ortho(axisVec);
  const tFrame: Mat4 = [ut[0], ut[1], ut[2], 0, vt[0], vt[1], vt[2], 0, axisVec[0], axisVec[1], axisVec[2], 0, 0, 0, 0, 1];
  const foot = keep(footShell.intersect(keep(keep(wasm.Manifold.cylinder(0.85, 0.02, 0.090, 24)).transform(tFrame))));
  // Connect spherical foot (along axisVec at R=0.69) cleanly up into carrier bar (0, axisCenter, 0.810)
  const tP0: Vec3 = [axisVec[0] * 0.68, axisVec[1] * 0.68, axisVec[2] * 0.68];
  const tP1: Vec3 = [0, SPEC.axisCenter, 0.81];
  const tDir = normalize(sub(tP1, tP0));
  const [tu, tv] = ortho(tDir);
  const tStrutLen = Math.hypot(...sub(tP1, tP0));
  const tStrutFrame: Mat4 = [tu[0], tu[1], tu[2], 0, tv[0], tv[1], tv[2], 0, tDir[0], tDir[1], tDir[2], 0, tP0[0], tP0[1], tP0[2], 1];
  const stem = keep(keep(keep(wasm.Manifold.cylinder(tStrutLen + 0.04, 0.044, 0.044, 20)).translate([0, 0, -0.02])).transform(tStrutFrame));

  let solid = keep(wasm.Manifold.union([bar, makePlinth(left, -0.25), makePlinth(right, +0.25), foot, stem]));
  solid = clipWithTrackedOuterCube(wasm, keep, solid, tracker, nextGroup, SPEC.halfSize);
  solid = keep(solid.subtract(keep(wasm.Manifold.sphere(SPEC.innerTrackRMin - 0.002, 32))));
  return applyFilletsSafe(wasm, keep, solid, tracker, fillet);
}

function buildTCenterPinionSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const bodyPoly = cross51_2d(0, 0, SPEC.pinionHubR, SPEC.pinionOuterTipR, 4.0, 0.002);
  const halfH = SPEC.pinionTopZ - SPEC.pinionCenterZ;
  const sW = tracker.addSurf(prismWall(I3, new Outline([bodyPoly]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  const raw = tracker.mark(
    keep(keep(keep(new wasm.CrossSection([ensureCCW(bodyPoly) as Vec2[]])).extrude(2 * halfH)).translate([0, 0, -halfH])),
    sW,
  );
  const sTop = tracker.addSurf(planeSurface([0, 0, 1], halfH, { kind: 'face', outer: true, group: nextGroup.val++ }));
  const hsTop = tracker.mark(halfSpace(wasm, keep, [0, 0, 1], halfH), sTop);
  const sharp = keep(raw.intersect(hsTop));
  return applyFilletsSafe(wasm, keep, sharp, tracker, fillet);
}

function buildWingCarrierSolid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const bPoly = wingOuterBullet2dOnF();

  const cs = keep(new wasm.CrossSection([ensureCCW(bPoly) as Vec2[]]));
  const wid = keep(keep(cs.offset(SPEC.bulletMargin, 'Round', 2, 10)).simplify(0.0004));
  const widPts = wid.toPolygons()[0]!.map(([x, y]) => [x, y] as P2);
  const sZ = tracker.addSurf(radialWall(I3, new Outline([widPts]), { kind: 'wall', outer: false, group: nextGroup.val++ }));
  const pZ = tracker.mark(offsetFaceCrownCone(wasm, keep, widPts, 0.865, SPEC.bulletPlinthTopZ, 0.56, SPEC.axisCenter, 0.84, 0.0004), sZ);

  const widPtsFlipped = ensureCCW(widPts.map(([px, py]) => [py, px] as P2));
  const frameX3: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
  const rToX: Mat4 = [0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1];
  const pX = tracker.mark(
    keep(offsetFaceCrownCone(wasm, keep, widPtsFlipped, 0.865, SPEC.bulletPlinthTopZ, SPEC.axisCenter, 0.56, 0.84, 0.0004).transform(rToX)),
    tracker.addSurf(radialWall(frameX3, new Outline([widPtsFlipped]), { kind: 'wall', outer: false, group: nextGroup.val++ })),
  );

  const inv2 = 1 / Math.SQRT2;
  const bridge = keep(
    keep(
      keep(keep(wasm.Manifold.cube([0.11, 0.082, 0.24], true)).translate([0, 0, 0.84])).transform([
        -inv2, 0, inv2, 0,
        0, 1, 0, 0,
        inv2, 0, inv2, 0,
        0, SPEC.wingCenter, 0, 1,
      ]),
    ).intersect(halfSpace(wasm, keep, [inv2, 0, inv2], 0.995)),
  );
  const arcL = keep(keep(wasm.Manifold.cube([0.16, 0.082, 0.28], true)).translate([0.56, SPEC.wingCenter, 0.77]));
  const arcR = keep(keep(wasm.Manifold.cube([0.28, 0.082, 0.16], true)).translate([0.77, SPEC.wingCenter, 0.56]));

  const footShell = keep(
    keep(wasm.Manifold.sphere(SPEC.innerTrackRMax, 32)).subtract(keep(wasm.Manifold.sphere(SPEC.innerTrackRMin, 32))),
  );
  const wUnit = normalize([1, SPEC.wingCenter, 1]);
  const [uw, vw] = ortho(wUnit);
  const wConeFrame: Mat4 = [uw[0], uw[1], uw[2], 0, vw[0], vw[1], vw[2], 0, wUnit[0], wUnit[1], wUnit[2], 0, 0, 0, 0, 1];
  // Bridge foot (R=0.69 at y~0.19) continuously up into carrier bridge (u=0.79, y=0.402)!
  const footPos = normalize([1, SPEC.wingCenter, 1]);
  const strutP0: Vec3 = [footPos[0] * 0.68, footPos[1] * 0.68, footPos[2] * 0.68];
  const strutP1: Vec3 = [0.55, SPEC.wingCenter, 0.55];
  const strutDir = normalize(sub(strutP1, strutP0));
  const [us, vs] = ortho(strutDir);
  const strutLen = Math.hypot(...sub(strutP1, strutP0));
  const strutFrame: Mat4 = [
    us[0], us[1], us[2], 0,
    vs[0], vs[1], vs[2], 0,
    strutDir[0], strutDir[1], strutDir[2], 0,
    strutP0[0], strutP0[1], strutP0[2], 1,
  ];
  const strut = keep(keep(wasm.Manifold.cylinder(strutLen + 0.03, 0.052, 0.052, 20)).translate([0, 0, -0.015]).transform(strutFrame));
  const footConnected = keep(wasm.Manifold.cylinder(0.85, 0.02, 0.082, 24).transform(wConeFrame));
  const footPiece = keep(footShell.intersect(footConnected));

  let solid = keep(wasm.Manifold.union([pZ, pX, bridge, arcL, arcR, footPiece, strut]));
  solid = clipWithTrackedOuterCube(wasm, keep, solid, tracker, nextGroup, SPEC.halfSize);
  solid = keep(solid.subtract(keep(wasm.Manifold.sphere(SPEC.innerTrackRMin - 0.002, 32))));
  return applyFilletsSafe(wasm, keep, solid, tracker, fillet);
}

function buildWing52Solid(wasm: ManifoldToplevel, keep: Keep, fillet: FilletOptions | null): BuiltSolid {
  const tracker = makeTracker(keep);
  const nextGroup = { val: 1 };
  const inv2 = 1 / Math.SQRT2;
  const toWorldFromWing4: Mat4 = [inv2, 0, -inv2, 0, 0, 1, 0, 0, inv2, 0, inv2, 0, 0, 0, 0, 1];
  const toWing3: Mat3 = [inv2, 0, inv2, 0, 1, 0, -inv2, 0, inv2];

  // Wing bevel cone: fluted 4-tooth core over u in [1.14, 1.44] (tooth tips strictly <= 0.088*u to clear Midge/Corner at 9° orbit)
  // + outer T-stem/crossbar lip for u >= 1.252 supporting the full T sticker on cube faces!
  const shaft2d = wingShaftSection2d(0.088, 0.058);
  const shaft = tracker.mark(
    radialCone(wasm, keep, shaft2d, 1.140, 1.44),
    tracker.addSurf(radialWall(toWing3, new Outline([shaft2d]), { kind: 'wall', outer: false, group: nextGroup.val++ })),
  );
  const tLip2d = wingShaftSection2d(0.122, 0.056);
  const tLip = tracker.mark(
    radialCone(wasm, keep, tLip2d, 1.262, 1.44),
    tracker.addSurf(radialWall(toWing3, new Outline([tLip2d]), { kind: 'wall', outer: false, group: nextGroup.val++ })),
  );
  const hub = keep(keep(wasm.Manifold.cylinder(0.16, 0.048, 0.068, 24)).translate([0, 0, SPEC.wingPivotOffset]));

  // Outer T-hammerhead cap in cone units at u=1 (`w_cone = 0.172 / √2`) seamlessly supporting T-bar + gusset
  const capW = 0.172 * inv2;
  const cap2d: P2[] = ensureCCW([
    [0.022, capW],
    [0.009, capW],
    [-0.009, capW],
    [-0.022, capW],
    [-0.036, 0.068],
    [-0.036, -0.068],
    [-0.022, -capW],
    [-0.009, -capW],
    [0.009, -capW],
    [0.022, -capW],
    [0.036, -0.068],
    [0.036, 0.068],
  ]);
  const cap = tracker.mark(
    radialCone(wasm, keep, cap2d, 1.345, 1.44),
    tracker.addSurf(radialWall(toWing3, new Outline([cap2d]), { kind: 'wall', outer: false, group: nextGroup.val++ })),
  );

  let wingW = keep(keep(wasm.Manifold.union([shaft, tLip, cap, hub])).transform(toWorldFromWing4));
  const dEdge = (2 - SPEC.edgeBevel) * inv2;
  const hsX = tracker.mark(halfSpace(wasm, keep, [1, 0, 0], 1.0), tracker.addSurf(planeSurface([1, 0, 0], 1.0, { kind: 'face', outer: true, group: nextGroup.val++ })));
  const hsZ = tracker.mark(halfSpace(wasm, keep, [0, 0, 1], 1.0), tracker.addSurf(planeSurface([0, 0, 1], 1.0, { kind: 'face', outer: true, group: nextGroup.val++ })));
  const trimCube = keep(
    keep(keep(hsX.intersect(hsZ)).intersect(halfSpace(wasm, keep, [inv2, 0, inv2], dEdge))).intersect(
      halfSpace(wasm, keep, [-inv2, 0, -inv2], -SPEC.wingPivotOffset),
    ),
  );
  wingW = keep(wingW.intersect(trimCube));
  return applyFilletsSafe(wasm, keep, wingW, tracker, fillet);
}

/** ------------------ Public API ------------------ */

export function buildProtoSolids(
  wasm: ManifoldToplevel,
  keep: Keep,
  fillet: FilletOptions | null = defaultFillet(),
): Gear5ProtoSolids {
  const k = makeDedupKeep(keep);
  return {
    center: buildCenterSolid(wasm, k, fillet).solid,
    midge: buildMidgeSolid(wasm, k, fillet).solid,
    corner: buildCornerSolid(wasm, k, fillet).solid,
    xcenter: buildXCenterSolid(wasm, k, fillet).solid,
    tcenter: buildTCenterCarrierSolid(wasm, k, fillet).solid,
    tcenterPinion: buildTCenterPinionSolid(wasm, k, fillet).solid,
    wing: buildWing52Solid(wasm, k, fillet).solid,
    wingCarrier: buildWingCarrierSolid(wasm, k, fillet).solid,
  };
}

export function buildCoreSolid(wasm: ManifoldToplevel, keep: Keep): Manifold {
  return keep(wasm.Manifold.sphere(SPEC.coreRadius, 40));
}

function buildProtoData(built: BuiltSolid, stickers: ReadonlyMap<string, StickerMesh>): PieceProtoData {
  const mesh = built.solid.getMesh();
  return {
    body: bodyData(mesh, built.surfaces, built.prims),
    pick: meshData(mesh),
    stickers,
  };
}

export function buildGear5Geometry(wasm: ManifoldToplevel): Gear5Geometry {
  return scoped((baseKeep) => {
    const keep = makeDedupKeep(baseKeep);
    const fillet = defaultFillet();
    const lift = SPEC.stickerLift;

    const cBuilt = buildCenterSolid(wasm, keep, fillet);
    const mBuilt = buildMidgeSolid(wasm, keep, fillet);
    const coBuilt = buildCornerSolid(wasm, keep, fillet);
    const xBuilt = buildXCenterSolid(wasm, keep, fillet);
    const tBuilt = buildTCenterCarrierSolid(wasm, keep, fillet);
    const tpBuilt = buildTCenterPinionSolid(wasm, keep, fillet);
    const wBuilt = buildWing52Solid(wasm, keep, fillet);
    const wcBuilt = buildWingCarrierSolid(wasm, keep, fillet);

    const coreSurf = insideSphere(SPEC.coreRadius, { kind: 'core', outer: true, group: 0 });
    const coreSolid = keep(keep(wasm.Manifold.sphere(SPEC.coreRadius, 40)).asOriginal());
    const corePrims = new Map([[coreSolid.originalID(), [0]]]);

    const centerStickers = new Map<string, StickerMesh>();
    centerStickers.set(
      normKey([0, 0, 1]),
      poly2dToStickerMesh(wasm, roundedRect2d(0, 0, SPEC.centerPadHalf, SPEC.centerPadHalf, SPEC.centerPadCornerR, 6), [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.0, lift),
    );

    const xStickers = new Map<string, StickerMesh>();
    xStickers.set(
      normKey([0, 0, 1]),
      poly2dToStickerMesh(wasm, roundedRect2d(SPEC.axisCenter, SPEC.axisCenter, SPEC.xCenterPadHalf, SPEC.xCenterPadHalf, SPEC.xCenterPadCornerR, 6), [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.0, lift),
    );

    const midgeStickers = new Map<string, StickerMesh>();
    const mPad = roundedRect2d(SPEC.padCenter, 0, SPEC.outerPadHalf, SPEC.outerPadHalf, SPEC.outerPadCornerR, 6);
    midgeStickers.set(normKey([0, 0, 1]), poly2dToStickerMesh(wasm, mPad, [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.0, lift));
    midgeStickers.set(normKey([1, 0, 0]), poly2dToStickerMesh(wasm, mPad, [0, 0, 1], [0, -1, 0], [1, 0, 0], 1.0, lift));

    const cornerStickers = new Map<string, StickerMesh>();
    const cPad = roundedRect2d(SPEC.padCenter, SPEC.padCenter, SPEC.outerPadHalf, SPEC.outerPadHalf, SPEC.outerPadCornerR, 6);
    cornerStickers.set(normKey([0, 0, 1]), poly2dToStickerMesh(wasm, cPad, [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.0, lift));
    cornerStickers.set(normKey([1, 0, 0]), poly2dToStickerMesh(wasm, cPad, [0, 1, 0], [0, 0, 1], [1, 0, 0], 1.0, lift));
    cornerStickers.set(normKey([0, 1, 0]), poly2dToStickerMesh(wasm, cPad, [0, 0, 1], [1, 0, 0], [0, 1, 0], 1.0, lift));

    const tStickers = new Map<string, StickerMesh>();
    const { left: bInL, right: bInR } = tcenterBulletPolys();
    tStickers.set('0,0,1#L', poly2dToStickerMesh(wasm, bInL, [1, 0, 0], [0, 1, 0], [0, 0, 1], SPEC.bulletPlinthTopZ, lift));
    tStickers.set('0,0,1#R', poly2dToStickerMesh(wasm, bInR, [1, 0, 0], [0, 1, 0], [0, 0, 1], SPEC.bulletPlinthTopZ, lift));

    const pinionStickers = new Map<string, StickerMesh>();
    const halfPinionH = SPEC.pinionTopZ - SPEC.pinionCenterZ;
    pinionStickers.set(
      normKey([0, 0, 1]),
      poly2dToStickerMesh(wasm, cross51_2d(0, 0, 0.031, 0.079, 4.0, 0.002), [1, 0, 0], [0, 1, 0], [0, 0, 1], halfPinionH, lift),
    );

    const wingStickers = new Map<string, StickerMesh>();
    const tWingOnZ = twing2dInY(0, 1.0, -1).map(([py, px]) => [px, py] as P2);
    wingStickers.set(normKey([0, 0, 1]), poly2dToStickerMesh(wasm, tWingOnZ, [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.0, lift));
    wingStickers.set(normKey([1, 0, 0]), poly2dToStickerMesh(wasm, tWingOnZ, [0, 0, 1], [0, 1, 0], [1, 0, 0], 1.0, lift));

    const wcStickers = new Map<string, StickerMesh>();
    const bOutZ = wingOuterBullet2dOnF();
    wcStickers.set(normKey([0, 0, 1]), poly2dToStickerMesh(wasm, bOutZ, [1, 0, 0], [0, 1, 0], [0, 0, 1], SPEC.bulletPlinthTopZ, lift));
    wcStickers.set(normKey([1, 0, 0]), poly2dToStickerMesh(wasm, bOutZ, [0, 0, 1], [0, 1, 0], [1, 0, 0], SPEC.bulletPlinthTopZ, lift));

    return {
      protos: {
        corner: buildProtoData(coBuilt, cornerStickers),
        midge: buildProtoData(mBuilt, midgeStickers),
        wing: buildProtoData(wBuilt, wingStickers),
        center: buildProtoData(cBuilt, centerStickers),
        tcenter: buildProtoData(tBuilt, tStickers),
        xcenter: buildProtoData(xBuilt, xStickers),
      },
      wingCarrier: buildProtoData(wcBuilt, wcStickers),
      tcenterPinion: buildProtoData(tpBuilt, pinionStickers),
      core: bodyData(coreSolid.getMesh(), [coreSurf], corePrims),
    };
  });
}
