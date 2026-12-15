import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Mesh, Vec2 } from 'manifold-3d';
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { type FaceId, LOOK, MM, PATTERN } from '../config';
import { FACE_NORMAL, perpBasis } from '../geometry';

/**
 * Watertight stickerless 3D piece geometries for the MFJS MeiLong Polaris Cube using manifold-3d.
 *
 * Each piece kind (0 = Star Center, 1 = Corner, 2 = Edge Triangle) is built in its prototype frame:
 *   - Center: +z (F) face, 1 solid color ('F').
 *   - Corner: UFR (+1, +1, +1) corner, split cleanly along the 3 edge miter planes into 3 solid
 *             colored parts ('U', 'F', 'R').
 *   - Edge:   UFR U-F edge (x in [0, 0.4], y, z near 1), split along y = z into 2 solid colored
 *             parts ('U', 'F').
 *
 * Each colored sub-part carries smooth crease-split normals and subtle depth/wall vertex shading
 * so stickerless plastic seams read crisply like the real frosted MeiLong puzzle.
 */

export interface MeshData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly colors: Float32Array;
  readonly indices: Uint32Array;
}

export interface PickMeshData {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
}

export interface ColoredPart extends MeshData {
  /** Face in prototype frame whose solved color tints this molded plastic part. */
  readonly localFace: FaceId;
}

export interface ShapeGeometry {
  /** Watertight colored parts (1 for center, 3 for corner, 2 for edge). */
  readonly parts: readonly ColoredPart[];
  /** Sharp unsplit body mesh used on hidden PICK_LAYER for fast raycasting. */
  readonly pick: PickMeshData;
  /** Exact (gap-free) solid volume in normalized units^3. */
  readonly volume: number;
  /** Number of connected components of the unsplit body (asserted === 1). */
  readonly components: number;
}

export interface CsgOptions {
  readonly gap: number;
  readonly boxRound: number;
  readonly cutRound: number;
  readonly starScale: number;
  readonly starValleyR: number;
  readonly starTipR: number;
  readonly starArmThick: number;
  readonly capShellThick: number;
  readonly cornerCutOffset: number;
  readonly collarRad: number;
  readonly coreR: number;
  readonly mechR: number;
  readonly segments: number;
}

export function defaultCsgOptions(): CsgOptions {
  return {
    gap: LOOK.gapMm * MM,
    boxRound: LOOK.boxRoundMm * MM,
    cutRound: LOOK.cutRoundMm * MM,
    starScale: PATTERN.starScale,
    starValleyR: PATTERN.starValleyRadiusMm * MM,
    starTipR: PATTERN.starTipRadiusMm * MM,
    starArmThick: PATTERN.starArmThickMm * MM,
    capShellThick: PATTERN.capShellThickMm * MM,
    cornerCutOffset: PATTERN.cornerCutOffset,
    collarRad: (PATTERN.collarDeg * Math.PI) / 180,
    coreR: PATTERN.coreR,
    mechR: PATTERN.mechR,
    segments: LOOK.coneSegments,
  };
}

type Keep = <M extends { delete(): void }>(m: M) => M;

function frameTo(axis: Vec3, origin: Vec3): Mat4 {
  const [u, w] = perpBasis(axis);
  return [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, axis[0], axis[1], axis[2], 0, origin[0], origin[1], origin[2], 1];
}

function halfSpace(wasm: ManifoldToplevel, keep: Keep, normalOutward: Vec3, d: number): Manifold {
  // Keeps points where normalOutward · x <= d (inward = -normalOutward).
  // Build cube [0, 8] along +z then map +z to -normalOutward with origin at d * normalOutward!
  const n = normalize(normalOutward);
  const inward: Vec3 = [-n[0], -n[1], -n[2]];
  const box = keep(keep(wasm.Manifold.cube([8, 8, 8], true)).translate([0, 0, 4]));
  return keep(box.transform(frameTo(inward, scale(n, d))));
}

function roundedBox(wasm: ManifoldToplevel, keep: Keep, r: number): Manifold {
  if (r <= 1e-6) return keep(wasm.Manifold.cube([2, 2, 2], true));
  const ball = keep(wasm.Manifold.sphere(r, 32));
  const pts: Manifold[] = [];
  const d = 1 - r;
  for (let i = 0; i < 8; i++) {
    pts.push(keep(ball.translate([i & 1 ? d : -d, i & 2 ? d : -d, i & 4 ? d : -d])));
  }
  return keep(wasm.Manifold.hull(pts));
}

const SQRT10 = Math.sqrt(10);

/**
 * Exact analytic D4-symmetric 4-pointed star boundary with fixed vertex count (zero Clipper
 * quantization noise or staircase artifacts). Ordered strictly CCW around (0, 0).
 */
function starRing(opts: CsgOptions, inset: number, arcSegs = 20): Vec2[] {
  const sEff = opts.starScale - inset * SQRT10;
  const rTip = Math.max(0.002, opts.starTipR - inset);
  const rVal = Math.max(0.002, opts.starValleyR + inset);
  const cTip = sEff - rTip * SQRT10;
  const cVal = (sEff + rVal * SQRT10) / 4;

  // Quadrant 1 CCW boundary from +u axis to +v axis:
  const q1: Vec2[] = [];
  const aTipStart = 0;
  const aTipEnd = Math.atan2(3, 1); // normal of u + 3v = sEff is (1, 3)
  for (let i = 0; i <= arcSegs; i++) {
    const a = aTipStart + ((aTipEnd - aTipStart) * i) / arcSegs;
    q1.push([cTip + rTip * Math.cos(a), rTip * Math.sin(a)]);
  }
  const aValStart = Math.atan2(-3, -1); // -108.435 deg
  const aValEnd = Math.atan2(-1, -3); // -161.565 deg (CW concave arc through -135 deg)
  for (let i = 0; i <= arcSegs; i++) {
    const a = aValStart + ((aValEnd - aValStart) * i) / arcSegs;
    q1.push([cVal + rVal * Math.cos(a), cVal + rVal * Math.sin(a)]);
  }
  const aTopStart = Math.atan2(1, 3); // normal of 3u + v = sEff is (3, 1)
  const aTopEnd = Math.PI / 2;
  for (let i = 0; i < arcSegs; i++) {
    // omit i === arcSegs so q2's i === 0 seamlessly supplies (0, cTip + rTip)
    const a = aTopStart + ((aTopEnd - aTopStart) * i) / arcSegs;
    q1.push([rTip * Math.cos(a), cTip + rTip * Math.sin(a)]);
  }

  // Rotate q1 cleanly by 0, 90, 180, 270 deg around origin
  const out: Vec2[] = [];
  for (const [x, y] of q1) out.push([x, y]);
  for (const [x, y] of q1) out.push([-y, x]);
  for (const [x, y] of q1) out.push([-x, -y]);
  for (const [x, y] of q1) out.push([y, -x]);
  return out;
}

/**
 * 2D 4-pointed star cross section built from exact analytic `starRing` coordinates.
 */
export function starCrossSection(
  wasm: ManifoldToplevel,
  keep: Keep,
  opts: CsgOptions,
  inset: number,
): CrossSection {
  return keep(wasm.CrossSection.ofPolygons([starRing(opts, inset)]));
}

/**
 * Loft a single smooth, watertight 3D star solid directly from aligned analytic rings
 * `(inset, z)` using `Manifold.ofMesh` — zero stepped-pancake union seams.
 */
function loftStarSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  opts: CsgOptions,
  rings: ReadonlyArray<{ readonly inset: number; readonly z: number }>,
): Manifold {
  const polys = rings.map((r) => starRing(opts, r.inset));
  const ringN = polys[0].length;
  const numRings = rings.length;
  const verts: number[] = [];
  const tris: number[] = [];

  for (let r = 0; r < numRings; r++) {
    const z = rings[r].z;
    for (let i = 0; i < ringN; i++) {
      verts.push(polys[r][i][0], polys[r][i][1], z);
    }
  }
  const botCenterIdx = numRings * ringN;
  verts.push(0, 0, rings[0].z);
  const topCenterIdx = botCenterIdx + 1;
  verts.push(0, 0, rings[numRings - 1].z);

  // Quad strips between consecutive rings (CCW seen from outside)
  for (let r = 0; r < numRings - 1; r++) {
    const a0 = r * ringN;
    const b0 = (r + 1) * ringN;
    for (let i = 0; i < ringN; i++) {
      const ni = (i + 1) % ringN;
      tris.push(a0 + i, a0 + ni, b0 + ni);
      tris.push(a0 + i, b0 + ni, b0 + i);
    }
  }
  // Bottom cap (-z normal) & Top cap (+z normal) from center
  const topBase = (numRings - 1) * ringN;
  for (let i = 0; i < ringN; i++) {
    const ni = (i + 1) % ringN;
    tris.push(botCenterIdx, ni, i);
    tris.push(topCenterIdx, topBase + i, topBase + ni);
  }

  const mesh = new wasm.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(verts),
    triVerts: new Uint32Array(tris),
  });
  mesh.merge();
  return keep(wasm.Manifold.ofMesh(mesh));
}

/**
 * Compute the smooth 96-segment surface of revolution of `buildCornerCap` around `(1,1,1)/sqrt(3)`,
 * dilated by `pad` so rotating corner caps spin through the Star Center base with exact clearance
 * and zero hollow undercut cavities or jagged discrete sweep steps.
 */
function buildCornerSweepRevolve(
  wasm: ManifoldToplevel,
  keep: Keep,
  opts: CsgOptions,
  shrink: number,
  pad: number,
): Manifold {
  const cap = buildCornerCap(wasm, keep, opts, shrink);
  const m = cap.getMesh();
  const vp = m.vertProperties;
  const tv = m.triVerts;
  const nTri = tv.length / 3;
  const np = m.numProp;

  const invSqrt3 = 1 / Math.sqrt(3);
  const H_MIN = 0.0;
  const H_MAX = 1.76;
  const BINS = 180;
  const dh = (H_MAX - H_MIN) / BINS;
  const maxRho = new Float64Array(BINS + 1);

  const recordSeg = (p0: Vec3, p1: Vec3) => {
    const h0 = (p0[0] + p0[1] + p0[2]) * invSqrt3;
    const h1 = (p1[0] + p1[1] + p1[2]) * invSqrt3;
    const steps = Math.max(1, Math.ceil(Math.abs(h1 - h0) / (dh * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = p0[0] + (p1[0] - p0[0]) * t;
      const y = p0[1] + (p1[1] - p0[1]) * t;
      const z = p0[2] + (p1[2] - p0[2]) * t;
      const h = (x + y + z) * invSqrt3;
      const dx = x - h * invSqrt3;
      const dy = y - h * invSqrt3;
      const dz = z - h * invSqrt3;
      const rho = Math.hypot(dx, dy, dz);
      const bi = Math.round((h - H_MIN) / dh);
      for (let db = -1; db <= 1; db++) {
        const idx = bi + db;
        if (idx >= 0 && idx <= BINS && rho > maxRho[idx]) maxRho[idx] = rho;
      }
    }
  };

  for (let t = 0; t < nTri; t++) {
    const a = tv[3 * t] * np;
    const b = tv[3 * t + 1] * np;
    const c = tv[3 * t + 2] * np;
    const pa: Vec3 = [vp[a], vp[a + 1], vp[a + 2]];
    const pb: Vec3 = [vp[b], vp[b + 1], vp[b + 2]];
    const pc: Vec3 = [vp[c], vp[c + 1], vp[c + 2]];
    recordSeg(pa, pb);
    recordSeg(pb, pc);
    recordSeg(pc, pa);
  }

  // Axial dilation by `pad` so steep transitions stay strictly >= pad away from the revolved wall
  const hSpread = Math.ceil(pad / dh);
  const dilated = new Float64Array(BINS + 1);
  for (let i = 0; i <= BINS; i++) {
    let r = 0;
    for (let j = Math.max(0, i - hSpread); j <= Math.min(BINS, i + hSpread); j++) {
      if (maxRho[j] > r) r = maxRho[j];
    }
    dilated[i] = r > 1e-4 ? r + pad : 0;
  }

  // Find active non-zero range [lo..hi]
  let lo = 0;
  while (lo <= BINS && dilated[lo] <= 1e-5) lo++;
  let hi = BINS;
  while (hi >= 0 && dilated[hi] <= 1e-5) hi--;

  const profile: Vec2[] = [[0, H_MIN + lo * dh - pad]];
  for (let i = lo; i <= hi; i++) {
    profile.push([dilated[i], H_MIN + i * dh]);
  }
  profile.push([0, H_MIN + hi * dh + pad]);

  const revZ = keep(wasm.Manifold.revolve([profile], 96));
  const axis: Vec3 = [invSqrt3, invSqrt3, invSqrt3];
  return keep(revZ.transform(frameTo(axis, [0, 0, 0])));
}

/** Build Star Center solid (prototype on +z = F). */
function buildCenterSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  const zTop = 1.0;
  const zBase = 1.0 - opts.starArmThick;
  const topBevel = shrink > 0 ? Math.min(opts.cutRound, opts.starArmThick * 0.42) : 0;

  // 1. Build one smooth, watertight lofted outer star plate + smooth underside transition
  const rings: Array<{ readonly inset: number; readonly z: number }> = [
    { inset: shrink + 0.11, z: zBase - 0.14 },
    { inset: shrink + 0.078, z: zBase - 0.032 },
    { inset: shrink, z: zBase },
    { inset: shrink, z: zTop - topBevel },
  ];
  if (topBevel > 1e-5) {
    const bevelSteps = 5;
    for (let k = 1; k <= bevelSteps; k++) {
      const phi = ((Math.PI / 2) * k) / bevelSteps;
      rings.push({
        inset: shrink + topBevel * (1 - Math.cos(phi)),
        z: zTop - topBevel + topBevel * Math.sin(phi),
      });
    }
  }

  let plate = loftStarSolid(wasm, keep, opts, rings);
  plate = keep(plate.intersect(roundedBox(wasm, keep, shrink > 0 ? opts.boxRound : 0)));

  // 2. Full Skewb center pyramid (±x ± y - z <= -shrink*sqrt(3)) extending ALL THE WAY to
  //    coreR and up underneath the star arms, sculpted purely by 4 smooth 96-segment revolved
  //    corner raceways (zero hollow cavities, zero jagged sweep steps!).
  let body = roundedBox(wasm, keep, shrink > 0 ? opts.boxRound : 0);
  body = keep(body.intersect(halfSpace(wasm, keep, [0, 0, 1], zBase - 0.004)));
  body = keep(body.subtract(keep(wasm.Manifold.sphere(opts.coreR + shrink, 48))));

  const pad = Math.max(opts.gap, shrink * 2.0) * 0.55 + 0.008;
  const revUFR = buildCornerSweepRevolve(wasm, keep, opts, shrink, pad);
  const revUFL = keep(revUFR.rotate([0, 0, 90]));
  const revDFL = keep(revUFR.rotate([0, 0, 180]));
  const revDFR = keep(revUFR.rotate([0, 0, 270]));
  // Subtract revolved raceways cleanly below the outer face skin (z <= zBase - 0.002)
  const capSkin = halfSpace(wasm, keep, [0, 0, 1], zBase - 0.001);
  let combined = keep(plate.add(body));
  for (const rev of [revUFR, revUFL, revDFR, revDFL]) {
    const revInner = keep(rev.intersect(capSkin));
    combined = keep(combined.subtract(revInner));
  }
  // Clip cleanly to the 4 Skewb cut planes (±x ± y - z <= -shrink*sqrt(3))
  const s3 = shrink * Math.sqrt(3);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      combined = keep(combined.intersect(halfSpace(wasm, keep, [sx, sy, -1], -s3)));
    }
  }
  const parts = combined.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

/** Map a 3D prism extruded along +z onto face (+z, +y, or +x). */
function orientToFace(keep: Keep, m: Manifold, face: 'x' | 'y' | 'z'): Manifold {
  if (face === 'z') return m;
  if (face === 'x') return keep(m.rotate([0, 90, 0])); // +z -> +x
  return keep(m.rotate([-90, 0, 0])); // +z -> +y
}

/** Build the full 4-piece Corner Cap at UFR (+1,+1,+1) before splitting into Corner + 3 Edges. */
function buildCornerCap(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  const boxR = shrink > 0 ? opts.boxRound : 0;
  let shell = roundedBox(wasm, keep, boxR);
  // Keep octant x >= shrink, y >= shrink, z >= shrink
  shell = keep(shell.intersect(halfSpace(wasm, keep, [-1, 0, 0], -shrink)));
  shell = keep(shell.intersect(halfSpace(wasm, keep, [0, -1, 0], -shrink)));
  shell = keep(shell.intersect(halfSpace(wasm, keep, [0, 0, -1], -shrink)));

  // Hollow out the inner cube so the outer cap has thickness `capShellThick`
  const innerLim = 1.0 - opts.capShellThick;
  const innerCube = keep(
    keep(wasm.Manifold.cube([2, 2, 2], true)).translate([innerLim - 1, innerLim - 1, innerLim - 1]),
  );
  shell = keep(shell.subtract(innerCube));

  // Subtract the 3 Star Cutouts on +z, +y, +x (expanded by `shrink` so gap = 2*shrink = opts.gap!)
  // Flared at the top face with a single smooth conical chamfer so Edge triangles have zero stairsteps.
  const cutDepth = opts.capShellThick + 0.04;
  const cutBase = starCrossSection(wasm, keep, opts, -shrink);
  // Wide undercut below the cantilevered star lip so deep capShell (2.35mm) clears star arms at 10°-20°
  const cutDeep = starCrossSection(wasm, keep, opts, -(shrink + 0.055));
  const zLip = 1.0 - opts.starArmThick + 0.002;
  const deepH = zLip - (1.02 - cutDepth);
  const cutParts: Manifold[] = [
    keep(keep(cutBase.extrude(cutDepth)).translate([0, 0, 1.02 - cutDepth])),
    ...(deepH > 1e-4 ? [keep(keep(cutDeep.extrude(deepH)).translate([0, 0, 1.02 - cutDepth]))] : []),
  ];
  if (shrink > 0 && opts.cutRound > 1e-5) {
    const r = opts.cutRound;
    const scaleTop = 1 + r / 0.45;
    // Ruled frustum flaring outward from z = 1 - r up to z = 1 + 0.015 (note: always pass [s, s] to extrude!)
    const h = r + 0.015;
    const flared = keep(cutBase.extrude(h, 1, 0, [scaleTop, scaleTop])).translate([0, 0, 1.0 - r]);
    cutParts.push(keep(flared));
  }
  const cutZ = cutParts.length === 1 ? cutParts[0] : keep(wasm.Manifold.union(cutParts));
  for (const f of ['z', 'x', 'y'] as const) {
    shell = keep(shell.subtract(orientToFace(keep, cutZ, f)));
  }

  // Also ensure outer shell stays outside mechR (deep center cavity clearance) and core
  shell = keep(shell.subtract(keep(wasm.Manifold.sphere(opts.mechR + shrink, 48))));

  // Deep conical foot (34.2° inside r <= mechR so edges + corners fill all the way to coreR = 0.36)
  // tapering cleanly to a 28.5° bridge collar above r = mechR so outer star tips never collide!
  const axis: Vec3 = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
  const L = 1.9;
  const sinD = Math.sin(opts.collarRad);
  const tanD = Math.tan(opts.collarRad);
  let deepCollar = keep(wasm.Manifold.cylinder(L, 0, L * tanD, opts.segments));
  deepCollar = keep(deepCollar.transform(frameTo(axis, scale(axis, shrink / sinD))));
  deepCollar = keep(deepCollar.intersect(keep(wasm.Manifold.sphere(opts.mechR + 0.025, 48))));

  const upRad = (28.5 * Math.PI) / 180;
  let upCollar = keep(wasm.Manifold.cylinder(L, 0, L * Math.tan(upRad), opts.segments));
  upCollar = keep(upCollar.transform(frameTo(axis, scale(axis, shrink / Math.sin(upRad)))));

  let collar = keep(deepCollar.add(upCollar));
  collar = keep(collar.intersect(roundedBox(wasm, keep, boxR)));
  collar = keep(collar.subtract(keep(wasm.Manifold.sphere(opts.coreR + shrink, 48))));
  collar = keep(collar.intersect(halfSpace(wasm, keep, [-1, 0, 0], -shrink)));
  collar = keep(collar.intersect(halfSpace(wasm, keep, [0, -1, 0], -shrink)));
  collar = keep(collar.intersect(halfSpace(wasm, keep, [0, 0, -1], -shrink)));

  return keep(shell.add(collar));
}

/** Add tangent-ball bevel planes between plane `n1·x <= d1` and outer cube face `n2·x <= 1`. */
function bevelEdge(
  wasm: ManifoldToplevel,
  keep: Keep,
  solid: Manifold,
  n1Raw: Vec3,
  d1Raw: number,
  n2: Vec3,
  r: number,
): Manifold {
  if (r <= 1e-5) return solid;
  const len1 = length(n1Raw);
  const n1 = scale(n1Raw, 1 / len1);
  const d1 = d1Raw / len1;
  const k = dot(n1, n2);
  const det = 1 - k * k;
  if (det < 1e-6) return solid;
  // Center c = a*n1 + b*n2 satisfying n1·c = d1 - r, n2·c = 1 - r
  const rhs1 = d1 - r;
  const rhs2 = 1 - r;
  const a = (rhs1 - k * rhs2) / det;
  const b = (rhs2 - k * rhs1) / det;
  const c = [a * n1[0] + b * n2[0], a * n1[1] + b * n2[1], a * n1[2] + b * n2[2]] as const;
  let out = solid;
  for (const t of [0.32, 0.68]) {
    const nm = normalize([
      (1 - t) * n1[0] + t * n2[0],
      (1 - t) * n1[1] + t * n2[1],
      (1 - t) * n1[2] + t * n2[2],
    ]);
    out = keep(out.intersect(halfSpace(wasm, keep, nm, dot(nm, c) + r)));
  }
  return out;
}

/** Build Corner piece solid (prototype at UFR). */
function buildCornerSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  let solid = buildCornerCap(wasm, keep, opts, shrink);
  const norm = Math.sqrt(27);
  const cOff = opts.cornerCutOffset;
  const d = cOff - shrink * norm;
  // Corner keeps (-5,1,1)·x <= d, (1,-5,1)·x <= d, (1,1,-5)·x <= d
  const planes: Vec3[] = [
    [-5, 1, 1],
    [1, -5, 1],
    [1, 1, -5],
  ];
  for (const pn of planes) {
    solid = keep(solid.intersect(halfSpace(wasm, keep, pn, d / norm)));
  }
  if (shrink > 0) {
    const r = opts.cutRound;
    // Bevel cut planes against their 2 adjacent outer faces (not the opposite face where coefficient is +1 or -5)
    solid = bevelEdge(wasm, keep, solid, [-5, 1, 1], d, [0, 0, 1], r);
    solid = bevelEdge(wasm, keep, solid, [-5, 1, 1], d, [0, 1, 0], r);
    solid = bevelEdge(wasm, keep, solid, [1, -5, 1], d, [0, 0, 1], r);
    solid = bevelEdge(wasm, keep, solid, [1, -5, 1], d, [1, 0, 0], r);
    solid = bevelEdge(wasm, keep, solid, [1, 1, -5], d, [0, 1, 0], r);
    solid = bevelEdge(wasm, keep, solid, [1, 1, -5], d, [1, 0, 0], r);
  }
  const parts = solid.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

/** Build Edge Triangle piece solid (prototype at UFR's U-F edge: x small, y & z near 1). */
function buildEdgeSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  let solid = buildCornerCap(wasm, keep, opts, shrink);
  const norm = Math.sqrt(27);
  const cOff = opts.cornerCutOffset;
  const dPos = -(cOff + shrink * norm);
  const dOther = cOff - shrink * norm;
  // Outside corner along -x: (5,-1,-1)·x <= -(cOff + shrink*norm)
  solid = keep(solid.intersect(halfSpace(wasm, keep, [5, -1, -1], dPos / norm)));
  // Stay on corner side of the other two cut planes
  solid = keep(solid.intersect(halfSpace(wasm, keep, [1, -5, 1], dOther / norm)));
  solid = keep(solid.intersect(halfSpace(wasm, keep, [1, 1, -5], dOther / norm)));
  if (shrink > 0) {
    const r = opts.cutRound;
    solid = bevelEdge(wasm, keep, solid, [5, -1, -1], dPos, [0, 0, 1], r);
    solid = bevelEdge(wasm, keep, solid, [5, -1, -1], dPos, [0, 1, 0], r);
    solid = bevelEdge(wasm, keep, solid, [-1, 0, 0], -shrink, [0, 0, 1], r * 0.85);
    solid = bevelEdge(wasm, keep, solid, [-1, 0, 0], -shrink, [0, 1, 0], r * 0.85);
  }
  const parts = solid.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

/**
 * Convert a Manifold solid into vertex-shaded MeshData with automatic crease splitting (`>38°`)
 * and subtle depth shading so stickerless bevels and crevices look crisp and tactile.
 */
function toShadedMesh(mesh: Mesh, outerFaces: readonly FaceId[]): MeshData {
  const nTri = mesh.triVerts.length / 3;
  const numProp = mesh.numProp;
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;

  const getPos = (v: number): Vec3 => [vp[v * numProp], vp[v * numProp + 1], vp[v * numProp + 2]];

  // Compute per-triangle face normal & area
  const triN: Vec3[] = new Array(nTri);
  const triA: number[] = new Array(nTri);
  for (let t = 0; t < nTri; t++) {
    const a = getPos(tv[3 * t]);
    const b = getPos(tv[3 * t + 1]);
    const c = getPos(tv[3 * t + 2]);
    const cr = cross(sub(b, a), sub(c, a));
    const l = length(cr);
    triN[t] = l > 1e-12 ? scale(cr, 1 / l) : [0, 0, 1];
    triA[t] = l;
  }

  // Adjacency: vertex -> incident triangles
  const vertTris = new Map<number, number[]>();
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      let arr = vertTris.get(v);
      if (!arr) {
        arr = [];
        vertTris.set(v, arr);
      }
      arr.push(t);
    }
  }

  const COS_CREASE = Math.cos((38 * Math.PI) / 180);
  const positions = new Float32Array(nTri * 9);
  const normals = new Float32Array(nTri * 9);
  const colors = new Float32Array(nTri * 9);
  const indices = new Uint32Array(nTri * 3);

  const outerNormals = outerFaces.map((f) => FACE_NORMAL[f]);

  for (let t = 0; t < nTri; t++) {
    const fn = triN[t];
    // Vertex shading factor: outer cube faces = 1.0, internal walls/undersides subtly shaded
    let maxOuterDot = -1;
    for (const on of outerNormals) {
      const d = dot(fn, on);
      if (d > maxOuterDot) maxOuterDot = d;
    }

    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      const p = getPos(v);
      // Smooth normal: average incident triangles within 38 deg of fn
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (const nt of vertTris.get(v)!) {
        if (dot(fn, triN[nt]) >= COS_CREASE) {
          nx += triN[nt][0] * triA[nt];
          ny += triN[nt][1] * triA[nt];
          nz += triN[nt][2] * triA[nt];
        }
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      const idx = 3 * (3 * t + k);
      positions[idx] = p[0];
      positions[idx + 1] = p[1];
      positions[idx + 2] = p[2];
      normals[idx] = nx / nl;
      normals[idx + 1] = ny / nl;
      normals[idx + 2] = nz / nl;

      // Depth / wall shading
      const rMax = Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
      let shade = 1.0;
      if (maxOuterDot < 0.72) {
        // Wall or underside
        shade = rMax < 0.90 ? LOOK.underShade : LOOK.wallShade;
      } else if (rMax < 0.96) {
        shade = LOOK.wallShade;
      }
      colors[idx] = shade;
      colors[idx + 1] = shade;
      colors[idx + 2] = shade;
      indices[3 * t + k] = 3 * t + k;
    }
  }

  return { positions, normals, colors, indices };
}

function toPickMesh(mesh: Mesh): PickMeshData {
  const vp = mesh.vertProperties;
  const nVert = vp.length / mesh.numProp;
  const positions = new Float32Array(nVert * 3);
  for (let i = 0; i < nVert; i++) {
    positions[3 * i] = vp[i * mesh.numProp];
    positions[3 * i + 1] = vp[i * mesh.numProp + 1];
    positions[3 * i + 2] = vp[i * mesh.numProp + 2];
  }
  return { positions, indices: new Uint32Array(mesh.triVerts) };
}

/** Build the 3 watertight piece geometries (0=Center, 1=Corner, 2=Edge). */
export function buildAllShapeGeometries(
  wasm: ManifoldToplevel,
  opts: CsgOptions,
  computeExact = false,
): [ShapeGeometry, ShapeGeometry, ShapeGeometry] {
  const shrink = opts.gap / 2;

  const center = scoped((keep) => {
    const body = buildCenterSolid(wasm, keep, opts, shrink);
    const vol = computeExact ? buildCenterSolid(wasm, keep, opts, 0).volume() : body.volume();
    const comps = body.decompose().map(keep).length;
    return {
      parts: [{ localFace: 'F' as const, ...toShadedMesh(body.getMesh(), ['F']) }],
      pick: toPickMesh(body.getMesh()),
      volume: vol,
      components: comps,
    };
  });

  const corner = scoped((keep) => {
    const body = buildCornerSolid(wasm, keep, opts, shrink);
    const vol = computeExact ? buildCornerSolid(wasm, keep, opts, 0).volume() : body.volume();
    const comps = body.decompose().map(keep).length;
    // Split along diagonal miter planes into U (y>=x, y>=z), F (z>=x, z>=y), R (x>=y, x>=z)
    const wU = keep(
      keep(body.intersect(halfSpace(wasm, keep, [1, -1, 0], 0))).intersect(halfSpace(wasm, keep, [0, -1, 1], 0)),
    );
    const wF = keep(
      keep(body.intersect(halfSpace(wasm, keep, [1, 0, -1], 0))).intersect(halfSpace(wasm, keep, [0, 1, -1], 0)),
    );
    const wR = keep(
      keep(body.intersect(halfSpace(wasm, keep, [-1, 1, 0], 0))).intersect(halfSpace(wasm, keep, [-1, 0, 1], 0)),
    );
    const parts: ColoredPart[] = [
      { localFace: 'U', ...toShadedMesh(wU.getMesh(), ['U']) },
      { localFace: 'F', ...toShadedMesh(wF.getMesh(), ['F']) },
      { localFace: 'R', ...toShadedMesh(wR.getMesh(), ['R']) },
    ];
    return {
      parts,
      pick: toPickMesh(body.getMesh()),
      volume: vol,
      components: comps,
    };
  });

  const edge = scoped((keep) => {
    const body = buildEdgeSolid(wasm, keep, opts, shrink);
    const vol = computeExact ? buildEdgeSolid(wasm, keep, opts, 0).volume() : body.volume();
    const comps = body.decompose().map(keep).length;
    // Split along y = z into U (y >= z) and F (z >= y)
    const wU = keep(body.intersect(halfSpace(wasm, keep, [0, -1, 1], 0)));
    const wF = keep(body.intersect(halfSpace(wasm, keep, [0, 1, -1], 0)));
    const parts: ColoredPart[] = [
      { localFace: 'U', ...toShadedMesh(wU.getMesh(), ['U']) },
      { localFace: 'F', ...toShadedMesh(wF.getMesh(), ['F']) },
    ];
    return {
      parts,
      pick: toPickMesh(body.getMesh()),
      volume: vol,
      components: comps,
    };
  });

  return [center, corner, edge];
}

/** Export sharp/real solids for exact manifold-3d mid-turn collision verification in tests. */
export { buildCenterSolid, buildCornerSolid, buildEdgeSolid };

export async function loadManifold(wasmUrl?: string): Promise<ManifoldToplevel> {
  const { default: Module } = await import('manifold-3d');
  const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  wasm.setup();
  return wasm;
}
