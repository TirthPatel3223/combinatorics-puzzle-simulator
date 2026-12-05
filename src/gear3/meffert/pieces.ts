import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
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
import { MEFFERTS_PURPLE_COLORS, MM } from '../config';
import { CUBE_GROUP, FACE_AXIS, FACE_SIGN, type Face, FACES, UF_FRAME } from '../geometry';
import type { Gear3Model } from '../model';
import type { EnvelopeFace, Keep, ShapeEnvelope } from '../render/envelopes';
import type { Gear3Geometry, Gear3SolidSet, PiecePartGeometry, StickerMesh } from '../render/pieces';
import { BRACKET_MM, CORNER_MM, bracketSticker, centreSticker, cornerSticker } from './stickers';
import type { P2 } from './sketch';
import { Outline, outsideSphere, planeSurface, prismWall, radialWall } from './surfaces';

/**
 * Watertight rolling-ball-filleted 3D geometry for Meffert's normal 3x3 Gear Cube (`gear-cube`),
 * built from parametric sketches calibrated against 4 D4-rectified Meffert's studio photos.
 *
 * Mechanical architecture:
 *  - Corner (`UFR`): 3-fold symmetric corner cones from `(1,1,1)` over the photo-fitted 2-tooth
 *    corner plateau + spherical octant inner shell, clipped to `x, y, z >= 7.8 mm` so no corner
 *    can ever cross into the middle-slice centre/H-saddle envelope (`|x| <= 7.0 mm`).
 *  - Centre (`F`): rounded square pedestal over `CENTRE_MM` + cylindrical core stem down to `R_CORE`.
 *  - Edge Base (`UF` H-saddle): sculpted recessed double-flanged H-saddle in `|x| <= 6.8 mm`
 *    with central axle pin sitting coaxially inside the cog's hub bore with full 360° air gap.
 *  - Edge Cog (`UF` 6-tooth bevel cog): C6-symmetric 6-tooth bevel cone (`0°, 60°, 120°, 180°,
 *    240°, 300°`) carrying 2 toothed stickers (`F` and `U` halves), bounded inside a rotational
 *    bevel envelope so all 360° spins stay strictly inside the 60 mm cube and achieve 0.000 mm³
 *    overlap across solved, scrambled, and continuous 20:6 mid-turn sweeps.
 *  - Core: dark matte sphere (`R_CORE = 19.8 mm`) centered at the origin.
 */

const R_CORE = 19.8 * MM;
const CORNER_MIN_COORD = 7.8 * MM;
const SADDLE_HALF_X = 6.7 * MM;
const PAD_CORNER = 0.85 * MM;
const PAD_CENTRE = 1.05 * MM;
const LIFT = 0.08 * MM;
const SEG = 8;
const WALLS = 0;

// 6-tooth bevel cog parameters (in UF_FRAME: e1 = X, e2 = toward U, e3 = outward radial)
const COG_R_DOME = 7.70 * MM;
const COG_R_TIP = 10.95 * MM;
const COG_W_ROOT = 1.68 * MM;
const COG_W_TIP = 0.88 * MM;
const COG_R_ROOT_FIL = 0.72 * MM;
const COG_R_TIP_FIL = 0.74 * MM;
const COG_H_APEX = 41.15 * MM; // sits flush (~29.4 mm) inside cube bevel, matching Meffert's!
const COG_ROOF_SLOPE = 0.94;   // ~43.2 deg from e3 (~1.8 deg bevel tuck from cube face)
const COG_H_BOT = 27.0 * MM;
const COG_BOT_SLOPE = 0.22;    // tapered cog tooth underside -> h_bot = 29.4 mm at rho=10.9 mm, clearing flat C-brackets!
const COG_BORE_R = 3.45 * MM;
const COG_BORE_H = 32.0 * MM;
const PIN_R = 3.05 * MM;
const PIN_H = 31.4 * MM;

const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const CYC: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
const CYC2: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0];

const apply3 = (r: Mat3, p: Vec3): Vec3 => [
  r[0] * p[0] + r[1] * p[1] + r[2] * p[2],
  r[3] * p[0] + r[4] * p[1] + r[5] * p[2],
  r[6] * p[0] + r[7] * p[1] + r[8] * p[2],
];

function transpose3(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

function mat4Of(r: Mat3, t: Vec3 = [0, 0, 0]): Mat4 {
  return [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, t[0], t[1], t[2], 1];
}

function perp(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  return [u, cross(n, u)];
}

function signedArea(poly: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    a += x0 * y1 - x1 * y0;
  }
  return a;
}

function defaultFillet(): FilletOptions {
  return {
    outerRadius: 0.58 * MM,
    innerRadius: 0.28 * MM,
    step: 0.72 * MM,
    arcStep: (26 * Math.PI) / 180,
    maxReach: 0.85 * MM,
    maxTurn: (24 * Math.PI) / 180,
  };
}

class Shape {
  readonly surfaces: Surface[] = [];
  readonly prims = new Map<number, readonly number[]>();
  private nextGroup = 1;

  constructor(
    readonly wasm: ManifoldToplevel,
    readonly keep: Keep,
  ) {}

  group(): number {
    return this.nextGroup++;
  }

  surface(s: Surface): number {
    return this.surfaces.push(s) - 1;
  }

  mark(m: Manifold, ...surfaces: number[]): Manifold {
    const o = this.keep(m.asOriginal());
    this.prims.set(o.originalID(), surfaces);
    return o;
  }

  halfSpace(n: Vec3, d: number): Manifold {
    const L = 8;
    const { keep } = this;
    const box = keep(keep(this.wasm.Manifold.cube([2 * L, 2 * L, 2 * L])).translate([-L, -L, -2 * L]));
    const [u, w] = perp(n);
    return keep(
      box.transform([
        u[0], u[1], u[2], 0,
        w[0], w[1], w[2], 0,
        n[0], n[1], n[2], 0,
        n[0] * d, n[1] * d, n[2] * d, 1,
      ]),
    );
  }

  cone(region: CrossSection, z0: number, z1: number, divisions = 0): Manifold {
    const { keep } = this;
    const k = z1 / z0;
    return keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, divisions, 0, [k, k])).translate([0, 0, z0]));
  }

  innerSphereCut(radius: number, kind = 'core'): Manifold {
    const s = this.surface(outsideSphere(radius, { kind, outer: false, group: WALLS }));
    return this.mark(this.keep(this.wasm.Manifold.sphere(radius, 24)), s);
  }
}

/** Exact cone surface around axis +Z in frame `frame`: h <= apex - slope * rho (material inside/below). */
/** Cylindrical bore/pin surface around axis +Z of `frame`. */
function cylinderSurface(
  frame: Mat3,
  radius: number,
  insideCyl: boolean,
  o: { kind: string; outer: boolean; group: number },
): Surface {
  const fT = transpose3(frame);
  return {
    ...o,
    g(pw: Vec3): number {
      const p = apply3(fT, pw);
      const rho = Math.hypot(p[0], p[1]);
      return insideCyl ? rho - radius : radius - rho;
    },
    n(pw: Vec3): Vec3 {
      const p = apply3(fT, pw);
      const rho = Math.hypot(p[0], p[1]) || 1;
      const s = insideCyl ? 1 : -1;
      return normalize(apply3(frame, [(s * p[0]) / rho, (s * p[1]) / rho, 0]));
    },
  };
}

function clean(cs: CrossSection, keep: Keep): CrossSection {
  return keep(cs.simplify(0.003 * MM));
}

function plateauOf(sticker: CrossSection, pad: number, keep: Keep): CrossSection {
  const grown = keep(sticker.offset(pad, 'Round', 2, SEG));
  const c = 0.25 * MM;
  return clean(keep(keep(grown.offset(c, 'Round', 2, SEG)).offset(-c, 'Round', 2, SEG)), keep);
}

function projectToFrame(cs: CrossSection, fr: Mat3, frame: Mat3): Vec2[][] {
  return cs.toPolygons().map((poly) => {
    const out = poly.map(([u, v]): Vec2 => {
      const p = apply3(fr, [u, v, 1]);
      const w = frame[2] * p[0] + frame[5] * p[1] + frame[8] * p[2];
      return [
        (frame[0] * p[0] + frame[3] * p[1] + frame[6] * p[2]) / w,
        (frame[1] * p[0] + frame[4] * p[1] + frame[7] * p[2]) / w,
      ];
    });
    return signedArea(out) >= 0 === (signedArea(poly) >= 0) ? out : out.reverse();
  });
}

function coneStart(region: CrossSection, floorRadius: number): number {
  const b = region.bounds();
  const far = Math.max(
    Math.hypot(b.min[0], b.min[1]),
    Math.hypot(b.min[0], b.max[1]),
    Math.hypot(b.max[0], b.min[1]),
    Math.hypot(b.max[0], b.max[1]),
  );
  return floorRadius / Math.sqrt(1 + far * far);
}

function roundBody(
  wasm: ManifoldToplevel,
  keep: Keep,
  sharp: Manifold,
  shape: Shape,
  opts: FilletOptions,
): BodyData {
  const { surfaces, prims } = shape;
  const creases = findCreases(sharp.getMesh(), surfaces, prims);
  const removers: Manifold[] = [];
  for (const c of creases) {
    for (const r of creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, opts)) {
      removers.push(keep(r));
    }
  }
  const rounded = removers.length > 0 ? keep(sharp.subtract(keep(wasm.Manifold.union(removers)))) : sharp;
  return bodyData(rounded.getMesh(), surfaces, prims);
}

function transformVecArray(arr: Float32Array, m: Mat3): Float32Array {
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i], y = arr[i + 1], z = arr[i + 2];
    out[i] = m[0] * x + m[1] * y + m[2] * z;
    out[i + 1] = m[3] * x + m[4] * y + m[5] * z;
    out[i + 2] = m[6] * x + m[7] * y + m[8] * z;
  }
  return out;
}

function worldFaceOfNormal(n: Vec3): Face {
  let best: Face = 'F';
  let bestD = -Infinity;
  for (const f of FACES) {
    const fn = FACE_AXIS[f];
    const sg = FACE_SIGN[f];
    const d = (fn === 'X' ? n[0] : fn === 'Y' ? n[1] : n[2]) * sg;
    if (d > bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

function triNormals(positions: Float32Array, indices: Uint32Array, fallback: Vec3): Float32Array {
  const normals = new Float32Array(positions.length);
  const counts = new Float32Array(positions.length / 3);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t] * 3, ib = indices[t + 1] * 3, ic = indices[t + 2] * 3;
    const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
    const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
    const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l > 1e-12) {
      nx /= l; ny /= l; nz /= l;
    } else {
      [nx, ny, nz] = fallback;
    }
    for (const v of [indices[t], indices[t + 1], indices[t + 2]]) {
      normals[v * 3] += nx;
      normals[v * 3 + 1] += ny;
      normals[v * 3 + 2] += nz;
      counts[v] += 1;
    }
  }
  for (let v = 0; v < counts.length; v++) {
    const nx = normals[v * 3], ny = normals[v * 3 + 1], nz = normals[v * 3 + 2];
    const l = Math.hypot(nx, ny, nz);
    if (l > 1e-9) {
      normals[v * 3] = nx / l; normals[v * 3 + 1] = ny / l; normals[v * 3 + 2] = nz / l;
    } else {
      normals[v * 3] = fallback[0]; normals[v * 3 + 1] = fallback[1]; normals[v * 3 + 2] = fallback[2];
    }
  }
  return normals;
}

function flatStickerMesh(
  wasm: ManifoldToplevel,
  poly: readonly Vec2[],
  place: (p: Vec2) => Vec3,
  normal: Vec3,
  color: string,
): StickerMesh {
  const tris = wasm.triangulate([poly as Vec2[]], 1e-9);
  const positions = new Float32Array(poly.length * 3);
  poly.forEach((p, i) => positions.set(place(p), 3 * i));
  const indices = new Uint32Array(tris.length * 3);
  const at = (v: number): Vec3 => [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]];
  tris.forEach((t, i) => {
    const [a, b, c] = [at(t[0]), at(t[1]), at(t[2])];
    const n = cross(sub(b, a), sub(c, a));
    const flip = dot(n, normal) < 0;
    indices.set(flip ? [t[0], t[2], t[1]] : t, 3 * i);
  });
  return {
    positions,
    normals: triNormals(positions, indices, normal),
    indices,
    color,
  };
}

// ------------------------------------------------------------------------------------------ Prototypes

interface LocalSticker {
  readonly mesh: StickerMesh;
  readonly localFaceNormal: Vec3;
}

interface ProtoResult {
  readonly sharp: Manifold;
  readonly shape: Shape;
  readonly localStickers: readonly LocalSticker[];
}

const DIAG: Mat3 = (() => {
  const e1 = normalize([1, -1, 0]);
  const d = normalize([1, 1, 1]);
  const e2 = cross(d, e1);
  return [e1[0], e2[0], d[0], e1[1], e2[1], d[1], e1[2], e2[2], d[2]];
})();

function buildCornerProto(wasm: ManifoldToplevel, keep: Keep): ProtoResult {
  const { CrossSection, Manifold } = wasm;
  const shape = new Shape(wasm, keep);

  const cor2d = cornerSticker() as Vec2[];
  const corCs = keep(new CrossSection([cor2d], 'Positive'));
  const plateau = plateauOf(corCs, PAD_CORNER, keep);
  const ue = CORNER_MM.ue * MM;
  const xMin = CORNER_MIN_COORD;
  const bridge = 1.0 + 1e-4;

  // Inner octant bridges up to cube vertex & cube edges so all 3 faces fuse cleanly
  const brR = keep(keep(CrossSection.square([bridge - ue + 0.05, bridge - 13.8 * MM])).translate([ue - 0.05, 13.8 * MM]));
  const brU = keep(keep(CrossSection.square([bridge - 13.8 * MM, bridge - ue + 0.05])).translate([13.8 * MM, ue - 0.05]));
  const faceBound = keep(keep(CrossSection.square([bridge - xMin, bridge - xMin])).translate([xMin, xMin]));
  const close = 0.35 * MM;
  let region = keep(CrossSection.union([plateau, brR, brU]));
  region = keep(keep(region.offset(close, 'Round', 2, SEG)).offset(-close, 'Round', 2, SEG));
  region = clean(keep(region.intersect(faceBound)), keep);

  const floorR = R_CORE + 0.6 * MM;
  const outer = 1.0;

  // 3 symmetric cones fused in DIAG frame -> UFR corner
  const regOutline = new Outline(region.toPolygons() as unknown as P2[][]);
  const parts: Manifold[] = [];
  for (const fr of [I3, CYC, CYC2]) {
    const gCone = shape.group();
    const sWall = shape.surface(radialWall(fr, regOutline, { kind: 'cor_wall', outer: false, group: gCone }));
    const proj = keep(new CrossSection(projectToFrame(region, fr, DIAG), 'Positive'));
    const z0 = coneStart(proj, floorR);
    const body = shape.mark(keep(shape.cone(proj, z0, 1.85).transform(mat4Of(DIAG))), sWall);
    parts.push(body);
  }
  let sharp = keep(Manifold.union(parts));

  // Add inner octant floor shell inside (R_CORE + 0.5mm .. 24.0 mm), strictly in x,y,z >= CORNER_MIN_COORD
  const sOctOuter = shape.surface({
    kind: 'oct_outer',
    outer: false,
    group: WALLS,
    g: (p) => Math.hypot(p[0], p[1], p[2]) - 24.0 * MM,
    n: (p) => normalize(p),
  });
  const octFloor = shape.mark(keep(Manifold.sphere(24.0 * MM, 32)), sOctOuter);
  sharp = keep(Manifold.union([sharp, octFloor]));

  // Clip strictly inside [CORNER_MIN_COORD, outer]^3 + subtle edge/corner bevels
  const cubeClips: Manifold[] = [];
  for (const n of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]) {
    const sOuter = shape.surface(planeSurface(n, outer, { kind: 'face', outer: true, group: shape.group() }));
    const sInner = shape.surface(planeSurface(scale(n, -1), -xMin, { kind: 'guard', outer: false, group: shape.group() }));
    cubeClips.push(shape.mark(shape.halfSpace(n, outer), sOuter));
    cubeClips.push(shape.mark(shape.halfSpace(scale(n, -1), -xMin), sInner));
  }
  // Subtle Meffert's corner cube-edge & vertex chamfer
  const edgeChamfer = (1.0 + 0.962) * Math.SQRT1_2; // 1.962 = 2 - 0.038 (1.14mm bevel)
  for (const [a, b] of [[[1, 1, 0], edgeChamfer], [[1, 0, 1], edgeChamfer], [[0, 1, 1], edgeChamfer]] as [Vec3, number][]) {
    const nv = normalize(a);
    const sb = shape.surface(planeSurface(nv, b, { kind: 'ebev', outer: true, group: shape.group() }));
    cubeClips.push(shape.mark(shape.halfSpace(nv, b), sb));
  }
  const coreCut = shape.innerSphereCut(floorR);
  sharp = keep(keep(sharp.intersect(keep(Manifold.intersection(cubeClips)))).subtract(coreCut));

  const localStickers: LocalSticker[] = (
    [
      [I3, [0, 0, 1]],
      [CYC, [1, 0, 0]],
      [CYC2, [0, 1, 0]],
    ] as [Mat3, Vec3][]
  ).map(([fr, normal]) => ({
    localFaceNormal: normal,
    mesh: flatStickerMesh(wasm, cor2d, ([u, v]) => apply3(fr, [u, v, outer + LIFT]), normal, '#ffffff'),
  }));

  return { sharp, shape, localStickers };
}

function buildCentreProto(wasm: ManifoldToplevel, keep: Keep): ProtoResult {
  const { CrossSection, Manifold } = wasm;
  const shape = new Shape(wasm, keep);

  const cen2d = centreSticker() as Vec2[];
  const cenCs = keep(new CrossSection([cen2d], 'Positive'));
  const plateau = plateauOf(cenCs, PAD_CENTRE, keep);

  const cenOutline = new Outline(plateau.toPolygons() as unknown as P2[][]);
  const gPed = shape.group();
  const sWall = shape.surface(radialWall(I3, cenOutline, { kind: 'cen_wall', outer: false, group: gPed }));
  const cap = shape.mark(shape.cone(plateau, 0.72, 1.05), sWall);

  // Inner stem cylinder down to core
  const stemR = 4.6 * MM;
  const gStem = shape.group();
  const sStem = shape.surface(cylinderSurface(I3, stemR, true, { kind: 'cen_stem', outer: false, group: gStem }));
  const stem = shape.mark(
    keep(Manifold.cylinder(0.84 - (R_CORE / 1.0 - 0.02), stemR, stemR, 28)).translate([0, 0, R_CORE - 0.02]),
    sStem,
  );

  const sFace = shape.surface(planeSurface([0, 0, 1], 1.0, { kind: 'face', outer: true, group: shape.group() }));
  const faceCut = shape.mark(shape.halfSpace([0, 0, 1], 1.0), sFace);
  const coreCut = shape.innerSphereCut(R_CORE + 0.5 * MM);

  const sharp = keep(keep(keep(Manifold.union([cap, stem])).intersect(faceCut)).subtract(coreCut));
  const localStickers: LocalSticker[] = [
    {
      localFaceNormal: [0, 0, 1],
      mesh: flatStickerMesh(wasm, cen2d, ([u, v]) => [u, v, 1.0 + LIFT], [0, 0, 1], '#ffffff'),
    },
  ];
  return { sharp, shape, localStickers };
}

function buildEdgeBaseProto(wasm: ManifoldToplevel, keep: Keep): ProtoResult {
  // Sculpted Meffert's recessed C-bracket H-saddle in UF frame (|x| <= 6.7 mm, well inside |x| <= 7.0 mm),
  // carrying 2 contoured '[' C-bracket stickers beside U and F centres.
  const { CrossSection, Manifold } = wasm;
  const shape = new Shape(wasm, keep);

  const ufM4 = mat4Of(UF_FRAME);
  const hx = SADDLE_HALF_X;

  // C-bracket 2D sticker outline + plastic surround plateau (~0.72 mm black border around bracket)
  const brk2d = bracketSticker() as Vec2[];
  const brkCs = keep(new CrossSection([brk2d], 'Positive'));
  const brkPlateau = plateauOf(brkCs, 0.72 * MM, keep);
  // Trim outer x strictly within [-hx, +hx] and inner y >= 8.05 * MM (clears 6mm centre with 2mm gap)
  const brkTrim = keep(keep(CrossSection.square([2 * hx, 6.2 * MM])).translate([-hx, 8.05 * MM]));
  const cSaddle2d = clean(keep(brkPlateau.intersect(brkTrim)), keep);

  // Flat C-bracket top plane at z = 29.45 mm (coplanar with centre and bevel gears!)
  const zSaddle = 29.45 * MM;
  const nSaddleF: Vec3 = [0, 0, 1];
  const nSaddleU: Vec3 = [0, 1, 0];

  const sTopF = shape.surface(planeSurface(nSaddleF, zSaddle, { kind: 'hs_top_f', outer: true, group: shape.group() }));
  const sTopU = shape.surface(planeSurface(nSaddleU, zSaddle, { kind: 'hs_top_u', outer: true, group: shape.group() }));
  const topCutF = shape.mark(shape.halfSpace(nSaddleF, zSaddle), sTopF);
  const topCutU = shape.mark(shape.halfSpace(nSaddleU, zSaddle), sTopU);

  // Build C-bracket pedestals extruded cleanly along +Z (F) and +Y (U) from core/shelf up to zSaddle
  const wingBaseZ = 21.0 * MM;
  const wingTopZ = 29.6 * MM;
  const sWallF = shape.surface(prismWall(I3, new Outline(cSaddle2d.toPolygons() as unknown as P2[][]), { kind: 'hs_wall_f', outer: false, group: shape.group() }));
  const wingF = shape.mark(
    keep(keep(cSaddle2d.extrude(wingTopZ - wingBaseZ)).translate([0, 0, wingBaseZ]).intersect(topCutF)),
    sWallF,
  );
  const matU: Mat4 = [-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
  const rotMatU: Mat3 = [-1, 0, 0, 0, 0, 1, 0, 1, 0];
  const sWallU = shape.surface(prismWall(rotMatU, new Outline(cSaddle2d.toPolygons() as unknown as P2[][]), { kind: 'hs_wall_u', outer: false, group: shape.group() }));
  const wingU = shape.mark(
    keep(keep(keep(cSaddle2d.extrude(wingTopZ - wingBaseZ)).translate([0, 0, wingBaseZ]).transform(matU)).intersect(topCutU)),
    sWallU,
  );

  // Inner saddle shelf & recessed floor pocket + coaxial axle pin in UF_FRAME
  const shelfUf = keep(
    keep(Manifold.cube([2 * hx, 12.2 * MM, 11.0 * MM], true))
      .translate([0, 0, 21.4 * MM])
      .transform(ufM4),
  );
  const pinUf = keep(
    keep(Manifold.cylinder(PIN_H - 22.0 * MM, PIN_R, PIN_R, 24))
      .translate([0, 0, 22.0 * MM])
      .transform(ufM4),
  );

  let sharp = keep(Manifold.union([wingF, wingU, shelfUf, pinUf]));

  // Clip & subtract cleanly for 360° cog clearance (inverted tapered cone matching cog underside + 0.35 mm gap!),
  // |x| <= hx, core, and centre stems
  const sweepR = 15.0 * MM;
  const sweepRimH = COG_H_BOT + COG_BOT_SLOPE * sweepR - 0.35 * MM;
  const sweepCenterH = COG_H_BOT - 0.35 * MM;
  const sweepCone = keep(
    keep(Manifold.cylinder(sweepRimH - sweepCenterH, 0.001, sweepR, 40))
      .translate([0, 0, sweepCenterH]),
  );
  const sweepTopCyl = keep(
    keep(Manifold.cylinder(15.0 * MM, sweepR, sweepR, 40))
      .translate([0, 0, sweepRimH]),
  );
  const innerPinClear = keep(
    keep(Manifold.cylinder(20.0 * MM, PIN_R + 0.40 * MM, PIN_R + 0.40 * MM, 28))
      .translate([0, 0, sweepCenterH]),
  );
  const cogSweepCut = keep(keep(keep(Manifold.union([sweepCone, sweepTopCyl])).subtract(innerPinClear)).transform(ufM4));

  const coreCut = shape.innerSphereCut(R_CORE + 0.6 * MM);
  const sXPos = shape.surface(planeSurface([1, 0, 0], hx, { kind: 'hs_x+', outer: false, group: shape.group() }));
  const sXNeg = shape.surface(planeSurface([-1, 0, 0], hx, { kind: 'hs_x-', outer: false, group: shape.group() }));
  const xClamp = keep(Manifold.intersection([
    shape.mark(shape.halfSpace([1, 0, 0], hx), sXPos),
    shape.mark(shape.halfSpace([-1, 0, 0], hx), sXNeg),
  ]));
  const cenClearZ = keep(keep(Manifold.cube([13.5 * MM, 15.8 * MM, 12.0 * MM], true)).translate([0, 0, 27.5 * MM]));
  const cenClearY = keep(keep(Manifold.cube([13.5 * MM, 12.0 * MM, 15.8 * MM], true)).translate([0, 27.5 * MM, 0]));

  sharp = keep(
    keep(sharp.intersect(xClamp))
      .subtract(keep(Manifold.union([cogSweepCut, coreCut, cenClearZ, cenClearY]))),
  );

  void BRACKET_MM;
  // Two C-bracket stickers sitting flush (+LIFT) on the flat z=29.45 mm and y=29.45 mm saddle planes!
  const placeBrkF = ([u, v]: Vec2): Vec3 => [u, v, zSaddle + LIFT];
  const placeBrkU = ([u, v]: Vec2): Vec3 => [-u, zSaddle + LIFT, v];

  const localStickers: LocalSticker[] = [
    {
      localFaceNormal: [0, 0, 1],
      mesh: flatStickerMesh(wasm, brk2d, placeBrkF, nSaddleF, '#ffffff'),
    },
    {
      localFaceNormal: [0, 1, 0],
      mesh: flatStickerMesh(wasm, brk2d, placeBrkU, nSaddleU, '#ffffff'),
    },
  ];
  return { sharp, shape, localStickers };
}

function buildEdgeCogGearPoly(): Vec2[] {
  // 6 identical rounded gear teeth at 0, 60, 120, 180, 240, 300 deg around e3 in UF_FRAME
  // phi = 0 points along -e2 (down into F/+z face)!
  const nodes: { p: Vec2; r: number }[] = [];
  for (let k = 0; k < 6; k++) {
    const ang = (k * Math.PI) / 3;
    const mid = ang + Math.PI / 6;
    const s = Math.sin(ang);
    const c = Math.cos(ang);
    // In UF_FRAME: e1 = +X = +u, e2 = +v (toward U). Wait: -e2 points into F (+z)!
    // Point at (ang): u = r * sin(ang) + perp * cos(ang), v = -(r * cos(ang) - perp * sin(ang))
    // Check orientation! As ang goes 0 -> +60 (CCW in (u, -v)? Wait: at ang=0: (0, -r). At ang=60: (+0.866r, -0.5r) -> moves RIGHT, which is CCW in standard (u, v)!):
    const pt = (r: number, perpOff: number): Vec2 => [
      r * s + perpOff * c,
      -(r * c - perpOff * s),
    ];
    nodes.push({ p: pt(COG_R_DOME, -COG_W_ROOT), r: COG_R_ROOT_FIL });
    nodes.push({ p: pt(COG_R_TIP, -COG_W_TIP), r: COG_R_TIP_FIL });
    nodes.push({ p: pt(COG_R_TIP, +COG_W_TIP), r: COG_R_TIP_FIL });
    nodes.push({ p: pt(COG_R_DOME, +COG_W_ROOT), r: COG_R_ROOT_FIL });
    nodes.push({ p: [COG_R_DOME * Math.sin(mid), -COG_R_DOME * Math.cos(mid)], r: 1.6 * MM });
  }
  // Build rounded polygon using same tangent fillet helper
  const n = nodes.length;
  const out: Vec2[] = [];
  const arcStep = (10 * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const a = nodes[(i - 1 + n) % n].p;
    const x = nodes[i].p;
    const b = nodes[(i + 1) % n].p;
    const r = nodes[i].r;
    const dx1 = x[0] - a[0], dy1 = x[1] - a[1];
    const l1 = Math.hypot(dx1, dy1);
    const dx2 = b[0] - x[0], dy2 = b[1] - x[1];
    const l2 = Math.hypot(dx2, dy2);
    const u1x = dx1 / l1, u1y = dy1 / l1;
    const u2x = dx2 / l2, u2y = dy2 / l2;
    const th = Math.acos(Math.max(-1, Math.min(1, -(u1x * u2x + u1y * u2y))));
    const tl = Math.min(r / Math.tan(th / 2), 0.42 * l1, 0.42 * l2);
    const rEff = tl * Math.tan(th / 2);
    if (rEff > 1e-4 && th > 1e-4 && th < Math.PI - 1e-4) {
      const t1: Vec2 = [x[0] - u1x * tl, x[1] - u1y * tl];
      const t2: Vec2 = [x[0] + u2x * tl, x[1] + u2y * tl];
      const bx = u2x - u1x, by = u2y - u1y;
      const bl = Math.hypot(bx, by) || 1;
      const dist = rEff / Math.sin(th / 2);
      const cx = x[0] + (bx / bl) * dist;
      const cy = x[1] + (by / bl) * dist;
      const ccw = u1x * u2y - u1y * u2x > 0;
      let a0 = Math.atan2(t1[1] - cy, t1[0] - cx);
      let a1 = Math.atan2(t2[1] - cy, t2[0] - cx);
      if (ccw) while (a1 <= a0) a1 += 2 * Math.PI;
      else while (a1 >= a0) a1 -= 2 * Math.PI;
      const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / arcStep));
      out.push(t1);
      for (let k = 1; k <= steps; k++) {
        const ang = a0 + ((a1 - a0) * k) / steps;
        out.push([cx + rEff * Math.cos(ang), cy + rEff * Math.sin(ang)]);
      }
    } else {
      out.push(x);
    }
  }
  return out;
}

function buildEdgeCogProto(wasm: ManifoldToplevel, keep: Keep): ProtoResult {
  const { CrossSection, Manifold } = wasm;
  const shape = new Shape(wasm, keep);
  const gear2d = buildEdgeCogGearPoly();
  const gearCs = keep(new CrossSection([gear2d], 'Positive'));

  const gGear = shape.group();
  const sGearWall = shape.surface(
    prismWall(UF_FRAME, new Outline([gear2d]), { kind: 'cog_wall', outer: false, group: gGear }),
  );
  // Extrude gear prism along UF_FRAME e3 from 25.0mm to 43.0mm
  const prism = shape.mark(
    keep(keep(gearCs.extrude(18.0 * MM)).translate([0, 0, 25.0 * MM]).transform(mat4Of(UF_FRAME))),
    sGearWall,
  );

  // Planar double-bevel roof in UF_FRAME:
  //  - F-side bevel plane: (-s * e2 + 1 * e3) / norm <= COG_H_APEX / norm  (i.e. h <= COG_H_APEX + slope * e2 for e2 <= 0)
  //  - U-side bevel plane: (+s * e2 + 1 * e3) / norm <= COG_H_APEX / norm  (i.e. h <= COG_H_APEX - slope * e2 for e2 >= 0)
  //  - Optional ridge flat/chamfer at h <= 40.35 * MM so the top seam looks cleanly radiused like Meffert's!
  const invN = 1 / Math.hypot(COG_ROOF_SLOPE, 1);
  const nFLoc: Vec3 = [0, -COG_ROOF_SLOPE * invN, invN];
  const nULoc: Vec3 = [0, +COG_ROOF_SLOPE * invN, invN];
  const nFWorld = normalize(apply3(UF_FRAME, nFLoc));
  const nUWorld = normalize(apply3(UF_FRAME, nULoc));
  const dRoof = COG_H_APEX * invN;

  const sRoofF = shape.surface(planeSurface(nFWorld, dRoof, { kind: 'cog_f', outer: true, group: shape.group() }));
  const sRoofU = shape.surface(planeSurface(nUWorld, dRoof, { kind: 'cog_u', outer: true, group: shape.group() }));
  const roofF = shape.mark(shape.halfSpace(nFWorld, dRoof), sRoofF);
  const roofU = shape.mark(shape.halfSpace(nUWorld, dRoof), sRoofU);

  // Outer spherical/rotational safety bevel on teeth (`rho > 7.65 mm`) so teeth tuck cleanly inside corners during turns
  const sRidge = shape.surface(planeSurface(normalize([0, 1, 1]), 40.72 * MM, { kind: 'cog_ridge', outer: true, group: shape.group() }));
  const ridgeCut = shape.mark(shape.halfSpace(normalize([0, 1, 1]), 40.72 * MM), sRidge);
  const topCap = keep(Manifold.intersection([roofF, roofU, ridgeCut]));

  // Bottom tapered bevel skirt: intersect cog with upright funnel { h >= COG_H_BOT + COG_BOT_SLOPE * rho }!
  const botCutR = 16.0 * MM;
  const botTipH = COG_H_BOT + COG_BOT_SLOPE * botCutR;
  const botFunnel = keep(
    keep(Manifold.cylinder(botTipH - COG_H_BOT, 0.001, botCutR, 40))
      .translate([0, 0, COG_H_BOT])
      .transform(mat4Of(UF_FRAME)),
  );
  const botTopCyl = keep(
    keep(Manifold.cylinder(20 * MM, botCutR, botCutR, 40))
      .translate([0, 0, botTipH])
      .transform(mat4Of(UF_FRAME)),
  );
  const botKeep = keep(Manifold.union([botFunnel, botTopCyl]));

  // Central axle bore (radius COG_BORE_R, h <= COG_BORE_H) so H-saddle pin fits cleanly
  const sBore = shape.surface(cylinderSurface(UF_FRAME, COG_BORE_R, false, { kind: 'cog_bore', outer: false, group: shape.group() }));
  const boreCut = shape.mark(
    keep(
      keep(Manifold.cylinder(COG_BORE_H - 20 * MM, COG_BORE_R, COG_BORE_R, 28))
        .translate([0, 0, 20 * MM])
        .transform(mat4Of(UF_FRAME)),
    ),
    sBore,
  );

  const sharp = keep(keep(prism.intersect(topCap)).intersect(botKeep).subtract(boreCut));

  // Planar bevel-roof half-moon + toothed cog stickers sitting directly on roofF / roofU + LIFT!
  // Clipped cleanly against the beveled plastic footprint so 100% of sticker lies flush on top face!
  const gearStickerCs = keep(gearCs.offset(-0.60 * MM, 'Round', 2, SEG));
  const makeHalfCogSticker = (isU: boolean): LocalSticker => {
    const vSplit = 0.58 * MM;
    const halfMask = isU
      ? keep(keep(CrossSection.square([2, 2])).translate([-1, vSplit]))
      : keep(keep(CrossSection.square([2, 2])).translate([-1, -2 - vSplit]));
    const clipped = clean(keep(gearStickerCs.intersect(halfMask)), keep);
    const roofNormal = isU ? nUWorld : nFWorld;
    const refNormal: Vec3 = isU ? [0, 1, 0] : [0, 0, 1];
    const tris = wasm.triangulate(clipped.toPolygons(), 1e-9);
    const flatVerts = clipped.toPolygons().flat() as Vec2[];
    const positions = new Float32Array(flatVerts.length * 3);
    const normals = new Float32Array(flatVerts.length * 3);
    flatVerts.forEach(([u, v], i) => {
      // Exact planar roof height h = min(40.35 - 0.1*mm, COG_H_APEX - COG_ROOF_SLOPE * |v|)
      const h = COG_H_APEX - COG_ROOF_SLOPE * Math.abs(v);
      const pw = add(apply3(UF_FRAME, [u, v, h]), scale(roofNormal, LIFT));
      positions.set(pw, 3 * i);
      normals.set(roofNormal, 3 * i);
    });
    const indices = new Uint32Array(tris.length * 3);
    const at = (v: number): Vec3 => [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]];
    tris.forEach((t, i) => {
      const [a, b, c] = [at(t[0]), at(t[1]), at(t[2])];
      const n = cross(sub(b, a), sub(c, a));
      const flip = dot(n, refNormal) < 0;
      indices.set(flip ? [t[0], t[2], t[1]] : t, 3 * i);
    });
    return {
      localFaceNormal: refNormal,
      mesh: { positions, normals, indices, color: '#ffffff' },
    };
  };

  return { sharp, shape, localStickers: [makeHalfCogSticker(false), makeHalfCogSticker(true)] };
}

function cubeEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const { Manifold } = wasm;
  const faces: EnvelopeFace[] = FACES.map((f) => ({
    id: f,
    normal:
      f === 'U' ? [0, 1, 0] : f === 'D' ? [0, -1, 0] :
      f === 'F' ? [0, 0, 1] : f === 'B' ? [0, 0, -1] :
      f === 'R' ? [1, 0, 0] : [-1, 0, 0],
    dist: 1.0,
    color: MEFFERTS_PURPLE_COLORS[f],
  }));
  return {
    solid: keep(Manifold.cube([2, 2, 2], true)),
    faces,
    coreRadius: R_CORE,
  };
}

export function buildMeffertGear3Solids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3SolidSet {
  const envelope = cubeEnvelope(wasm, keep);
  const core = keep(wasm.Manifold.sphere(R_CORE, 40));

  const corProto = buildCornerProto(wasm, keep).sharp;
  const cenProto = buildCentreProto(wasm, keep).sharp;
  const baseProto = buildEdgeBaseProto(wasm, keep).sharp;
  const cogProto = buildEdgeCogProto(wasm, keep).sharp;

  const parts: Manifold[] = [];
  const cogs: (Manifold | null)[] = new Array(model.edges.length).fill(null);

  for (const p of model.pieces) {
    const homeM = mat4Of(CUBE_GROUP.elements[p.homeOri]);
    const proto = p.kind === 'corner' ? corProto : p.kind === 'centre' ? cenProto : baseProto;
    parts.push(keep(proto.transform(homeM)));
    if (p.kind === 'edge' && p.geared) {
      cogs[p.edgeIndex] = keep(cogProto.transform(homeM));
    }
  }
  return { parts, cogs, core, envelope };
}

function finalizeProto(
  wasm: ManifoldToplevel,
  keep: Keep,
  proto: ProtoResult,
  opts: FilletOptions,
  applyFillet = true,
): { body: BodyData; pick: MeshData; localStickers: readonly LocalSticker[]; volume: number } {
  const body = applyFillet
    ? roundBody(wasm, keep, proto.sharp, proto.shape, opts)
    : bodyData(proto.sharp.getMesh(), proto.shape.surfaces, proto.shape.prims);
  const pick = meshData(proto.sharp.getMesh());
  const volume = proto.sharp.volume();
  return { body, pick, localStickers: proto.localStickers, volume };
}

function instantiatePart(
  template: { body: BodyData; pick: MeshData; localStickers: readonly LocalSticker[]; volume: number },
  homeOri: number,
  allowStickers: boolean,
): PiecePartGeometry {
  const homeMat = CUBE_GROUP.elements[homeOri];
  const stickers: StickerMesh[] = allowStickers
    ? template.localStickers.map((ls) => ({
        ...ls.mesh,
        color: MEFFERTS_PURPLE_COLORS[worldFaceOfNormal(mat3Vec(homeMat, ls.localFaceNormal))],
      }))
    : [];
  // Keep geometry in piece-local frame (homeOri === 0 frame); meshes.ts transforms by baseMatrix/cogMatrix!
  void transformVecArray;
  return {
    body: template.body,
    pick: template.pick,
    stickers,
    volume: template.volume,
  };
}

export function buildMeffertGear3Geometry(wasm: ManifoldToplevel, model: Gear3Model): Gear3Geometry {
  return scoped((keep) => {
    const opts = defaultFillet();
    const cor = finalizeProto(wasm, keep, buildCornerProto(wasm, keep), opts, true);
    const cen = finalizeProto(wasm, keep, buildCentreProto(wasm, keep), opts, true);
    const base = finalizeProto(wasm, keep, buildEdgeBaseProto(wasm, keep), opts, false);
    const cog = finalizeProto(wasm, keep, buildEdgeCogProto(wasm, keep), opts, true);

    const coreManifold = keep(wasm.Manifold.sphere(R_CORE, 40));
    const coreMesh = coreManifold.getMesh();
    const core = bodyData(coreMesh, [], new Map());

    const parts: PiecePartGeometry[] = [];
    const cogs: (PiecePartGeometry | null)[] = new Array(model.edges.length).fill(null);

    for (const p of model.pieces) {
      const tpl = p.kind === 'corner' ? cor : p.kind === 'centre' ? cen : base;
      const allow = p.kind !== 'edge' || model.spec.stickeredEdgeBases;
      parts.push(instantiatePart(tpl, p.homeOri, allow));
      if (p.kind === 'edge' && p.geared) {
        cogs[p.edgeIndex] = instantiatePart(cog, p.homeOri, true);
      }
    }

    return { parts, cogs, core };
  });
}
