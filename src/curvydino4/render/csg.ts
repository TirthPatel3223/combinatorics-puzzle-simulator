/**
 * Watertight 3D bodies and centred vinyl stickers for the five piece shapes of the AJ 4x4 Curvy Dinominx.
 *
 * A body is the rounded dodecahedron (body.ts) cut by the piece's spheres (pieces.ts cutsOf), each pulled back by half the gap between pieces, with the cut edges rounded by the shared fillet
 * pipeline (render/fillet.ts). A sticker is a thin plate on an exact outline (outline.ts).
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, length, normalize, scale, sub } from '../../puzzle/vec';
import {
  type BodyData,
  type Crease,
  type FilletOptions,
  type MeshData,
  type Surface,
  bodyData,
  creaseRemovers,
  findCreases,
} from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { LOOK, MM } from '../config';
import { CUT_CENTERS } from '../geometry';
import { PIECE_KINDS, PROTOTYPES, type Piece, type PieceKind, cutsOf } from '../pieces';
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

/** Facets round a cut sphere; the core, with twenty of them, makes do with half (0.02 mm off a true sphere). */
const segsOf = (kind: PieceKind): number => (kind === 'core' ? 96 : 192);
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
  piece: Piece,
  shrink: number,
  keep: Keep,
): { sharp: Manifold; surfaces: Surface[]; prims: Map<number, readonly number[]> } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const prims = new Map<number, readonly number[]>();
  const addSurf = (s: Surface) => surfaces.push(s) - 1;

  let solid: Manifold = keep(keep(roundedDodecahedron(wasm)).asOriginal());
  prims.set(solid.originalID(), [addSurf({ kind: 'body', g: bodyDistance, n: bodyNormal, outer: true, group: 0 })]);

  const applyBall = (center: Vec3, radius: number, inside: boolean) => {
    const prim = keep(makeSphere(Manifold, center, radius, segsOf(piece.kind)).asOriginal());
    const gid = surfaces.length;
    const s = inside ? 1 : -1;
    const sid = addSurf({
      kind: 'cut',
      g: (p) => s * (length(sub(p, center)) - radius),
      n: (p) => scale(normalize(sub(p, center)), s),
      outer: false,
      group: gid,
    });
    prims.set(prim.originalID(), [sid]);
    solid = keep(inside ? solid.intersect(prim) : solid.subtract(prim));
  };

  for (const c of cutsOf(piece)) applyBall(CUT_CENTERS[c.axis], c.radius + (c.inside ? -shrink : shrink), c.inside);

  return { sharp: solid, surfaces, prims };
}

function filletedBody(
  wasm: ManifoldToplevel,
  sharp: Manifold,
  surfaces: Surface[],
  prims: Map<number, readonly number[]>,
  fillet: FilletOptions | null,
  rounded: (c: Crease) => boolean,
  keep: Keep,
): Manifold {
  if (!fillet) return sharp;
  const removers = findCreases(sharp.getMesh(), surfaces, prims).filter(rounded).flatMap((c) =>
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

/** The sticker of a piece on one face: its exact outline as a thin plate, sunk a little into the plastic. */
function buildSticker(wasm: ManifoldToplevel, piece: Piece, face: number): StickerData {
  const loops = stickerOutlines(wasm, piece, face, LOOK.stickerMarginMm * MM, LOOK.stickerCornerMm * MM);
  if (loops.length !== 1) throw new Error(`The ${piece.kind}'s sticker is in ${loops.length} parts`);
  const [loop] = loops;
  const { u, w, n } = faceFrame(face);
  const positions: number[] = [];
  const at = (h: number) => {
    for (const [x, y] of loop) positions.push(...add(scale(n, h), add(scale(u, x), scale(w, y))));
  };
  at(1 + LOOK.stickerLiftMm * MM);
  at(1 - SINK);
  const m = loop.length;
  // A fan from the middle: every sticker is seen whole from there. (A general triangulation leaves needle
  // triangles along the arcs, whose joints let single dark pixels through.)
  const mid = loop.reduce<[number, number]>((a, p) => [a[0] + p[0] / m, a[1] + p[1] / m], [0, 0]);
  positions.push(...add(scale(n, 1 + LOOK.stickerLiftMm * MM), add(scale(u, mid[0]), scale(w, mid[1]))));
  const indices: number[] = [];
  for (let i = 0; i < m; i++) {
    const [a, b] = [loop[i], loop[(i + 1) % m]];
    if ((a[0] - mid[0]) * (b[1] - mid[1]) - (a[1] - mid[1]) * (b[0] - mid[0]) <= 0) throw new Error(`The ${piece.kind}'s sticker is not star-shaped`);
    indices.push(2 * m, i, (i + 1) % m);
  }
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    indices.push(i, m + i, m + j, i, m + j, j);
  }
  // The side walls are thinner than a pixel; shading them like the top keeps their edge from glinting.
  const normals = positions.map((_, i) => n[i % 3]);
  return { face, positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
}

/** The core shows only its twelve pentagons, so only their edges (creases with surface 0, the solid) are rounded. */
const roundedOf = (kind: PieceKind) => (c: Crease): boolean => kind !== 'core' || c.a === 0 || c.b === 0;

const SHRINK = LOOK.gapMm * 0.5 * MM;

/** The solid body of a kind of piece, at its prototype's place (the caller deletes it). */
export function buildSolid(wasm: ManifoldToplevel, kind: PieceKind, fillet: FilletOptions | null = DEFAULT_FILLET): Manifold {
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, PROTOTYPES[kind], SHRINK, keep);
    return wasm.Manifold.compose([filletedBody(wasm, sharp, surfaces, prims, fillet, roundedOf(kind), keep)]);
  });
}

export function buildShape(wasm: ManifoldToplevel, kind: PieceKind): BuiltShape {
  const piece = PROTOTYPES[kind];
  return scoped((keep) => {
    const { sharp, surfaces, prims } = makeTrack(wasm, piece, SHRINK, keep);
    const body = bodyData(filletedBody(wasm, sharp, surfaces, prims, DEFAULT_FILLET, roundedOf(kind), keep).getMesh(), surfaces, prims);
    return { body, stickers: piece.faces.map((face) => buildSticker(wasm, piece, face)) };
  });
}

export const buildShapes = (wasm: ManifoldToplevel): Record<PieceKind, BuiltShape> =>
  Object.fromEntries(PIECE_KINDS.map((k) => [k, buildShape(wasm, k)])) as Record<PieceKind, BuiltShape>;
