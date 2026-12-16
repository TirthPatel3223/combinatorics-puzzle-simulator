/**
 * Watertight 3D bodies and centred vinyl stickers for the piece shapes of the AJ Clover
 * Mastermorphix Plus.
 *
 * A body is the domed tetrahedron (four balls) cut by the shape's spheres, each cut shrunk by half
 * the piece gap, with the creases rounded by the shared fillet pipeline (render/fillet.ts).
 *
 * A sticker follows the dome of its face: take the thin layer of the body just under the dome,
 * project it along the face normal to get the piece's flat-top outline, pull that outline in by the
 * same margin on every side, and clip the resulting prism to a thin spherical shell concentric with
 * the dome. So every sticker is centred on its piece with one uniform margin and hugs the surface.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { type Vec3, cross, length, normalize, scale, sub } from '../../puzzle/vec';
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
import { BODY_BALLS } from '../body';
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

export const DEFAULT_FILLET: FilletOptions = {
  outerRadius: LOOK.bevelMm * MM,
  innerRadius: 0.25 * MM,
  step: 0.4 * MM,
  arcStep: (15 * Math.PI) / 180,
  maxReach: 0.4 * MM,
};

const OUTER_EDGE_FILLET: FilletOptions = {
  outerRadius: LOOK.outerEdgeBevelMm * MM,
  innerRadius: LOOK.outerEdgeBevelMm * MM,
  step: 0.55 * MM,
  arcStep: (15 * Math.PI) / 180,
};

const CUT_SEGS = 96;
const DOME_SEGS = 128;
/** Depth below the dome, in units, of the layer whose outline becomes the sticker footprint. */
const LAYER_DEPTH = 6e-4;
/** How far a sticker sinks into the plastic so no gap shows. */
const SINK = 0.004;

type Keep = <T extends { delete(): void }>(m: T) => T;

function makeSphere(M: ManifoldToplevel['Manifold'], center: Vec3, radius: number, segs: number): Manifold {
  const s = M.sphere(radius, segs);
  const t = s.translate([center[0], center[1], center[2]]);
  s.delete();
  return t;
}

function makeTrack(
  wasm: ManifoldToplevel,
  shape: PieceShape,
  shrink: number,
  keep: Keep,
  withCore = true,
): { sharp: Manifold; surfaces: Surface[]; prims: Map<number, readonly number[]> } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  const addSurf = (s: Surface) => surfaces.push(s) - 1;

  let solid: Manifold | null = null;
  BODY_BALLS.forEach((b, i) => {
    const prim = keep(makeSphere(Manifold, b.center, b.radius, DOME_SEGS).asOriginal());
    const sid = addSurf({
      kind: 'dome',
      g: (p) => length(sub(p, b.center)) - b.radius,
      n: (p) => normalize(sub(p, b.center)),
      outer: true,
      group: i,
    });
    prims.set(prim.originalID(), [sid]);
    solid = solid ? keep(solid.intersect(prim)) : prim;
  });

  const applyBall = (center: Vec3, radius: number, inside: boolean, kind: string) => {
    const prim = keep(makeSphere(Manifold, center, radius, CUT_SEGS).asOriginal());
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
    solid = keep(inside ? solid!.intersect(prim) : solid!.subtract(prim));
  };

  for (const k of shape.inside) applyBall(CUT_SPHERES[k].center, CUT_SPHERES[k].radius - shrink, true, 'cut');
  for (const k of shape.outside) applyBall(CUT_SPHERES[k].center, CUT_SPHERES[k].radius + shrink, false, 'cut');
  if (withCore) applyBall([0, 0, 0], CORE_RADIUS + shrink, false, 'core');

  return { sharp: solid!, surfaces, prims };
}

function filletedBody(
  wasm: ManifoldToplevel,
  sharp: Manifold,
  surfaces: Surface[],
  prims: Map<number, readonly number[]>,
  fillet: FilletOptions | null,
  keep: Keep,
): Manifold {
  if (!fillet) return sharp;
  const removers = findCreases(sharp.getMesh(), surfaces, prims).flatMap((c) => {
    const outer = surfaces[c.a].outer && surfaces[c.b].outer;
    return creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, outer ? OUTER_EDGE_FILLET : fillet).map(keep);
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

/** Column-major 4x4 taking puzzle space to the face frame (u, w, n) -> (x, y, z). */
function faceFrame(face: number): { toTop: Mat4; fromTop: Mat4 } {
  const n = FACE_NORMAL[face];
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  const toTop: Mat4 = [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1];
  const fromTop: Mat4 = [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, 0, 0, 0, 1];
  return { toTop, fromTop };
}

/** Mesh of a sticker solid with radial normals on the dome-parallel top and flat normals elsewhere. */
function stickerMesh(m: Manifold, face: number, topRadius: number): StickerData | null {
  const mesh = m.getMesh();
  const P = mesh.numProp;
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;
  if (tv.length === 0) return null;
  const c = BODY_BALLS[face].center;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let t = 0; t < tv.length / 3; t++) {
    const ps: Vec3[] = [0, 1, 2].map((k) => {
      const v = tv[3 * t + k];
      return [vp[v * P], vp[v * P + 1], vp[v * P + 2]] as Vec3;
    });
    const geo = cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]));
    const gl = length(geo);
    if (gl < 1e-14) continue;
    const flat = scale(geo, 1 / gl);
    const onTop = ps.every((p) => Math.abs(length(sub(p, c)) - topRadius) < 2e-3);
    for (const p of ps) {
      const nrm = onTop ? normalize(sub(p, c)) : flat;
      indices.push(positions.length / 3);
      positions.push(p[0], p[1], p[2]);
      normals.push(nrm[0], nrm[1], nrm[2]);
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

function buildSticker(
  wasm: ManifoldToplevel,
  body: Manifold,
  face: number,
  keep: Keep,
  mm: number,
): { data: StickerData | null; footprint: CrossSection | null } {
  const { Manifold } = wasm;
  const { center: c, radius: R } = BODY_BALLS[face];
  const lift = LOOK.stickerLiftMm * mm;
  const inner = keep(makeSphere(Manifold, c, R - LAYER_DEPTH, DOME_SEGS));
  const layer = keep(body.subtract(inner));
  if (layer.isEmpty()) return { data: null, footprint: null };
  const { toTop, fromTop } = faceFrame(face);
  const top = keep(layer.transform(toTop));
  const footprint = keep(top.project());
  const inset = (LOOK.stickerInsetMm + LOOK.stickerCornerMm) * mm;
  const corner = LOOK.stickerCornerMm * mm;
  const shrunk = keep(footprint.offset(-inset, 'Round', 2, 16));
  const outline = keep(shrunk.offset(corner, 'Round', 2, 16));
  if (outline.isEmpty()) return { data: null, footprint };
  const prism = keep(keep(outline.extrude(3)).transform(fromTop));
  const outer = keep(makeSphere(Manifold, c, R + lift, DOME_SEGS));
  const floor = keep(makeSphere(Manifold, c, R - SINK, DOME_SEGS));
  const sticker = keep(keep(prism.intersect(outer)).subtract(floor));
  return { data: stickerMesh(sticker, face, R + lift), footprint: outline };
}

/** Build a raw watertight Manifold solid for a shape (caller must delete). */
export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): Manifold {
  const shrink = LOOK.gapMm * 0.5 * MM;
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, SHAPES[shapeIndex], shrink, keep);
    const body = filletedBody(wasm, sharp, surfaces, prims, fillet, keep);
    return wasm.Manifold.compose([body]);
  });
}

export function buildShapeCsg(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): BuiltShape {
  const shape = SHAPES[shapeIndex];
  const shrink = LOOK.gapMm * 0.5 * MM;
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, shrink, keep);
    const bodyManifold = filletedBody(wasm, sharp, surfaces, prims, fillet, keep);
    const body = bodyData(bodyManifold.getMesh(), surfaces, prims);
    const stickers: StickerData[] = [];
    for (const face of shape.faces) {
      const { data } = buildSticker(wasm, bodyManifold, face, keep, MM);
      if (data) stickers.push(data);
    }
    return { body, stickers };
  });
}

/** For tests and the layover renderer: the footprint outline (2D, face frame) of each sticker. */
export function stickerOutline(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  face: number,
): { area: number; contours: number } | null {
  const shape = SHAPES[shapeIndex];
  const shrink = LOOK.gapMm * 0.5 * MM;
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, shrink, keep);
    const bodyManifold = filletedBody(wasm, sharp, surfaces, prims, DEFAULT_FILLET, keep);
    const { footprint } = buildSticker(wasm, bodyManifold, face, keep, MM);
    if (!footprint || footprint.isEmpty()) return null;
    return { area: footprint.area(), contours: footprint.numContour() };
  });
}

/**
 * The fixed central cell, outside every cut sphere: it never moves and is drawn black. Its sharp
 * mesh is enough (it is hidden except for the gaps between pieces).
 */
export function buildCoreSolid(wasm: ManifoldToplevel): BodyData {
  const all = Array.from({ length: CUT_SPHERES.length }, (_, k) => k);
  const shape: PieceShape = { name: 'core', inside: [], outside: all, faces: [] };
  const shrink = LOOK.gapMm * 0.5 * MM;
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, shape, shrink, keep, false);
    return bodyData(sharp.getMesh(), surfaces, prims);
  });
}
