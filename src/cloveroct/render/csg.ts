/**
 * Watertight 3D bodies and centred vinyl stickers for the piece shapes of the VeryPuzzle Clover Octahedron
 * Fragmentation.
 *
 * A body is the rounded octahedron (body.ts) cut by the shape's cones and hollowed by the core ball, each cut
 * pulled back by half the gap between pieces, with the cut edges rounded by the shared fillet pipeline
 * (render/fillet.ts). A sticker is a thin plate on an exact outline (outline.ts).
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, length, normalize, scale } from '../../puzzle/vec';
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
import { APEX, CONE_ANGLE, CORE_RADIUS, LOOK, MM } from '../config';
import { FACE_DIST, coneDistance, coneNormal } from '../geometry';
import { type PieceShape, SHAPES } from '../pieces';
import { SHAPE_SAMPLES } from '../samples';
import { bodyDistance, bodyNormal, faceFrame, roundedOctahedron } from './body';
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
  step: 1.2 * MM,
  arcStep: (30 * Math.PI) / 180,
  maxReach: 0.4 * MM,
};

const CUT_SEGS = 128;
/** The ball inside is seen only through the gaps of a turned disc. */
const CORE_SEGS = 48;
/** How far a sticker sinks into the plastic so no gap shows. */
const SINK = 0.2 * MM;

type Keep = <T extends { delete(): void }>(m: T) => T;

/** The cone about an axis, widened by `grow` (a cone again, with its tip moved back), long enough to leave the solid. */
function makeCone(M: ManifoldToplevel['Manifold'], axis: Vec3, grow: number, keep: Keep): Manifold {
  const long = 1.6;
  const tip = APEX - grow / Math.sin(CONE_ANGLE);
  // Facets on the true surface at their middles as much as at their corners.
  const wide = 2 / (1 + Math.cos(Math.PI / CUT_SEGS));
  const cone = keep(M.cylinder(long, 0, long * Math.tan(CONE_ANGLE) * wide, CUT_SEGS));
  const [x, y, z] = axis;
  const u = normalize(cross(Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0], axis));
  const w = cross(axis, u);
  return cone.transform([...u, 0, ...w, 0, x, y, z, 0, x * tip, y * tip, z * tip, 1]);
}

/** Does the cone about `a` touch any part of the shape's surface? */
function reaches(shape: PieceShape, a: Vec3): boolean {
  const { pts } = SHAPE_SAMPLES[SHAPES.indexOf(shape)];
  for (let i = 0; i < pts.length; i += 3) if (coneDistance([pts[i], pts[i + 1], pts[i + 2]], a) < 0.02) return true;
  return false;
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

  let solid: Manifold = keep(keep(roundedOctahedron(wasm)).asOriginal());
  prims.set(solid.originalID(), [addSurf({ kind: 'body', g: bodyDistance, n: bodyNormal, outer: true, group: 0 })]);

  const apply = (made: Manifold, surface: Omit<Surface, 'outer' | 'group'>, inside: boolean) => {
    const prim = keep(keep(made).asOriginal());
    const sid = addSurf({ ...surface, outer: false, group: surfaces.length });
    prims.set(prim.originalID(), [sid]);
    solid = keep(inside ? solid.intersect(prim) : solid.subtract(prim));
  };
  for (const a of shape.inside) {
    const s = { kind: 'cut', g: (p: Vec3) => coneDistance(p, a, -shrink), n: (p: Vec3) => coneNormal(p, a) };
    apply(makeCone(Manifold, a, -shrink, keep), s, true);
  }
  for (const a of shape.outside) {
    // A cone that comes nowhere near would only slow the build down.
    if (!reaches(shape, a)) continue;
    const s = { kind: 'cut', g: (p: Vec3) => -coneDistance(p, a, shrink), n: (p: Vec3) => scale(coneNormal(p, a), -1) };
    apply(makeCone(Manifold, a, shrink, keep), s, false);
  }
  const core = CORE_RADIUS + shrink;
  apply(Manifold.sphere(core, CORE_SEGS), { kind: 'core', g: (p) => core - length(p), n: (p) => scale(normalize(p), -1) }, false);
  if (shape.ownOctant) {
    // Outside every disc lie eight separate stars; keep the one on the shape's own face.
    const parts = solid.decompose().map((p) => keep(p));
    const mine = parts.find((p) => {
      const { min, max } = p.boundingBox();
      return min[0] + max[0] > 0 && min[1] + max[1] > 0 && min[2] + max[2] > 0;
    });
    if (!mine) throw new Error(`No ${shape.name} on its own face`);
    solid = mine;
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
  at(FACE_DIST + LOOK.stickerLiftMm * MM);
  at(FACE_DIST - SINK);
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
