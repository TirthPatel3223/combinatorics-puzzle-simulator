import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Mesh, Vec2 } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import type { BodyData, MeshData } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { GEAR_SPEC } from '../config';
import { CUBE_GROUP, UF_FRAME } from '../geometry';
import type { Gear3Model } from '../model';
import { buildBallGeometry, buildBallSolids } from './ball';
import { buildLanlanGeometry, buildLanlanSolids } from './lanlan';
import { LANLAN_SHAPES } from './lanlanShapes';
import { buildMorphixGeometry, buildMorphixSolids } from './morphix';
import { buildMeffertGear3Geometry, buildMeffertGear3Solids } from '../meffert/pieces';
import { type EnvelopeFace, type Keep, type ShapeEnvelope, buildShapeEnvelope, halfSpace, orthoBasis } from './envelopes';

/**
 * Manifold-3D piece & sticker generator for the Unified 3×3×3 Gear Family.
 *
 * Mechanical design (zero-collision cone-from-origin construction):
 *  - Every piece body (8 corners, 6 centres, 12 edge bases, 12 6-tooth bevel edge cogs) is built as
 *    an exact radial cone from the origin (0, 0, 0) with pairwise-disjoint footprints on the unit
 *    sphere S², subtracted by the inner core sphere and intersected with the puzzle's outer shape
 *    envelope (`buildShapeEnvelope`).
 *  - Corner rings have 20 bevel teeth (pitch 18°, teeth at 45° + 18°k around each face axis).
 *  - Edge cogs have 6 bevel teeth (pitch 60°, teeth at 30° + 60°k around the outward radial edge axis,
 *    with valleys at 0° and 180° receiving the corner teeth at 45°).
 *  - Because all moves rotate pieces around axes through (0, 0, 0), disjoint footprints on S² guarantee
 *    zero inter-piece overlap at rest across all solved and scrambled states, for every shape-mod!
 */

export interface StickerMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly color: string;
}

export interface PiecePartGeometry {
  readonly body: BodyData;
  /** The first so many indices of `body` are inner plastic: drawn dull, so the gaps between the pieces stay dark. */
  readonly dullIndices?: number;
  readonly pick: MeshData;
  readonly stickers: readonly StickerMesh[];
  readonly volume: number;
}

export interface Gear3Geometry {
  /** Per-piece base geometry (indices `0..25`, matching `model.pieces`). */
  readonly parts: readonly PiecePartGeometry[];
  /** Per-edge rotating cog geometry (indices `0..11`, `null` for non-geared E-slice edges on Extreme/Ultimate). */
  readonly cogs: readonly (PiecePartGeometry | null)[];
  /** Fixed central matte black core sphere. */
  readonly core: BodyData;
}

const CONE_R_MIN = 0.42;
const CONE_R_MAX = 2.4;

function mat3Transpose(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

export function mat4Of(r: Mat3, t: Vec3 = [0, 0, 0]): Mat4 {
  return [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, t[0], t[1], t[2], 1];
}

/** Extrude a 2D region on z = 1 into a radial cone from z = z0 to z = z1 (with scaleTop [k, k]!). */
export function radialCone(region: CrossSection, keep: Keep, z0: number, z1: number, divisions = 0): Manifold {
  const k = z1 / z0;
  return keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, divisions, 0, [k, k])).translate([0, 0, z0]));
}

/**
 * Build a smooth involute-like gear cross-section with `nTeeth` teeth on z = 1:
 *  - Teeth centered at `phaseRad + k * (2π / nTeeth)`.
 *  - Smooth trapezoidal-cosine flanks with rounded tips & root fillets for crisp realistic teeth.
 */
function gearProfilePolygon(
  nTeeth: number,
  rRoot: number,
  rTip: number,
  phaseRad: number,
  tipFrac: number,
  rootFrac: number,
  samplesPerTooth = 14,
): Vec2[] {
  const pts: Vec2[] = [];
  const step = (2 * Math.PI) / nTeeth;
  const halfTip = tipFrac * 0.5;
  const halfRoot = rootFrac * 0.5;
  const smoothstep = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };

  for (let k = 0; k < nTeeth; k++) {
    const a0 = phaseRad + k * step;
    for (let s = 0; s < samplesPerTooth; s++) {
      // u in [-0.5, 0.5) centered on the tooth peak at u = 0
      const u = s / samplesPerTooth - 0.5;
      const au = Math.abs(u);
      let h: number;
      if (au <= halfTip) {
        h = 1;
      } else if (au >= 0.5 - halfRoot) {
        h = 0;
      } else {
        const t = (au - halfTip) / Math.max(1e-6, 0.5 - halfRoot - halfTip);
        h = 1 - smoothstep(t);
      }
      const r = rRoot + (rTip - rRoot) * h;
      const a = a0 + u * step;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  return pts;
}

/**
 * Build a 20-tooth corner bevel ring cone around `+Z` (later rotated to `+X`, `+Y`, `+Z`).
 * Points INSIDE the cone satisfy `sqrt(u² + v²) / z <= R(theta)`, i.e. `z / sqrt(u² + v²) >= 1 / R(theta)`.
 * So where the corner has a TOOTH TIP extending inward toward the edge gear (`tan = cornerTipTan`),
 * `R(theta) = 1 / cornerTipTan` is LARGER; where the corner has a VALLEY clearing the edge tooth tip
 * (`tan = cornerRootTan`), `R(theta) = 1 / cornerRootTan` is SMALLER!
 */
function buildCornerRingConeZ(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const { cornerRingTeeth, cornerTipTan, cornerRootTan } = GEAR_SPEC;
  const rValley = 1 / cornerRootTan; // ~2.645
  const rTooth = 1 / cornerTipTan;   // ~4.098
  // Teeth at 45° + 18°k (so tooth peaks sit dead center at 45°, 135°, 225°, 315° = corner ridges!).
  const poly = gearProfilePolygon(
    cornerRingTeeth,
    rValley,
    rTooth,
    Math.PI / 4,
    0.20,
    0.34,
    10,
  );
  const cs = keep(new wasm.CrossSection([poly], 'Positive'));
  // Note: corner cone needs smaller z0 so the wide 76° cone still starts inside the core!
  return radialCone(cs, keep, 0.14, CONE_R_MAX);
}

/** Smooth circular cut cone around `+Z`: `z / sqrt(u² + v²) >= tanCut`. Used on non-geared edges (Extreme/Ultimate). */
function buildSmoothCutConeZ(wasm: ManifoldToplevel, keep: Keep, tanCut: number): Manifold {
  const r = 1 / tanCut;
  const cs = keep(wasm.CrossSection.circle(r, 64));
  return radialCone(cs, keep, 0.14, CONE_R_MAX);
}

const ROT_Z_TO_X: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0]; // maps (u, v, z) -> (z, u, v): angle 0 = +Y, 90° = +Z, 45° = UF!
const ROT_Z_TO_Y: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0]; // maps (u, v, z) -> (v, z, u): angle 0 = +Z, 90° = +X, 45° = FR!

/** Build the UFR corner radial cone (with 20-tooth bevel gear flanks on geared axes, smooth on non-geared Y). */
function buildCornerConeUFR(wasm: ManifoldToplevel, keep: Keep, yAxisGeared: boolean): Manifold {
  const ringZ = buildCornerRingConeZ(wasm, keep);
  const ringX = keep(ringZ.transform(mat4Of(ROT_Z_TO_X)));
  const ringY = yAxisGeared
    ? keep(ringZ.transform(mat4Of(ROT_Z_TO_Y)))
    : keep(buildSmoothCutConeZ(wasm, keep, GEAR_SPEC.smoothCutTan).transform(mat4Of(ROT_Z_TO_Y)));

  // Intersect all three axis cones + positive octant clip.
  let cone = keep(ringZ.intersect(ringX));
  cone = keep(cone.intersect(ringY));
  cone = keep(cone.intersect(halfSpace(wasm, keep, [-1, 0, 0], 0)));
  cone = keep(cone.intersect(halfSpace(wasm, keep, [0, -1, 0], 0)));
  cone = keep(cone.intersect(halfSpace(wasm, keep, [0, 0, -1], 0)));
  return cone;
}

/** Build the F centre radial cone (rounded square pyramid along `+Z`). */
function buildCentreConeF(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const w = GEAR_SPEC.centreHalf;
  const r = 0.042;
  const inner = keep(wasm.CrossSection.square([2 * (w - r), 2 * (w - r)], true));
  const rounded = keep(inner.offset(r, 'Round', 2, 16));
  return radialCone(rounded, keep, CONE_R_MIN, CONE_R_MAX);
}

/**
 * Build the UF 6-tooth bevel edge gear cog radial cone (in world coordinates at UF `(0, 1, 1)/√2`).
 * Teeth at 30°, 90°, 150°, 210°, 270°, 330° in UF_FRAME so valleys sit at 0° (+X) and 180° (-X),
 * meshing directly with the corner teeth at 45°!
 */
function buildEdgeCogConeUF(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const { edgeTeeth, edgeRootR, edgeTipR } = GEAR_SPEC;
  const poly = gearProfilePolygon(
    edgeTeeth,
    edgeRootR,
    edgeTipR,
    Math.PI / 6, // 30° -> valleys at 0° and 180°, teeth at 90° (toward U) and 270° (toward F)
    0.24,
    0.26,
    14,
  );
  const cs = keep(new wasm.CrossSection([poly], 'Positive'));
  const local = radialCone(cs, keep, CONE_R_MIN, CONE_R_MAX);
  return keep(local.transform(mat4Of(UF_FRAME)));
}

/**
 * Build the hidden-gear UFR corner cone (Geary Cube & Valentine Gear Cube):
 *  - Inside `r <= 0.90`: authentic 20-tooth bevel gear teeth (visible peeking through the seams mid-turn!).
 *  - Outside `r > 0.90`: sleek smooth circular sockets (`r = 0.312` around each adjacent edge axis)
 *    creating a flush, non-cogged exterior cube!
 */
function buildHiddenGearCornerConeUFR(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const innerGear = buildCornerConeUFR(wasm, keep, true);
  const innerPart = keep(innerGear.intersect(keep(wasm.Manifold.sphere(0.90, 48))));

  // Smooth outer shell: positive octant cut by 3 smooth circular edge-cap exclusion cones!
  // Pocket radius 0.326 strictly clears BOTH the smooth outer cap (0.306) AND the internal 6-tooth gear tips (0.316)!
  let outerOctant = keep(wasm.Manifold.cube([3, 3, 3])); // [0, 3]³
  const pocketProto = radialCone(keep(wasm.CrossSection.circle(0.326, 48)), keep, CONE_R_MIN, CONE_R_MAX);
  const ufPocket = keep(pocketProto.transform(mat4Of(UF_FRAME)));
  const frPocket = keep(ufPocket.transform(mat4Of(ROT_Z_TO_X)));
  const urPocket = keep(ufPocket.transform(mat4Of(ROT_Z_TO_Y)));
  const ctrHole = radialCone(keep(wasm.CrossSection.square([2 * 0.224, 2 * 0.224], true)), keep, CONE_R_MIN, CONE_R_MAX);
  const ctrHoleX = keep(ctrHole.transform(mat4Of(ROT_Z_TO_X)));
  const ctrHoleY = keep(ctrHole.transform(mat4Of(ROT_Z_TO_Y)));
  const ringSmoothZ = buildSmoothCutConeZ(wasm, keep, 0.220);
  const ringSmoothX = keep(ringSmoothZ.transform(mat4Of(ROT_Z_TO_X)));
  const ringSmoothY = keep(ringSmoothZ.transform(mat4Of(ROT_Z_TO_Y)));

  outerOctant = keep(outerOctant.intersect(ringSmoothZ));
  outerOctant = keep(outerOctant.intersect(ringSmoothX));
  outerOctant = keep(outerOctant.intersect(ringSmoothY));
  outerOctant = keep(outerOctant.subtract(ufPocket));
  outerOctant = keep(outerOctant.subtract(frPocket));
  outerOctant = keep(outerOctant.subtract(urPocket));
  outerOctant = keep(outerOctant.subtract(ctrHole));
  outerOctant = keep(outerOctant.subtract(ctrHoleX));
  outerOctant = keep(outerOctant.subtract(ctrHoleY));

  const outerPart = keep(outerOctant.subtract(keep(wasm.Manifold.sphere(0.90, 48))));
  // Overlap bridge strictly outside the gear tooth zone (`outerOctant` itself clears the cog everywhere!).
  const bridge = keep(
    keep(outerOctant.intersect(keep(wasm.Manifold.sphere(0.91, 48)))).subtract(keep(wasm.Manifold.sphere(0.88, 48))),
  );
  return keep(wasm.Manifold.union([innerPart, outerPart, bridge]));
}

/**
 * Build the hidden-gear UF edge cog cone (Geary Cube & Valentine Gear Cube):
 *  - Inside `r <= 0.896`: real 6-tooth bevel gear cog (meshes with the internal corner teeth!).
 *  - Outside `r >= 0.904`: sleek smooth circular cap (`r = 0.306`) flush with the outer cube!
 *  - Joined seamlessly by an internal axle stem (`r_cone = 0.195 < 0.218`) with zero overlap!
 */
function buildHiddenGearCogConeUF(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const innerCog = buildEdgeCogConeUF(wasm, keep);
  const innerPart = keep(innerCog.intersect(keep(wasm.Manifold.sphere(0.896, 48))));

  const smoothCapLocal = radialCone(keep(wasm.CrossSection.circle(0.306, 48)), keep, CONE_R_MIN, CONE_R_MAX);
  const smoothCap = keep(smoothCapLocal.transform(mat4Of(UF_FRAME)));
  const outerPart = keep(smoothCap.subtract(keep(wasm.Manifold.sphere(0.904, 48))));

  const stemLocal = radialCone(keep(wasm.CrossSection.circle(0.195, 32)), keep, CONE_R_MIN, CONE_R_MAX);
  const stem = keep(
    keep(keep(stemLocal.transform(mat4Of(UF_FRAME))).intersect(keep(wasm.Manifold.sphere(0.92, 48)))).subtract(
      keep(wasm.Manifold.sphere(0.87, 48)),
    ),
  );
  return keep(wasm.Manifold.union([innerPart, outerPart, stem]));
}

/**
 * Build the 4-heart interlocking floral motif on a `[-1, 1]²` face for David Pitcher's
 * Valentine Gear Cube (4 hearts radiating outward along +U, -U, +V, -V from the face centre!).
 */
function buildValentineFaceMask(wasm: ManifoldToplevel, keep: Keep): CrossSection {
  const oneHeart = (): Vec2[] => {
    const pts: Vec2[] = [];
    const N = 72;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const u = (hx / 16) * 0.49;
      const v = 0.08 + ((hy + 17) / 29) * 0.87;
      pts.push([u, v]);
    }
    // Ensure CCW (positive signed area) for CrossSection('Positive')!
    let area2 = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      area2 += x0 * y1 - x1 * y0;
    }
    return area2 < 0 ? pts.reverse() : pts;
  };
  const base = oneHeart();
  const rot90 = (pts: Vec2[], k: number): Vec2[] => {
    const c = [1, 0, -1, 0][k];
    const s = [0, 1, 0, -1][k];
    return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
  };
  // Four hearts along +V, -U, -V, +U plus a central small diamond rose connecting their four tips!
  const hearts = [0, 1, 2, 3].map((k) => keep(new wasm.CrossSection([rot90(base, k)], 'Positive')));
  const centerRose = keep(keep(wasm.CrossSection.square([0.24, 0.24], true)).rotate(45));
  return keep(wasm.CrossSection.union([...hearts, centerRose]));
}
/**
 * Build the UF non-rotating geared edge base radial cone (sits cleanly between the U & F centres
 * and outside the full 360° rotational sweep of the 6-tooth edge cog!).
 */
function buildGearedEdgeBaseConeUF(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const { edgeBaseHalfTan, edgeBaseClearR, edgeBaseMinCoord } = GEAR_SPEC;
  // On z_local = 1 in UF_FRAME:
  //   - |u| <= edgeBaseHalfTan (clears corner tooth tips at 0.244!)
  //   - |v| <= (1 - edgeBaseMinCoord) / (1 + edgeBaseMinCoord) (clears sweeping adjacent-slice edge cogs at 0.362!)
  //   - Outside the circular gear pocket r >= edgeBaseClearR (so the 6-tooth cog spins 360° freely!).
  const vMax = (1 - edgeBaseMinCoord) / (1 + edgeBaseMinCoord);
  const rect = keep(wasm.CrossSection.square([2 * edgeBaseHalfTan, 2 * vMax], true));
  const cornerRounded = keep(keep(rect.offset(-0.02, 'Round', 2, 12)).offset(0.02, 'Round', 2, 12));
  const cogPocket = keep(wasm.CrossSection.circle(edgeBaseClearR, 48));
  const base2d = keep(cornerRounded.subtract(cogPocket));
  const local = radialCone(base2d, keep, CONE_R_MIN, CONE_R_MAX);
  return keep(local.transform(mat4Of(UF_FRAME)));
}

/**
 * Build a rigid non-geared edge radial cone (at UF position, later rotated to E-slice FR/FL/BR/BL
 * on Gear Cube Extreme & Ultimate!). Fills smoothly between the two adjacent centres and corners!
 */
function buildPlainEdgeConeUF(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const gap = 0.016;
  const halfU = GEAR_SPEC.smoothCutTan - gap; // clears the smooth corner cut at 0.340!
  // Stay strictly outside the sweeping M/S-slice gear cogs (`edgeBaseMinCoord = 0.364`)!
  const vMax = (1 - GEAR_SPEC.edgeBaseMinCoord) / (1 + GEAR_SPEC.edgeBaseMinCoord);
  const rect = keep(wasm.CrossSection.square([2 * halfU, 2 * vMax], true));
  const rounded = keep(keep(rect.offset(-0.025, 'Round', 2, 12)).offset(0.025, 'Round', 2, 12));
  const local = radialCone(rounded, keep, CONE_R_MIN, CONE_R_MAX);
  return keep(local.transform(mat4Of(UF_FRAME)));
}

// ------------------------------------------------------------------------------------------------
// Smooth creased normals & Mesh extraction

/**
 * Convert a Manifold mesh into a Three.js-ready BodyData with crisp crease-angle normals:
 * faces meeting at < `creaseDeg` share smooth area-weighted vertex normals (ideal for gear teeth
 * and curved shape-mod shells), while sharper edges stay razor-crisp!
 */
export function buildCreasedBodyData(mesh: Mesh, creaseDeg = 34): BodyData {
  const P = mesh.numProp;
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;
  const nVert = vp.length / P;
  const nTri = tv.length / 3;

  // Canonicalize split vertices so smooth shading works across manifold seams.
  const canon = new Uint32Array(nVert);
  for (let i = 0; i < nVert; i++) canon[i] = i;
  if (mesh.mergeFromVert) {
    for (let i = 0; i < mesh.mergeFromVert.length; i++) {
      canon[mesh.mergeFromVert[i]] = mesh.mergeToVert[i];
    }
  }

  const posOf = (v: number): Vec3 => [vp[v * P], vp[v * P + 1], vp[v * P + 2]];

  const triN: Vec3[] = new Array(nTri);
  const triW: number[] = new Array(nTri);
  const vertTris: number[][] = Array.from({ length: nVert }, () => []);

  for (let t = 0; t < nTri; t++) {
    const a = posOf(tv[3 * t]);
    const b = posOf(tv[3 * t + 1]);
    const c = posOf(tv[3 * t + 2]);
    const g = cross(sub(b, a), sub(c, a));
    const l = length(g);
    if (l < 1e-14) {
      triN[t] = [0, 0, 1];
      triW[t] = 0;
      continue;
    }
    triN[t] = scale(g, 1 / l);
    triW[t] = l;
    vertTris[canon[tv[3 * t]]].push(t);
    vertTris[canon[tv[3 * t + 1]]].push(t);
    vertTris[canon[tv[3 * t + 2]]].push(t);
  }

  const cosLim = Math.cos((creaseDeg * Math.PI) / 180);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const lookup = new Map<string, number>();
  const q = (x: number) => Math.round(x * 1e5);

  for (let t = 0; t < nTri; t++) {
    if (triW[t] <= 0) continue;
    const nt = triN[t];
    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      const cv = canon[v];
      const p = posOf(v);
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (const u of vertTris[cv]) {
        if (dot(nt, triN[u]) >= cosLim) {
          nx += triN[u][0] * triW[u];
          ny += triN[u][1] * triW[u];
          nz += triN[u][2] * triW[u];
        }
      }
      const nl = Math.hypot(nx, ny, nz);
      const n: Vec3 = nl > 1e-12 ? [nx / nl, ny / nl, nz / nl] : nt;
      const key = `${q(p[0])},${q(p[1])},${q(p[2])},${Math.round(n[0] * 100)},${Math.round(n[1] * 100)},${Math.round(n[2] * 100)}`;
      let idx = lookup.get(key);
      if (idx === undefined) {
        idx = positions.length / 3;
        lookup.set(key, idx);
        positions.push(p[0], p[1], p[2]);
        normals.push(n[0], n[1], n[2]);
      }
      indices.push(idx);
    }
  }

  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    indices: Uint32Array.from(indices),
  };
}

export function rawPickData(mesh: Mesh): MeshData {
  const P = mesh.numProp;
  const n = mesh.vertProperties.length / P;
  const positions = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    positions[3 * i] = mesh.vertProperties[i * P];
    positions[3 * i + 1] = mesh.vertProperties[i * P + 1];
    positions[3 * i + 2] = mesh.vertProperties[i * P + 2];
  }
  return { positions, indices: Uint32Array.from(mesh.triVerts) };
}

// ------------------------------------------------------------------------------------------------
// Automatic exact sticker slicing from planar envelope faces

/**
 * Slice a piece solid `worldSolid` (sitting in its solved home pose!) against every planar face of
 * `envelope`, inset with uniform black plastic margin and rounded corners, and transform the sticker
 * back into the piece's prototype local frame (`invHomeOri`).
 */
function slicePlanarStickers(
  wasm: ManifoldToplevel,
  keep: Keep,
  worldSolid: Manifold,
  faces: readonly EnvelopeFace[],
  invHomeMat: Mat3,
  margin: number,
  cornerR: number,
  lift: number,
  faceMask?: CrossSection | null,
): StickerMesh[] {
  const out: StickerMesh[] = [];
  for (const face of faces) {
    const n = normalize(face.normal);
    const [u, v] = orthoBasis(n);
    // Transform worldSolid into face frame where face plane is z' = face.dist!
    const toFace: Mat4 = [
      u[0], v[0], n[0], 0,
      u[1], v[1], n[1], 0,
      u[2], v[2], n[2], 0,
      0, 0, 0, 1,
    ];
    const aligned = keep(worldSolid.transform(toFace));
    const bb = aligned.boundingBox();
    if (bb.max[2] < face.dist - 0.008) continue;

    // Slice just below the flat face plane to get the exact 2D facet polygon!
    let rawSlice = keep(aligned.slice(face.dist - 0.003));
    if (rawSlice.isEmpty() || rawSlice.area() < 0.004) continue;

    // Inset by -(margin + cornerR) then round outward by +cornerR (playbook recipe).
    let shrunk = keep(rawSlice.offset(-(margin + cornerR), 'Round', 2, 14));
    if (shrunk.isEmpty()) continue;
    let rounded = keep(keep(shrunk.offset(cornerR, 'Round', 2, 14)).simplify(0.0005));
    if (faceMask) {
      rounded = keep(rounded.intersect(faceMask));
    }
    if (rounded.isEmpty() || rounded.area() < 0.0015) continue;

    const polys = rounded.toPolygons();
    const flat: Vec2[] = polys.flat();
    const tris = wasm.triangulate(polys, 1e-8);
    if (tris.length === 0) continue;

    const localN = normalize(mat3Vec(invHomeMat, n));
    const zLift = face.dist + lift;
    const positions = new Float32Array(flat.length * 3);
    const normals = new Float32Array(flat.length * 3);
    for (let i = 0; i < flat.length; i++) {
      const [pu, pv] = flat[i];
      const worldP: Vec3 = add(add(scale(u, pu), scale(v, pv)), scale(n, zLift));
      const localP = mat3Vec(invHomeMat, worldP);
      positions.set(localP, 3 * i);
      normals.set(localN, 3 * i);
    }

    const indices = new Uint32Array(tris.length * 3);
    const at = (idx: number): Vec3 => [positions[3 * idx], positions[3 * idx + 1], positions[3 * idx + 2]];
    for (let i = 0; i < tris.length; i++) {
      const [ia, ib, ic] = tris[i];
      const triNormal = cross(sub(at(ib), at(ia)), sub(at(ic), at(ia)));
      if (dot(triNormal, localN) < 0) {
        indices.set([ia, ic, ib], 3 * i);
      } else {
        indices.set([ia, ib, ic], 3 * i);
      }
    }
    out.push({ positions, normals, indices, color: face.color });
  }
  return out;
}

/** Build a slightly shrunk tile-inset corner cone (for curved conformal tiles with uniform black plastic rims). */
function buildCornerTileConeUFR(wasm: ManifoldToplevel, keep: Keep, yAxisGeared: boolean, inset = 0.026): Manifold {
  const { cornerRingTeeth, cornerTipTan, cornerRootTan } = GEAR_SPEC;
  const rValley = 1 / (cornerRootTan + inset);
  const rTooth = 1 / (cornerTipTan + inset);
  const poly = gearProfilePolygon(cornerRingTeeth, rValley, rTooth, Math.PI / 4, 0.16, 0.38, 10);
  const ringZ = radialCone(keep(new wasm.CrossSection([poly], 'Positive')), keep, 0.14, CONE_R_MAX);
  const ringX = keep(ringZ.transform(mat4Of(ROT_Z_TO_X)));
  const ringY = yAxisGeared
    ? keep(ringZ.transform(mat4Of(ROT_Z_TO_Y)))
    : keep(buildSmoothCutConeZ(wasm, keep, GEAR_SPEC.smoothCutTan + inset).transform(mat4Of(ROT_Z_TO_Y)));
  let cone = keep(ringZ.intersect(ringX));
  cone = keep(cone.intersect(ringY));
  cone = keep(cone.intersect(halfSpace(wasm, keep, [-1, 0, 0], 0)));
  cone = keep(cone.intersect(halfSpace(wasm, keep, [0, -1, 0], 0)));
  cone = keep(cone.intersect(halfSpace(wasm, keep, [0, 0, -1], 0)));
  return cone;
}

function buildCentreTileConeF(wasm: ManifoldToplevel, keep: Keep, inset = 0.026): Manifold {
  const w = Math.max(0.06, GEAR_SPEC.centreHalf - inset);
  const r = 0.036;
  const inner = keep(wasm.CrossSection.square([2 * (w - r), 2 * (w - r)], true));
  const rounded = keep(inner.offset(r, 'Round', 2, 16));
  return radialCone(rounded, keep, CONE_R_MIN, CONE_R_MAX);
}

function buildEdgeCogTileConeUF(wasm: ManifoldToplevel, keep: Keep, inset = 0.026): Manifold {
  const { edgeTeeth, edgeRootR, edgeTipR } = GEAR_SPEC;
  const poly = gearProfilePolygon(
    edgeTeeth,
    Math.max(0.08, edgeRootR - inset),
    Math.max(0.12, edgeTipR - inset),
    Math.PI / 6,
    0.20,
    0.30,
    14,
  );
  const cs = keep(new wasm.CrossSection([poly], 'Positive'));
  const local = radialCone(cs, keep, CONE_R_MIN, CONE_R_MAX);
  return keep(local.transform(mat4Of(UF_FRAME)));
}

/**
 * Extract smooth curved conformal tiles directly from a shrunk-cone solid intersected with
 * `envelope.solid` and each curved color zone's clip volume!
 */
function extractCurvedTiles(
  keep: Keep,
  tileConeWorld: Manifold,
  envelope: ShapeEnvelope,
  coreCut: Manifold,
  invHomeMat: Mat3,
  lift: number,
): StickerMesh[] {
  const zones = envelope.curvedZones;
  if (!zones || zones.length === 0) return [];

  const baseShell = keep(keep(tileConeWorld.intersect(envelope.solid)).subtract(coreCut));
  if (baseShell.isEmpty()) return [];

  const out: StickerMesh[] = [];
  for (const zone of zones) {
    const clipped = zone.clip ? keep(baseShell.intersect(zone.clip)) : baseShell;
    if (clipped.isEmpty()) continue;

    const mesh = clipped.getMesh();
    const P = mesh.numProp;
    const vp = mesh.vertProperties;
    const tv = mesh.triVerts;
    const nVert = vp.length / P;
    const nTri = tv.length / 3;
    const posOf = (v: number): Vec3 => [vp[v * P], vp[v * P + 1], vp[v * P + 2]];

    // Collect shell triangles and accumulate smooth vertex normals on the curved shell.
    const shellTris: number[] = [];
    const accN = new Float64Array(nVert * 3);

    for (let t = 0; t < nTri; t++) {
      const i0 = tv[3 * t];
      const i1 = tv[3 * t + 1];
      const i2 = tv[3 * t + 2];
      const a = posOf(i0);
      const b = posOf(i1);
      const c = posOf(i2);
      const g = cross(sub(b, a), sub(c, a));
      const l = length(g);
      if (l < 1e-12) continue;
      const n = scale(g, 1 / l);
      const centroid: Vec3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      if (!zone.onShell(centroid, n)) continue;

      shellTris.push(t);
      for (const idx of [i0, i1, i2]) {
        accN[3 * idx] += g[0];
        accN[3 * idx + 1] += g[1];
        accN[3 * idx + 2] += g[2];
      }
    }
    if (shellTris.length === 0) continue;

    const remap = new Map<number, number>();
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (const t of shellTris) {
      for (let k = 0; k < 3; k++) {
        const v = tv[3 * t + k];
        let ni = remap.get(v);
        if (ni === undefined) {
          ni = positions.length / 3;
          remap.set(v, ni);
          const p = posOf(v);
          const wn = normalize([accN[3 * v], accN[3 * v + 1], accN[3 * v + 2]]);
          const liftedWorld = add(p, scale(wn, lift));
          const lp = mat3Vec(invHomeMat, liftedWorld);
          const ln = normalize(mat3Vec(invHomeMat, wn));
          positions.push(lp[0], lp[1], lp[2]);
          normals.push(ln[0], ln[1], ln[2]);
        }
        indices.push(ni);
      }
    }

    out.push({
      positions: Float32Array.from(positions),
      normals: Float32Array.from(normals),
      indices: Uint32Array.from(indices),
      color: zone.color,
    });
  }

  return out;
}

// ------------------------------------------------------------------------------------------------
// Main build entry points (for app rendering & for exact solid overlap testing!)

export interface Gear3SolidSet {
  /** World-space solved solid for each piece base (`0..25`). */
  readonly parts: readonly Manifold[];
  /** World-space solved solid for each geared edge cog (`0..11`, or `null` if non-geared). */
  readonly cogs: readonly (Manifold | null)[];
  readonly core: Manifold;
  readonly envelope: ShapeEnvelope;
}

/**
 * Build the exact world-space solved Manifold solids for every piece of `model`.
 * Used both by `buildGear3Geometry` and by exact boolean zero-overlap unit tests!
 */
export function buildGear3Solids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3SolidSet {
  if (model.spec.id === 'gear-cube') return buildMeffertGear3Solids(wasm, keep, model);
  // The Gear Ball, the Gear Mastermorphix and the LanLan shapes have their own photo-fitted builders (ball.ts,
  // morphix.ts, lanlan.ts); every other shape uses the shared radial-cone family.
  if (model.spec.shape === 'ball') return buildBallSolids(wasm, keep, model);
  if (model.spec.shape === 'mastermorphix') return buildMorphixSolids(wasm, keep, model);
  if (LANLAN_SHAPES[model.spec.shape]) return buildLanlanSolids(wasm, keep, model);
  const envelope = buildShapeEnvelope(wasm, keep, model.spec.shape);
  const rCore = envelope.coreRadius ?? GEAR_SPEC.coreRadius;
  const coreCut = keep(wasm.Manifold.sphere(rCore + 0.004, 48));
  const core = keep(wasm.Manifold.sphere(rCore, 48));

  const yAxisGeared = model.axisGeared.Y;
  const hidden = model.spec.hiddenGears;
  const cornerProto = hidden
    ? buildHiddenGearCornerConeUFR(wasm, keep)
    : buildCornerConeUFR(wasm, keep, yAxisGeared);
  const centreProto = buildCentreConeF(wasm, keep);
  const gearedBaseProto = buildGearedEdgeBaseConeUF(wasm, keep);
  const gearedCogProto = hidden
    ? buildHiddenGearCogConeUF(wasm, keep)
    : buildEdgeCogConeUF(wasm, keep);
  const plainEdgeProto = buildPlainEdgeConeUF(wasm, keep);

  const parts: Manifold[] = [];
  const cogs: (Manifold | null)[] = new Array(model.edges.length).fill(null);

  for (const p of model.pieces) {
    const homeM = mat4Of(CUBE_GROUP.elements[p.homeOri]);
    let baseCone: Manifold;
    if (p.kind === 'corner') {
      baseCone = keep(cornerProto.transform(homeM));
    } else if (p.kind === 'centre') {
      baseCone = keep(centreProto.transform(homeM));
    } else {
      baseCone = keep((p.geared ? gearedBaseProto : plainEdgeProto).transform(homeM));
    }
    const baseSolid = keep(keep(baseCone.intersect(envelope.solid)).subtract(coreCut));
    parts.push(baseSolid);

    if (p.kind === 'edge' && p.geared) {
      const cogCone = keep(gearedCogProto.transform(homeM));
      const cogSolid = keep(keep(cogCone.intersect(envelope.solid)).subtract(coreCut));
      cogs[p.edgeIndex] = cogSolid;
    }
  }

  return { parts, cogs, core, envelope };
}

/** Build all Three.js-ready meshes (bodies, pick meshes, stickers, core) for a `Gear3Model`. */
export function buildGear3Geometry(wasm: ManifoldToplevel, model: Gear3Model): Gear3Geometry {
  if (model.spec.id === 'gear-cube') return buildMeffertGear3Geometry(wasm, model);
  if (model.spec.shape === 'ball') return buildBallGeometry(wasm, model);
  if (model.spec.shape === 'mastermorphix') return buildMorphixGeometry(wasm, model);
  if (LANLAN_SHAPES[model.spec.shape]) return scoped((keep) => buildLanlanGeometry(wasm, keep, model));
  return scoped((keep) => {
    const solids = buildGear3Solids(wasm, keep, model);
    const margin = solids.envelope.stickerMargin ?? GEAR_SPEC.stickerMargin;
    const cornerR = GEAR_SPEC.stickerCornerR;
    const lift = GEAR_SPEC.stickerLift;

    const valentineMask =
      model.spec.shape === 'valentine-cube' ? buildValentineFaceMask(wasm, keep) : null;
    const hasCurved = (solids.envelope.curvedZones?.length ?? 0) > 0;
    const rCore = solids.envelope.coreRadius ?? GEAR_SPEC.coreRadius;
    const coreCut = keep(wasm.Manifold.sphere(rCore + 0.004, 48));
    const cornerTileProto = hasCurved ? buildCornerTileConeUFR(wasm, keep, model.axisGeared.Y) : null;
    const centreTileProto = hasCurved ? buildCentreTileConeF(wasm, keep) : null;
    const cogTileProto = hasCurved ? buildEdgeCogTileConeUF(wasm, keep) : null;

    const toPart = (
      worldSolid: Manifold,
      homeOri: number,
      allowStickers: boolean,
      creaseDeg: number,
      tileConeWorld?: Manifold | null,
      customMargin?: number,
      customCornerR?: number,
    ): PiecePartGeometry => {
      const invMat = mat3Transpose(CUBE_GROUP.elements[homeOri]);
      const localSolid = keep(worldSolid.transform(mat4Of(invMat)));
      const mesh = localSolid.getMesh();
      const m = customMargin ?? margin;
      const cr = customCornerR ?? cornerR;
      const stickers: StickerMesh[] = [];
      if (allowStickers) {
        if (solids.envelope.faces.length > 0) {
          stickers.push(
            ...slicePlanarStickers(wasm, keep, worldSolid, solids.envelope.faces, invMat, m, cr, lift, valentineMask),
          );
        }
        if (hasCurved && tileConeWorld) {
          stickers.push(
            ...extractCurvedTiles(keep, tileConeWorld, solids.envelope, coreCut, invMat, lift * 1.4),
          );
        }
      }
      return {
        body: buildCreasedBodyData(mesh, creaseDeg),
        pick: rawPickData(mesh),
        stickers,
        volume: worldSolid.volume(),
      };
    };

    const parts: PiecePartGeometry[] = model.pieces.map((p) => {
      // Geared edge bases carry stickers on Gear Cube Ultimate AND on Valentine Gear Cube (where the heart stem crosses them!).
      const isGearedBase = p.kind === 'edge' && p.geared;
      const allowStickers =
        !isGearedBase || model.spec.stickeredEdgeBases || model.spec.shape === 'valentine-cube';
      let tileConeWorld: Manifold | null = null;
      if (hasCurved && allowStickers) {
        const homeM = mat4Of(CUBE_GROUP.elements[p.homeOri]);
        if (p.kind === 'corner' && cornerTileProto) tileConeWorld = keep(cornerTileProto.transform(homeM));
        else if (p.kind === 'centre' && centreTileProto) tileConeWorld = keep(centreTileProto.transform(homeM));
      }
      return toPart(
        solids.parts[p.id],
        p.homeOri,
        allowStickers,
        hasCurved ? 42 : 32,
        tileConeWorld,
        isGearedBase ? GEAR_SPEC.edgeBaseStickerMargin : undefined,
        isGearedBase ? 0.012 : undefined,
      );
    });

    const cogs: (PiecePartGeometry | null)[] = model.edges.map((e) => {
      const solid = solids.cogs[e.edgeIndex];
      if (!solid) return null;
      const tileConeWorld =
        hasCurved && cogTileProto
          ? keep(cogTileProto.transform(mat4Of(CUBE_GROUP.elements[e.homeOri])))
          : null;
      // Geared edge cogs ALWAYS carry exterior stickers (both exposed gears & smooth hidden-gear caps!).
      return toPart(solid, e.homeOri, true, hasCurved ? 44 : 36, tileConeWorld);
    });

    const core = buildCreasedBodyData(solids.core.getMesh(), 60);
    return { parts, cogs, core };
  });
}
