/**
 * Watertight 3D bodies and centred vinyl stickers for the five piece shapes of the AJ Bauhinia
 * Dodecahedron II.
 *
 * A body is the rounded dodecahedron (body.ts) cut by the shape's spheres and hollowed by the core ball,
 * each cut pulled back by half the gap between pieces, with the cut edges rounded by the shared fillet
 * pipeline (render/fillet.ts). A sticker is a thin plate on an exact outline (outline.ts).
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, length, normalize, scale, sub } from '../../puzzle/vec';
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
import { CORE_RADIUS, CUT_RADIUS, LOOK, MM } from '../config';
import { CUT_CENTERS } from '../geometry';
import { type PieceShape, SHAPES } from '../pieces';
import { bodyDistance, bodyNormal, faceFrame, roundedDodecahedron } from './body';
import { stickerOutlines } from './outline';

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

const CUT_SEGS = 256;
/** How far a sticker sinks into the plastic so no gap shows. */
const SINK = 0.2 * MM;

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

  let solid: Manifold = keep(keep(roundedDodecahedron(wasm)).asOriginal());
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

  for (const k of shape.inside) applyBall(CUT_CENTERS[k], CUT_RADIUS - shrink, true, 'cut');
  for (const k of shape.outside) applyBall(CUT_CENTERS[k], CUT_RADIUS + shrink, false, 'cut');
  applyBall([0, 0, 0], CORE_RADIUS + shrink, false, 'core');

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

/** The sticker of a shape on one face: its exact outline as a thin plate, sunk a little into the plastic. */
function buildSticker(wasm: ManifoldToplevel, shape: PieceShape, face: number): StickerData {
  const loops = stickerOutlines(wasm, shape, face, LOOK.stickerMarginMm * MM, LOOK.stickerCornerMm * MM);
  if (loops.length !== 1) throw new Error(`The ${shape.name}'s sticker is in ${loops.length} parts`);
  const [loop] = loops;
  const { u, w, n } = faceFrame(face);
  const positions: number[] = [];
  const at = (h: number) => {
    for (const [x, y] of loop) positions.push(...add(scale(n, h), add(scale(u, x), scale(w, y))));
  };
  at(1 + LOOK.stickerLiftMm * MM);
  at(1 - SINK);
  const m = loop.length;
  const indices = wasm.triangulate([loop.map((p): [number, number] => [p[0], p[1]])]).flatMap((t) => [t[0], t[1], t[2]]);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    indices.push(i, m + i, m + j, i, m + j, j);
  }
  // The side walls are thinner than a pixel; shading them like the top keeps their edge from glinting.
  const normals = positions.map((_, i) => n[i % 3]);
  return { face, positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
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
      stickers.push(buildSticker(wasm, shape, face));
    }
    return { body, stickers };
  });
}
