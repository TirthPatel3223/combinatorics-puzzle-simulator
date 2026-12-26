/**
 * Watertight rounded bodies and centred vinyl stickers for the 8 shapes of the LimCube Dreidel.
 *
 * A body is its cell: the cube cut by the half-spaces and cones that bound the cell, each moved in by
 * half the gap. Creases are rounded by the shared rolling-ball fillet (`src/render/fillet.ts`). A
 * sticker is the flat top of the rounded body just under the cube face, pulled in by one margin on
 * every side, so every sticker sits centred on its piece with the same visible black border.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { type Vec3, cross, dot, normalize, scale } from '../../puzzle/vec';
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
import { CONE_HALF_ANGLE, type FaceId, LOOK, MM } from '../config';
import { CORNERS, FACE_NORMAL, coneG, coneNormal } from '../geometry';
import type { Shape } from '../pieces';

export interface StickerData extends MeshData {
  readonly face: FaceId;
  readonly normals: Float32Array;
}

export interface BuiltShape {
  readonly body: BodyData;
  readonly stickers: readonly StickerData[];
}

type Keep = <T extends { delete(): void }>(m: T) => T;

const CONE_SEGS = 192;
const CONE_LENGTH = 4.6;
const SLICE_Z = 1 - 2e-5;
const SIN_HALF = Math.sin(CONE_HALF_ANGLE);

export const DEFAULT_FILLET: FilletOptions = {
  outerRadius: LOOK.bevelMm * MM,
  innerRadius: 0.22 * MM,
  step: 0.4 * MM,
  arcStep: (15 * Math.PI) / 180,
  maxReach: 0.4 * MM,
};

export const OUTER_EDGE_FILLET: FilletOptions = {
  outerRadius: LOOK.outerEdgeBevelMm * MM,
  innerRadius: LOOK.outerEdgeBevelMm * MM,
  step: 0.55 * MM,
  arcStep: (15 * Math.PI) / 180,
};

function perp(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  return [u, cross(n, u)];
}

/** Column-major transform taking local +z to `axis` and the local origin to `origin`. */
function frameTo(axis: Vec3, origin: Vec3): Mat4 {
  const [u, w] = perp(axis);
  return [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, axis[0], axis[1], axis[2], 0, origin[0], origin[1], origin[2], 1];
}

function faceBasis(f: FaceId): { n: Vec3; u: Vec3; w: Vec3 } {
  const n = FACE_NORMAL[f];
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1];
  const u = normalize(cross(ref, n));
  return { n, u, w: cross(n, u) };
}

/** Column-major 4x4 rotating the local face frame (u, w, n) onto (+x, +y, +z). */
function faceToTop(f: FaceId): Mat4 {
  const { n, u, w } = faceBasis(f);
  return [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1];
}

/** The region n . p >= c' as a big box. */
function halfSpaceBox(wasm: ManifoldToplevel, keep: Keep, n: Vec3, cPrime: number): Manifold {
  const box = keep(keep(wasm.Manifold.cube([8, 8, 8], true)).translate([0, 0, 4]));
  return keep(box.transform(frameTo(n, scale(n, cPrime))));
}

/** The solid cone of a corner, its surface moved by `shift` (positive = inwards). */
function coneSolid(wasm: ManifoldToplevel, keep: Keep, corner: number, shift: number): Manifold {
  const c = CORNERS[corner];
  const apex: Vec3 = [
    c.apex[0] + (c.axis[0] * shift) / SIN_HALF,
    c.apex[1] + (c.axis[1] * shift) / SIN_HALF,
    c.apex[2] + (c.axis[2] * shift) / SIN_HALF,
  ];
  const cone = keep(wasm.Manifold.cylinder(CONE_LENGTH, 0, CONE_LENGTH * Math.tan(CONE_HALF_ANGLE), CONE_SEGS));
  return keep(cone.transform(frameTo(c.axis, apex)));
}

function makeTrack(
  wasm: ManifoldToplevel,
  shape: Shape,
  shrink: number,
  keep: Keep,
): { sharp: Manifold; surfaces: Surface[]; prims: Map<number, readonly number[]> } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  const addSurf = (s: Surface) => surfaces.push(s) - 1;

  const box = keep(Manifold.cube([2, 2, 2], true).asOriginal());
  const faceIds = (['U', 'D', 'F', 'B', 'R', 'L'] as const).map((f, i) =>
    addSurf({ kind: 'face', g: (p) => dot(FACE_NORMAL[f], p) - 1, n: () => FACE_NORMAL[f], outer: true, group: i }),
  );
  prims.set(box.originalID(), faceIds);
  let solid: Manifold = box;

  let group = 100;
  for (const k of shape.constraints) {
    if (k.kind === 'plane') {
      const cp = k.c + shrink;
      const prim = keep(halfSpaceBox(wasm, keep, k.n, cp).asOriginal());
      const sid = addSurf({
        kind: 'cut',
        g: (p) => cp - dot(k.n, p),
        n: () => scale(k.n, -1),
        outer: false,
        group: group++,
      });
      prims.set(prim.originalID(), [sid]);
      solid = keep(solid.intersect(prim));
    } else {
      const c = CORNERS[k.corner];
      if (k.inside) {
        const prim = keep(coneSolid(wasm, keep, k.corner, shrink).asOriginal());
        const sid = addSurf({
          kind: 'cone',
          g: (p) => coneG(c, p) + shrink,
          n: (p) => coneNormal(c, p),
          outer: false,
          group: group++,
        });
        prims.set(prim.originalID(), [sid]);
        solid = keep(solid.intersect(prim));
      } else {
        const prim = keep(coneSolid(wasm, keep, k.corner, -shrink).asOriginal());
        const sid = addSurf({
          kind: 'cone',
          g: (p) => -coneG(c, p) + shrink,
          n: (p) => scale(coneNormal(c, p), -1),
          outer: false,
          group: group++,
        });
        prims.set(prim.originalID(), [sid]);
        solid = keep(solid.subtract(prim));
      }
    }
  }
  return { sharp: solid, surfaces, prims };
}

function filletedBody(
  wasm: ManifoldToplevel,
  sharp: Manifold,
  surfaces: Surface[],
  prims: Map<number, readonly number[]>,
  fillet: FilletOptions | null,
  keep: Keep,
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
 * The flat landing of the rounded body just under face `f`, pulled in by the sticker margin on every
 * side (and rounded at the corners).
 */
export function stickerOutline(
  body: Manifold,
  f: FaceId,
  insetMm: number = LOOK.stickerInsetMm,
  cornerMm: number = LOOK.stickerCornerMm,
): { plateau: CrossSection; sticker: CrossSection } {
  const top = body.transform(faceToTop(f));
  const plateau = top.slice(SLICE_Z);
  top.delete();
  const shrunk = plateau.offset(-(insetMm + cornerMm) * MM, 'Round', 2, 16);
  const sticker = shrunk.offset(cornerMm * MM, 'Round', 2, 16);
  shrunk.delete();
  return { plateau, sticker };
}

/** A lifted vinyl sticker: flat cap with the exact face normal, short skirt down to the plastic. */
function vinylSticker(wasm: ManifoldToplevel, cs: CrossSection, face: FaceId, lift: number): StickerData | null {
  const polys = cs.toPolygons();
  if (!polys.length) return null;
  const { n, u, w } = faceBasis(face);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (const contour of polys) {
    const m = contour.length;
    if (m < 3) continue;
    const outNormals: Array<[number, number]> = [];
    for (let i = 0; i < m; i++) {
      const prev = contour[(i + m - 1) % m];
      const cur = contour[i];
      const next = contour[(i + 1) % m];
      const e0x = cur[1] - prev[1];
      const e0y = -(cur[0] - prev[0]);
      const e1x = next[1] - cur[1];
      const e1y = -(next[0] - cur[0]);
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
    for (let i = 0; i < m; i++) push3(capContour[i][0], capContour[i][1], lift, n[0], n[1], n[2]);
    for (const t of tris) indices.push(baseV + t[0], baseV + t[1], baseV + t[2]);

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

/** The raw watertight body of a shape (caller deletes it). */
export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shape: Shape,
  fillet: FilletOptions | null = DEFAULT_FILLET,
  gapMm: number = LOOK.gapMm,
): Manifold {
  const shrink = gapMm * 0.5 * MM;
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, shrink, keep);
    const body = filletedBody(wasm, sharp, surfaces, prims, fillet, keep);
    return wasm.Manifold.compose([body]);
  });
}

/** Margins that tools may override to fit them to photos; the app uses LOOK. */
export interface ShapeLook {
  readonly outerEdgeBevelMm: number;
  readonly gapMm: number;
  readonly stickerInsetMm: number;
  readonly stickerCornerMm: number;
}

export function buildShape(
  wasm: ManifoldToplevel,
  shape: Shape,
  fillet: FilletOptions | null = DEFAULT_FILLET,
  look: ShapeLook = LOOK,
): BuiltShape {
  const shrink = look.gapMm * 0.5 * MM;
  const lift = LOOK.stickerLiftMm * MM;
  const outer = { ...OUTER_EDGE_FILLET, outerRadius: look.outerEdgeBevelMm * MM, innerRadius: look.outerEdgeBevelMm * MM };
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, shrink, keep);
    const bodyManifold = filletedBody(wasm, sharp, surfaces, prims, fillet, keep, outer);
    const body = bodyData(bodyManifold.getMesh(), surfaces, prims);
    const stickers: StickerData[] = [];
    for (const f of shape.stickerFaces) {
      const { plateau, sticker } = stickerOutline(bodyManifold, f, look.stickerInsetMm, look.stickerCornerMm);
      keep(plateau);
      keep(sticker);
      const mesh = vinylSticker(wasm, sticker, f, lift);
      if (mesh) stickers.push(mesh);
    }
    return { body, stickers };
  });
}
