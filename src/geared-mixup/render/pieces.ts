import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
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
import { DIM, LOOK, MM } from '../config';
import { CORNER_MM, centreSticker, cornerSticker, pinSticker } from '../stickers';
import { Outline, insideSphere, outsideSphere, planeSurface, radialWall } from './surfaces';

/**
 * The three piece prototypes of Meffert's Mixup Gear Cube (corner, '+' centre, 'T' edge) plus the
 * matte dark core sphere, built once with manifold-3d and instanced across all 26 exterior pieces.
 *
 * Every move turns pieces about an axis through (0, 0, 0), so every active gear & face plateau is
 * built as a cone from the cube centre:
 *  - Corner (built at UFR): its 3 outer V-chevron plateaus (with bridges across the 3 bevelled cube
 *    edges and vertex, built as one cone in the (1, 1, 1) diagonal frame) PLUS its 3 inner diagonal
 *    teardrop pin cones, all unified by a recessed spherical octant floor shell (`r ∈ [23.02, 24.45] mm`,
 *    `x, y, z >= 0.15 mm`) into one connected solid carrying 6 stickers (3 V-chevrons + 3 teardrop pins).
 *  - '+' Centre (slot frame, z outward): a single 4-tooth radial gear cone over the fitted '+' plateau
 *    from `r = 24.55 mm` up to `z = 30.00 mm`, carrying 1 '+' sticker.
 *  - 'T' Edge (slot frame, z along (0, 1, 1)/√2, x along ridge): the EXACT SAME 4-tooth radial gear
 *    cone from `r = 24.55 mm`, cut by the two 45° cube-face roof planes `(±y + z)/√2 <= 1` and the
 *    bevelled ridge crest `z <= EDGE_CREST`, carrying 2 'T'-lobed roof stickers.
 *  - Core: dark matte sphere of radius 23.0 mm sitting just inside the recessed corner octant shells.
 *
 * All convex outer creases are rounded with a rolling-ball fillet (`src/render/fillet.ts`).
 */

export type BodyMesh = BodyData;

export interface StickerMesh {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  readonly normal: Vec3;
}

export interface ProtoGeometry {
  /** Rounded body with analytic normals. */
  readonly body: BodyMesh;
  /** Sharp body (far fewer triangles), used on an invisible layer for raycast picking. */
  readonly pick: MeshData;
  /** In the order of `GearedMixupPiece.colors`. */
  readonly stickers: readonly StickerMesh[];
  readonly volume: number;
}

export interface GearedMixupGeometry {
  readonly corner: ProtoGeometry;
  readonly centre: ProtoGeometry;
  readonly edge: ProtoGeometry;
  readonly core: BodyMesh;
}

type Keep = <M extends { delete(): void }>(m: M) => M;

/** Uniform plastic margin around the '+' centre, corner V-chevron, and teardrop pin stickers. */
export const PAD = DIM.paddingMm * MM;
/** Half-gap between adjacent octant floor shells. */
export const GAP = DIM.gapMm * MM;
/** Corner cube-edge bevel: plane x + z = CORNER_BEVEL passes through (cornerBevelStart, 1). */
export const CORNER_BEVEL = 1 + DIM.cornerBevelStartMm * MM;
/** Edge crest plane in slot frame: passes through y_F = edgeBevelYfMm on the F face. */
export const EDGE_CREST = (1 + DIM.edgeBevelYfMm * MM) * Math.SQRT1_2;

const CORE_CLEAR = 0.25 * MM;
const R_CORE = DIM.coreRadiusMm * MM;
const R_CORNER_FLOOR = DIM.cornerFloorOuterMm * MM;
const R_GEAR_FLOOR = DIM.gearFloorInnerMm * MM;
const CONE_FLOOR_CORNER = R_CORE - 0.3 * MM;
const CONE_FLOOR_GEAR = R_GEAR_FLOOR - 0.3 * MM;
const SEG = LOOK.offsetSegments;
const WALLS = 0;

export function defaultFillet(): FilletOptions {
  return {
    outerRadius: DIM.roundOuterMm * MM,
    innerRadius: DIM.roundInnerMm * MM,
    step: LOOK.filletStepMm * MM,
    arcStep: (LOOK.filletArcStepDeg * Math.PI) / 180,
    maxReach: (DIM.paddingMm - 0.18) * MM,
    maxTurn: (12 * Math.PI) / 180,
  };
}

const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** 3-fold rotation about (1, 1, 1): (x, y, z) -> (z, x, y) maps F to R and R to U. */
const CYC: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
const CYC2: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0];

const apply3 = (r: Mat3, p: Vec3): Vec3 => [
  r[0] * p[0] + r[1] * p[1] + r[2] * p[2],
  r[3] * p[0] + r[4] * p[1] + r[5] * p[2],
  r[6] * p[0] + r[7] * p[1] + r[8] * p[2],
];

function mat4(r: Mat3, t: Vec3 = [0, 0, 0]): Mat4 {
  return [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, t[0], t[1], t[2], 1];
}

function perp(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  return [u, cross(n, u)];
}

class Shape {
  readonly surfaces: Surface[] = [];
  readonly prims = new Map<number, readonly number[]>();
  readonly clips = new Map<number, Manifold>();
  private nextGroup = 0;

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
    return keep(box.transform([u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, n[0] * d, n[1] * d, n[2] * d, 1]));
  }

  cone(region: CrossSection, z0: number, z1: number, divisions = 0): Manifold {
    const { keep } = this;
    const k = z1 / z0;
    return keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, divisions, 0, [k, k])).translate([0, 0, z0]));
  }

  innerSphereCut(radius: number, kind = 'core'): Manifold {
    const s = this.surface(outsideSphere(radius, { kind, outer: false, group: WALLS }));
    return this.mark(this.keep(this.wasm.Manifold.sphere(radius, LOOK.coreSegments)), s);
  }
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

function polys(cs: CrossSection): [number, number][][] {
  return cs.toPolygons().map((p) => p.map((v) => [v[0], v[1]] as [number, number]));
}

function stickerMesh(wasm: ManifoldToplevel, cs: CrossSection, place: (p: Vec2) => Vec3, normal: Vec3): StickerMesh {
  const ps = cs.toPolygons();
  const flat: Vec2[] = ps.flat();
  const tris = wasm.triangulate(ps, 1e-9);
  const positions = new Float32Array(flat.length * 3);
  flat.forEach((p, i) => positions.set(place(p), 3 * i));
  const indices = new Uint32Array(tris.length * 3);
  const at = (v: number): Vec3 => [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]];
  tris.forEach((t, i) => {
    const [a, b, c] = [at(t[0]), at(t[1]), at(t[2])];
    const n = cross(sub(b, a), sub(c, a));
    const flip = dot(n, normal) < 0;
    indices.set(flip ? [t[0], t[2], t[1]] : t, 3 * i);
  });
  return { positions, indices, normal };
}

const lift = () => DIM.stickerLiftMm * MM;

export interface Proto {
  readonly sharp: Manifold;
  readonly shape: Shape;
  readonly stickers: readonly StickerMesh[];
}

const PLATEAU_NOTCH_MM = 0.25;

function clean(cs: CrossSection, keep: Keep): CrossSection {
  return keep(cs.simplify(0.003 * MM));
}

function plateauOf(sticker: CrossSection, keep: Keep): CrossSection {
  const grown = keep(sticker.offset(PAD, 'Round', 2, SEG));
  const c = PLATEAU_NOTCH_MM * MM;
  return clean(keep(keep(grown.offset(c, 'Round', 2, SEG)).offset(-c, 'Round', 2, SEG)), keep);
}

function signedArea(poly: readonly Vec2[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    area += x0 * y1 - x1 * y0;
  }
  return area;
}

/** Project a face region (on z = 1, turned by `fr`) from the origin onto the plane z = 1 of `frame`. */
function projectToFrame(cs: CrossSection, fr: Mat3, frame: Mat3): Vec2[][] {
  return cs.toPolygons().map((poly) => {
    const out = poly.map(([u, v]): Vec2 => {
      const p = apply3(fr, [u, v, 1]);
      const w = frame[2] * p[0] + frame[5] * p[1] + frame[8] * p[2];
      return [(frame[0] * p[0] + frame[3] * p[1] + frame[6] * p[2]) / w, (frame[1] * p[0] + frame[4] * p[1] + frame[7] * p[2]) / w];
    });
    return signedArea(out) >= 0 === (signedArea(poly) >= 0) ? out : out.reverse();
  });
}

// ------------------------------------------------------------------------------------------ corner

const DIAG: Mat3 = (() => {
  const e1 = normalize([1, -1, 0]);
  const d = normalize([1, 1, 1]);
  const e2 = cross(d, e1);
  return [e1[0], e2[0], d[0], e1[1], e2[1], d[1], e1[2], e2[2], d[2]];
})();

/** The corner's outer V-chevron region on F (z = 1): plateau + bridges across the FR and UF bevels. */
export function cornerRegions(wasm: ManifoldToplevel, keep: Keep): {
  chevron: CrossSection;
  pin: CrossSection;
  region: CrossSection;
  pinPlateau: CrossSection;
} {
  const { CrossSection } = wasm;
  const chevron = keep(new CrossSection([cornerSticker() as Vec2[]], 'Positive'));
  const plateau = plateauOf(chevron, keep);
  const ue = CORNER_MM.ue * MM;
  const lo = CORNER_MM.ySh * MM - PAD;
  // Bridges over the FR and UF cube edges (from the shoulder up to the vertex).
  const bridgeR = keep(keep(CrossSection.square([1.2 - ue, 1.2 - lo])).translate([ue, lo]));
  const bridgeU = keep(keep(CrossSection.square([1.2 - lo, 1.2 - ue])).translate([lo, ue]));
  const edge = 1 + 1e-4;
  const face = keep(keep(CrossSection.square([edge + 0.4, edge + 0.4])).translate([-0.4, -0.4]));
  const close = 0.4 * MM;
  let region = keep(CrossSection.union([plateau, bridgeR, bridgeU]));
  region = keep(keep(region.offset(close, 'Round', 2, SEG)).offset(-close, 'Round', 2, SEG));
  region = clean(keep(region.intersect(face)), keep);

  const pin = keep(new CrossSection([pinSticker() as Vec2[]], 'Positive'));
  const pinPlateau = plateauOf(pin, keep);
  return { chevron, pin, region, pinPlateau };
}

function buildCorner(wasm: ManifoldToplevel, keep: Keep): Proto {
  const { CrossSection, Manifold } = wasm;
  const sh = new Shape(wasm, keep);
  const { chevron, pin, region, pinPlateau } = cornerRegions(wasm, keep);
  const s = Math.SQRT1_2;
  const faces: Mat3[] = [I3, CYC, CYC2]; // F, R, U of the UFR corner

  // 1. Outer V-chevron cone in the (1, 1, 1) diagonal frame.
  const section = clean(keep(new CrossSection(faces.flatMap((fr) => projectToFrame(region, fr, DIAG)), 'Positive')), keep);
  const outerWall = sh.surface(radialWall(DIAG, new Outline(polys(section)), { kind: 'wall', outer: false, group: WALLS }));
  let outer = sh.mark(sh.cone(section, coneStart(section, CONE_FLOOR_CORNER), 1.85, 6), outerWall);
  outer = keep(outer.transform(mat4(DIAG)));

  // Face planes, cube-edge bevel planes, and subtle vertex bevel plane.
  const faceX = sh.surface(planeSurface([1, 0, 0], 1, { kind: 'face', outer: true, group: sh.group() + 1 }));
  const faceY = sh.surface(planeSurface([0, 1, 0], 1, { kind: 'face', outer: true, group: sh.group() + 1 }));
  const faceZ = sh.surface(planeSurface([0, 0, 1], 1, { kind: 'face', outer: true, group: sh.group() + 1 }));
  const vtxN = normalize([1, 1, 1]);
  const vtxD = Math.sqrt(3) - DIM.cornerVertexBevelMm * MM;

  const outerCuts: [Vec3, number, number][] = [
    [[1, 0, 0], 1, faceX],
    [[0, 1, 0], 1, faceY],
    [[0, 0, 1], 1, faceZ],
    [[s, s, 0], CORNER_BEVEL * s, sh.surface(planeSurface([s, s, 0], CORNER_BEVEL * s, { kind: 'bevel', outer: true, group: sh.group() + 1 }))],
    [[0, s, s], CORNER_BEVEL * s, sh.surface(planeSurface([0, s, s], CORNER_BEVEL * s, { kind: 'bevel', outer: true, group: sh.group() + 1 }))],
    [[s, 0, s], CORNER_BEVEL * s, sh.surface(planeSurface([s, 0, s], CORNER_BEVEL * s, { kind: 'bevel', outer: true, group: sh.group() + 1 }))],
    [vtxN, vtxD, sh.surface(planeSurface(vtxN, vtxD, { kind: 'vertex', outer: true, group: sh.group() + 1 }))],
  ];
  for (const [n, d, sid] of outerCuts) {
    outer = keep(outer.intersect(sh.mark(sh.halfSpace(n, d), sid)));
  }

  // 2. Three inner diagonal teardrop pin cones (F, R, U), each flush with its face plane.
  const pinStart = coneStart(pinPlateau, CONE_FLOOR_CORNER);
  const pinConfigs: { fr: Mat3; n: Vec3; faceSid: number }[] = [
    { fr: I3, n: [0, 0, 1], faceSid: faceZ },
    { fr: CYC, n: [1, 0, 0], faceSid: faceX },
    { fr: CYC2, n: [0, 1, 0], faceSid: faceY },
  ];
  const pinSolids: Manifold[] = pinConfigs.map(({ fr, n, faceSid }) => {
    const pWall = sh.surface(radialWall(fr, new Outline(polys(pinPlateau)), { kind: 'pin-wall', outer: false, group: WALLS }));
    let pSol = sh.mark(sh.cone(pinPlateau, pinStart, 1.05, 4), pWall);
    if (fr !== I3) pSol = keep(pSol.transform(mat4(fr)));
    return keep(pSol.intersect(sh.mark(sh.halfSpace(n, 1), faceSid)));
  });

  // 3. Recessed spherical octant floor shell (r <= R_CORNER_FLOOR, x, y, z >= GAP) joining outer
  //    V-chevron and all 3 inner teardrop pin posts into one rigid, zero-overlap solid!
  const floorSphere = sh.mark(
    keep(Manifold.sphere(R_CORNER_FLOOR, LOOK.coreSegments)),
    sh.surface(insideSphere(R_CORNER_FLOOR, { kind: 'floor', outer: false, group: WALLS })),
  );
  let floor = floorSphere;
  for (const n of [
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, -1],
  ] as Vec3[]) {
    const sOct = sh.surface(planeSurface(n, -GAP, { kind: 'octant', outer: false, group: WALLS }));
    floor = keep(floor.intersect(sh.mark(sh.halfSpace(n, -GAP), sOct)));
  }

  let solid = keep(Manifold.union([outer, ...pinSolids, floor]));
  solid = keep(solid.subtract(sh.innerSphereCut(R_CORE + CORE_CLEAR, 'core')));

  const L = lift();
  const onF = (p: Vec2): Vec3 => [p[0], p[1], 1 + L];
  // Prototype order: [U_chevron, F_chevron, R_chevron, U_pin, F_pin, R_pin] matching `model.ts`!
  const stickers: StickerMesh[] = [
    stickerMesh(wasm, chevron, (p) => apply3(CYC2, onF(p)), [0, 1, 0]), // U chevron
    stickerMesh(wasm, chevron, onF, [0, 0, 1]),                         // F chevron
    stickerMesh(wasm, chevron, (p) => apply3(CYC, onF(p)), [1, 0, 0]),  // R chevron
    stickerMesh(wasm, pin, (p) => apply3(CYC2, onF(p)), [0, 1, 0]),     // U pin
    stickerMesh(wasm, pin, onF, [0, 0, 1]),                             // F pin
    stickerMesh(wasm, pin, (p) => apply3(CYC, onF(p)), [1, 0, 0]),      // R pin
  ];
  return { sharp: solid, shape: sh, stickers };
}

// ------------------------------------------------------------------------------------------ '+' centre & 'T' edge

/** Shared 4-tooth radial gear plateau on z_slot = 1 (drives both '+' centre and 'T' edge!). */
export function gearPlateau(wasm: ManifoldToplevel, keep: Keep): { sticker: CrossSection; plateau: CrossSection } {
  const sticker = keep(new wasm.CrossSection([centreSticker() as Vec2[]], 'Positive'));
  const plateau = plateauOf(sticker, keep);
  return { sticker, plateau };
}

function buildCentre(wasm: ManifoldToplevel, keep: Keep): Proto {
  const sh = new Shape(wasm, keep);
  const { sticker, plateau } = gearPlateau(wasm, keep);
  const wall = sh.surface(radialWall(I3, new Outline(polys(plateau)), { kind: 'gear-wall', outer: false, group: WALLS }));
  let solid = sh.mark(sh.cone(plateau, coneStart(plateau, CONE_FLOOR_GEAR), 1.05, 4), wall);
  const top = sh.surface(planeSurface([0, 0, 1], 1, { kind: 'face', outer: true, group: sh.group() + 1 }));
  solid = keep(solid.intersect(sh.mark(sh.halfSpace([0, 0, 1], 1), top)));
  solid = keep(solid.subtract(sh.innerSphereCut(R_GEAR_FLOOR, 'gear-floor')));
  const L = lift();
  return {
    sharp: solid,
    shape: sh,
    stickers: [stickerMesh(wasm, sticker, (p) => [p[0], p[1], 1 + L], [0, 0, 1])],
  };
}

function sliceRoofSticker(
  wasm: ManifoldToplevel,
  keep: Keep,
  solid: Manifold,
  normal: Vec3,
  dist: number,
  inset: number,
  cornerR: number,
  liftDist: number,
): StickerMesh {
  const n = normalize(normal);
  const [u, v] = perp(n);
  const toFace: Mat4 = [u[0], v[0], n[0], 0, u[1], v[1], n[1], 0, u[2], v[2], n[2], 0, 0, 0, 0, 1];
  const aligned = keep(solid.transform(toFace));
  const rawSlice = keep(aligned.slice(dist - 1e-4));
  // Smooth rounded inset matching Meffert's 'T'-edge sticker tips
  const shrunk = keep(rawSlice.offset(-(inset + cornerR), 'Round', 2, SEG));
  const rounded = clean(keep(shrunk.offset(cornerR, 'Round', 2, SEG)), keep);
  const zLift = dist + liftDist;
  return stickerMesh(wasm, rounded, ([pu, pv]) => add(add(scale(u, pu), scale(v, pv)), scale(n, zLift)), n);
}

function buildEdge(wasm: ManifoldToplevel, keep: Keep): Proto {
  const sh = new Shape(wasm, keep);
  const { plateau } = gearPlateau(wasm, keep);
  const wall = sh.surface(radialWall(I3, new Outline(polys(plateau)), { kind: 'gear-wall', outer: false, group: WALLS }));
  let solid = sh.mark(sh.cone(plateau, coneStart(plateau, CONE_FLOOR_GEAR), 1.55, 6), wall);

  const s = Math.SQRT1_2;
  const cuts: [Vec3, number, string][] = [
    [[0, s, s], 1, 'roof'],
    [[0, -s, s], 1, 'roof'],
    [[0, 0, 1], EDGE_CREST, 'crest'],
  ];
  for (const [n, d, kind] of cuts) {
    const sid = sh.surface(planeSurface(n, d, { kind, outer: true, group: sh.group() + 1 }));
    solid = keep(solid.intersect(sh.mark(sh.halfSpace(n, d), sid)));
  }
  solid = keep(solid.subtract(sh.innerSphereCut(R_GEAR_FLOOR, 'gear-floor')));

  const inset = DIM.edgeInsetMm * MM;
  const cornerR = DIM.edgeStickerRoundMm * MM;
  const L = lift();
  // Prototype order: [+y roof facet, -y roof facet] matching `model.ts`!
  const stickers: StickerMesh[] = [
    sliceRoofSticker(wasm, keep, solid, [0, s, s], 1, inset, cornerR, L),
    sliceRoofSticker(wasm, keep, solid, [0, -s, s], 1, inset, cornerR, L),
  ];
  return { sharp: solid, shape: sh, stickers };
}

// ------------------------------------------------------------------------------------------ core

function buildCore(wasm: ManifoldToplevel, keep: Keep): { solid: Manifold; shape: Shape } {
  const sh = new Shape(wasm, keep);
  const solid = sh.mark(
    keep(wasm.Manifold.sphere(R_CORE, LOOK.coreSegments)),
    sh.surface(insideSphere(R_CORE, { kind: 'core', outer: false, group: WALLS })),
  );
  return { solid, shape: sh };
}

// ------------------------------------------------------------------------------------------ assembly

export function roundedSolid(proto: Proto, fillet: FilletOptions | null): Manifold {
  if (!fillet) return proto.sharp;
  const { surfaces, prims, clips, wasm, keep } = proto.shape;
  const removers = findCreases(proto.sharp.getMesh(), surfaces, prims).flatMap((c) =>
    creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, fillet).map((m) => {
      let out = keep(m);
      for (const k of [c.a, c.b]) {
        const clip = clips.get(k);
        if (clip) out = keep(out.intersect(clip));
      }
      return out;
    }),
  );
  if (!removers.length) return proto.sharp;
  const body = keep(wasm.Manifold.difference([proto.sharp, ...removers]));
  const parts = body.decompose().map(keep);
  return parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : body;
}

export interface MixupSolids {
  readonly corner: Manifold;
  readonly centre: Manifold;
  readonly edge: Manifold;
  readonly core: Manifold;
}

export interface MixupProtos {
  readonly corner: Proto;
  readonly centre: Proto;
  readonly edge: Proto;
  readonly core: Manifold;
}

export function buildMixupProtos(wasm: ManifoldToplevel, keep: Keep): MixupProtos {
  return {
    corner: buildCorner(wasm, keep),
    centre: buildCentre(wasm, keep),
    edge: buildEdge(wasm, keep),
    core: buildCore(wasm, keep).solid,
  };
}

export function buildMixupSolids(wasm: ManifoldToplevel, keep: Keep): MixupSolids {
  const p = buildMixupProtos(wasm, keep);
  return {
    corner: p.corner.sharp,
    centre: p.centre.sharp,
    edge: p.edge.sharp,
    core: p.core,
  };
}

export function buildGearedMixupGeometry(
  wasm: ManifoldToplevel,
  fillet: FilletOptions | null = defaultFillet(),
): GearedMixupGeometry {
  return scoped((keep) => {
    const pack = (p: Proto): ProtoGeometry => {
      const body = roundedSolid(p, fillet);
      return {
        body: bodyData(body.getMesh(), p.shape.surfaces, p.shape.prims),
        pick: meshData(p.sharp.getMesh()),
        stickers: p.stickers,
        volume: p.sharp.volume(),
      };
    };
    const core = buildCore(wasm, keep);
    return {
      corner: pack(buildCorner(wasm, keep)),
      centre: pack(buildCentre(wasm, keep)),
      edge: pack(buildEdge(wasm, keep)),
      core: bodyData(core.solid.getMesh(), core.shape.surfaces, core.shape.prims),
    };
  });
}
