/**
 * Watertight 3D bodies and centred vinyl stickers for the piece shapes of the AJ Clover
 * Mastermorphix Plus.
 *
 * A body is the rounded domed tetrahedron (roundedBody.ts) cut by the shape's spheres, each cut shrunk
 * by half the piece gap, with the cut edges rounded by the shared fillet pipeline (render/fillet.ts).
 *
 * A sticker is an exact outline (outline.ts) cut out of a thin shell round the dome. The frame's three
 * corners on a face are one sticker of three islands.
 */

import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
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
import { LOOK, MM } from '../config';
import { CUT_SPHERES, FACE_NORMAL } from '../geometry';
import { type PieceShape, SHAPES } from '../pieces';
import { type OutlineMargins, stickerOutlines } from './outline';
import { bodyDistance, bodyNormal, roundedBodyMesh } from './roundedBody';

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

const CUT_SEGS = 192;
const DOME_SEGS = 128;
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
): { sharp: Manifold; surfaces: Surface[]; prims: Map<number, readonly number[]> } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  const addSurf = (s: Surface) => surfaces.push(s) - 1;

  const { vertProperties, triVerts } = roundedBodyMesh();
  let solid: Manifold = keep(keep(new Manifold(new wasm.Mesh({ numProp: 3, vertProperties, triVerts }))).asOriginal());
  prims.set(solid.originalID(), [addSurf({ kind: 'body', g: bodyDistance, n: bodyNormal, outer: true, group: 0 })]);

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
    solid = keep(inside ? solid.intersect(prim) : solid.subtract(prim));
  };

  for (const k of shape.inside) applyBall(CUT_SPHERES[k].center, CUT_SPHERES[k].radius - shrink, true, 'cut');
  for (const k of shape.outside) applyBall(CUT_SPHERES[k].center, CUT_SPHERES[k].radius + shrink, false, 'cut');

  return { sharp: solid, surfaces, prims };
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
  const removers = findCreases(sharp.getMesh(), surfaces, prims).flatMap((c) =>
    creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, fillet).map(keep),
  );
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

/** The face frame (u, w, normal), and the column-major 4x4 taking it to puzzle space. */
function faceFrame(face: number): { u: Vec3; w: Vec3; fromTop: Mat4 } {
  const n = FACE_NORMAL[face];
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  const fromTop: Mat4 = [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, 0, 0, 0, 1];
  return { u, w, fromTop };
}

/** Mesh of a sticker solid: its top lies exactly on a sphere round the dome's centre, with that sphere's normals. */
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
    let ps: Vec3[] = [0, 1, 2].map((k) => {
      const v = tv[3 * t + k];
      return [vp[v * P], vp[v * P + 1], vp[v * P + 2]] as Vec3;
    });
    const geo = cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]));
    const gl = length(geo);
    if (gl < 1e-14) continue;
    const flat = scale(geo, 1 / gl);
    const onTop = dot(flat, normalize(sub(ps[0], c))) > 0.9;
    if (onTop) ps = ps.map((p) => add(c, scale(normalize(sub(p, c)), topRadius)));
    for (const p of ps) {
      // The side walls are thinner than a pixel; shading them like the top keeps their edge from glinting.
      const nrm = normalize(sub(p, c));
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

const MARGINS: OutlineMargins = {
  cut: LOOK.stickerCutMarginMm * MM,
  ridge: LOOK.stickerRidgeMarginMm * MM,
  corner: LOOK.stickerCornerMm * MM,
  step: 0.3 * MM,
};

/** The sticker of a shape on one face: its exact outline, cut out of a thin shell round the dome. */
function buildSticker(wasm: ManifoldToplevel, shape: PieceShape, face: number, keep: Keep): StickerData | null {
  const { Manifold, CrossSection } = wasm;
  const { center: c, radius: R } = BODY_BALLS[face];
  const { u, w, fromTop } = faceFrame(face);
  const loops = stickerOutlines(shape, face, MARGINS).map((loop) =>
    loop.map((d): [number, number] => {
      const p = add(c, scale(d, R));
      return [dot(p, u), dot(p, w)];
    }),
  );
  const outline = keep(new CrossSection(loops, 'Positive'));
  const top = R + LOOK.stickerLiftMm * MM;
  const prism = keep(keep(outline.extrude(3)).transform(fromTop));
  const shell = keep(keep(makeSphere(Manifold, c, top, DOME_SEGS)).subtract(keep(makeSphere(Manifold, c, R - SINK, DOME_SEGS))));
  return stickerMesh(keep(keep(prism.intersect(shell)).refineToLength(0.12)), face, top);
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
      const sticker = buildSticker(wasm, shape, face, keep);
      if (sticker) stickers.push(sticker);
    }
    return { body, stickers };
  });
}
