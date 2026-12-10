/**
 * Watertight 3D CSG body & centred vinyl sticker generation for all 9 canonical shapes of
 * DaYan ShuangFeiYan using `manifold-3d` and `src/render/fillet.ts`.
 *
 * Each sticker is derived directly from the filleted 3D piece's actual flat top plateau
 * (`top.slice(1 - 2e-5)`) and offset inward uniformly via `CrossSection.offset`. Because the
 * bevelled shoulder has already removed more flat width on acute or shallow cut walls, slicing the
 * finished plateau centres every sticker cleanly inside its piece with a uniform perimeter margin,
 * and adds a subtle vinyl skirt down to the plastic.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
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
import { CORE_RADIUS, LOOK, MM } from '../config';
import { CUT_SPHERES, FACE_NORMAL } from '../geometry';
import { type PieceShape, SHAPES } from '../pieces';

export interface StickerData extends MeshData {
  readonly face: number;
  readonly normals: Float32Array;
}

export interface BuiltShape {
  readonly body: BodyData;
  readonly stickers: readonly StickerData[];
}

export interface CsgLook {
  readonly gapMm: number;
  readonly stickerInsetMm: number;
  readonly stickerCornerMm: number;
  readonly stickerLiftMm: number;
}

const SPHERE_SEGS = 192;
const SLICE_Z = 1 - 2e-5;

function faceBasis(f: number): { n: Vec3; u: Vec3; w: Vec3 } {
  const n = FACE_NORMAL[f];
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  return { n, u, w };
}

/** Column-major 4x4 rotating local face frame (u, w, n) -> (+x, +y, +z). */
function faceToTop(f: number): Mat4 {
  const { n, u, w } = faceBasis(f);
  return [
    u[0], w[0], n[0], 0,
    u[1], w[1], n[1], 0,
    u[2], w[2], n[2], 0,
    0, 0, 0, 1,
  ];
}

function makeSphere(M: ManifoldToplevel['Manifold'], center: Vec3, radius: number): Manifold {
  const s = M.sphere(radius, SPHERE_SEGS);
  const t = s.translate([center[0], center[1], center[2]]);
  s.delete();
  return t;
}

export type CutSphereLike = { readonly center: Vec3; readonly radius: number };

function makeTrack(
  wasm: ManifoldToplevel,
  shape: PieceShape,
  cutSpheres: readonly CutSphereLike[],
  coreRadius: number,
  shrink: number,
  keep: <T extends { delete(): void }>(m: T) => T,
): { sharp: Manifold; surfaces: Surface[]; prims: Map<number, readonly number[]> } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  const addSurf = (s: Surface) => surfaces.push(s) - 1;

  const box = keep(Manifold.cube([2, 2, 2], true).asOriginal());
  const cubeSurfIds = FACE_NORMAL.map((n, i) =>
    addSurf({ kind: 'face', g: (p) => dot(n, p) - 1, n: () => n, outer: true, group: i }),
  );
  prims.set(box.originalID(), cubeSurfIds);

  let solid: Manifold = box;

  const applyBall = (center: Vec3, radius: number, inside: boolean, kind: string) => {
    const prim = keep(makeSphere(Manifold, center, radius).asOriginal());
    const gid = surfaces.length;
    const s = inside ? 1 : -1;
    const sid = addSurf({
      kind,
      g: (p) => s * (length(sub(p, center)) - radius),
      n: (p) => scale(normalize(sub(p, center)), s),
      outer: false,
      group: gid,
    });
    prims.set(prim.originalID(), [sid]);
    solid = keep(inside ? solid.intersect(prim) : solid.subtract(prim));
  };

  for (const k of shape.inside) {
    const sp = cutSpheres[k];
    applyBall(sp.center, sp.radius - shrink, true, 'cut');
  }
  for (const k of shape.outside) {
    const sp = cutSpheres[k];
    applyBall(sp.center, sp.radius + shrink, false, 'cut');
  }
  applyBall([0, 0, 0], coreRadius + shrink, false, 'core');

  return { sharp: solid, surfaces, prims };
}

export const DEFAULT_FILLET: FilletOptions = {
  outerRadius: LOOK.bevelMm * MM,
  innerRadius: 0.30 * MM,
  step: 0.45 * MM,
  arcStep: (15 * Math.PI) / 180,
  maxReach: 0.45 * MM,
};

const OUTER_EDGE_FILLET: FilletOptions = {
  outerRadius: LOOK.outerEdgeBevelMm * MM,
  innerRadius: LOOK.outerEdgeBevelMm * MM,
  step: 0.55 * MM,
  arcStep: (15 * Math.PI) / 180,
};

function filletedBody(
  wasm: ManifoldToplevel,
  sharp: Manifold,
  surfaces: Surface[],
  prims: Map<number, readonly number[]>,
  fillet: FilletOptions | null,
  keep: <T extends { delete(): void }>(m: T) => T,
  outerFillet: FilletOptions = OUTER_EDGE_FILLET,
): Manifold {
  if (!fillet) return sharp;
  const removers = findCreases(sharp.getMesh(), surfaces, prims).flatMap((c) => {
    const isOuterCubeEdge = surfaces[c.a].outer && surfaces[c.b].outer;
    const opts = isOuterCubeEdge ? outerFillet : fillet;
    return creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, opts).map(keep);
  });
  if (removers.length === 0) return sharp;
  const diff = keep(wasm.Manifold.difference([sharp, ...removers]));
  const parts = diff.decompose();
  if (parts.length <= 1) {
    parts.forEach((p) => p.delete());
    return diff;
  }
  let bestIdx = 0;
  let bestVol = -1;
  parts.forEach((p, idx) => {
    const v = p.volume();
    if (v > bestVol) {
      bestVol = v;
      bestIdx = idx;
    }
  });
  parts.forEach((p, idx) => {
    if (idx === bestIdx) keep(p);
    else p.delete();
  });
  return parts[bestIdx];
}

/**
 * Slice the filleted solid just beneath face `f` to obtain its true flat plastic landing plateau,
 * then inset by `insetMm` with `cornerMm` corner rounding.
 */
export function buildPlateauStickerCrossSection(
  bodyManifold: Manifold,
  f: number,
  insetMm: number = LOOK.stickerInsetMm,
  cornerMm: number = LOOK.stickerCornerMm,
  mm: number = MM,
): { plateau: CrossSection; sticker: CrossSection } {
  const top = bodyManifold.transform(faceToTop(f));
  const plateau = top.slice(SLICE_Z);
  top.delete();

  const inset = (insetMm + cornerMm) * mm;
  const corner = cornerMm * mm;
  const shrunk = plateau.offset(-inset, 'Round', 2, 16);
  const sticker = shrunk.offset(corner, 'Round', 2, 16);
  shrunk.delete();
  return { plateau, sticker };
}

/** Build a lifted vinyl sticker mesh (flat top cap + tilted perimeter skirt down to face `f`). */
function buildVinylStickerMesh(
  wasm: ManifoldToplevel,
  cs: CrossSection,
  face: number,
  lift: number,
): StickerData | null {
  const polys = cs.toPolygons();
  if (!polys.length) return null;
  const { n, u, w } = faceBasis(face);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (const contour of polys) {
    const m = contour.length;
    if (m < 3) continue;

    // Outward unit 2D normal at each vertex of the CCW contour (edge a -> b has outward normal (dy, -dx)).
    const outNormals: Array<[number, number]> = [];
    for (let i = 0; i < m; i++) {
      const prev = contour[(i + m - 1) % m];
      const cur = contour[i];
      const next = contour[(i + 1) % m];
      const e0x = cur[1] - prev[1], e0y = -(cur[0] - prev[0]);
      const e1x = next[1] - cur[1], e1y = -(next[0] - cur[0]);
      const l0 = Math.hypot(e0x, e0y) || 1;
      const l1 = Math.hypot(e1x, e1y) || 1;
      const ox = e0x / l0 + e1x / l1;
      const oy = e0y / l0 + e1y / l1;
      const ol = Math.hypot(ox, oy) || 1;
      outNormals.push([ox / ol, oy / ol]);
    }

    const capInset = lift * 0.35;
    const capContour: Vec2[] = contour.map((pt, i) => [
      pt[0] - capInset * outNormals[i][0],
      pt[1] - capInset * outNormals[i][1],
    ]);

    const tris = wasm.triangulate([capContour], 1e-9);
    const baseV = positions.length / 3;

    const push3 = (x: number, y: number, zOff: number, nx: number, ny: number, nz: number) => {
      positions.push(
        x * u[0] + y * w[0] + (1 + zOff) * n[0],
        x * u[1] + y * w[1] + (1 + zOff) * n[1],
        x * u[2] + y * w[2] + (1 + zOff) * n[2],
      );
      normals.push(nx, ny, nz);
    };

    // 1. Flat cap with exact outward face normal
    for (let i = 0; i < m; i++) {
      push3(capContour[i][0], capContour[i][1], lift, n[0], n[1], n[2]);
    }
    for (const t of tris) indices.push(baseV + t[0], baseV + t[1], baseV + t[2]);

    // 2. Skirt connecting cap rim down to plastic surface (z = 1)
    const skirtTop = baseV + m;
    const skirtBase = baseV + 2 * m;
    for (let i = 0; i < m; i++) {
      const [ox, oy] = outNormals[i];
      const snx = ox * u[0] + oy * w[0] + 0.55 * n[0];
      const sny = ox * u[1] + oy * w[1] + 0.55 * n[1];
      const snz = ox * u[2] + oy * w[2] + 0.55 * n[2];
      const sl = 1 / Math.hypot(snx, sny, snz);
      push3(capContour[i][0], capContour[i][1], lift, snx * sl, sny * sl, snz * sl);
    }
    for (let i = 0; i < m; i++) {
      push3(
        contour[i][0],
        contour[i][1],
        -0.001,
        normals[3 * (skirtTop + i)],
        normals[3 * (skirtTop + i) + 1],
        normals[3 * (skirtTop + i) + 2],
      );
    }
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      indices.push(skirtTop + i, skirtBase + i, skirtBase + j, skirtTop + i, skirtBase + j, skirtTop + j);
    }
  }

  if (positions.length === 0) return null;
  return {
    face,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}

/** Build a raw watertight Manifold solid for any spherical-cut `PieceShape` (caller must delete). */
export function buildGenericShapeSolid(
  wasm: ManifoldToplevel,
  shape: PieceShape,
  cutSpheres: readonly CutSphereLike[],
  coreRadius: number,
  gapMm: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
  mm: number = MM,
  outerFillet: FilletOptions = OUTER_EDGE_FILLET,
): Manifold {
  const { Manifold } = wasm;
  const shrink = (gapMm * 0.5) * mm;
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, cutSpheres, coreRadius, shrink, keep);
    const body = filletedBody(wasm, sharp, surfaces, prims, fillet, keep, outerFillet);
    return Manifold.compose([body]);
  });
}

export function buildGenericShapeCsg(
  wasm: ManifoldToplevel,
  shape: PieceShape,
  cutSpheres: readonly CutSphereLike[],
  coreRadius: number,
  look: CsgLook = LOOK,
  fillet: FilletOptions | null = DEFAULT_FILLET,
  mm: number = MM,
  outerFillet: FilletOptions = OUTER_EDGE_FILLET,
): BuiltShape {
  const shrink = (look.gapMm * 0.5) * mm;
  const lift = look.stickerLiftMm * mm;

  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, cutSpheres, coreRadius, shrink, keep);
    const bodyManifold = filletedBody(wasm, sharp, surfaces, prims, fillet, keep, outerFillet);
    const body = bodyData(bodyManifold.getMesh(), surfaces, prims);

    const stickers: StickerData[] = [];
    for (const face of shape.faces) {
      const { plateau, sticker } = buildPlateauStickerCrossSection(
        bodyManifold,
        face,
        look.stickerInsetMm,
        look.stickerCornerMm,
        mm,
      );
      keep(plateau);
      keep(sticker);
      const mesh = buildVinylStickerMesh(wasm, sticker, face, lift);
      if (mesh) stickers.push(mesh);
    }

    return { body, stickers };
  });
}

/** Build the raw watertight Manifold solid for `shapeIndex` (caller must delete). */
export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): Manifold {
  return buildGenericShapeSolid(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK.gapMm, fillet);
}

export function buildShapeCsg(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): BuiltShape {
  return buildGenericShapeCsg(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK, fillet);
}
