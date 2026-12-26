/**
 * The solids, by mesh booleans (manifold-3d). Only eighteen shapes exist, one for each kind of piece; every
 * other piece is a turned copy (meshes.ts).
 *
 * A piece is what lies on its side of every face's four cuts (pieces.ts): between the two flat cuts of its
 * layer on each face, or inside the cone and short of the last flat cut for the fourth layer, and outside
 * the cone of every face that does not hold it:
 *  - the stickered pieces fill the dodecahedron up to its faces;
 *  - the tips and arms stop `recessMm` below them, so they show as a black star.
 *
 * Creases are rounded by a rolling ball (render/fillet.ts) and every vertex gets its exact normal. The
 * stickers are cut from the finished body itself: the flat plateau of each face, pulled in by the same
 * black border on every side.
 */

import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import {
  type BodyData,
  type FilletOptions,
  type Surface,
  bodyData,
  creaseRemovers,
  findCreases,
} from '../../render/fillet';
import { scoped } from '../../render/manifold';
import type { P2, PlaneBasis } from '../../render/polygon2d';
import { CUT_ANGLE, LOOK, MM, PLANES } from '../config';
import { FACES, FACE_COUNT, adjacent } from '../geometry';
import { KINDS, NONE, PIECES, PIECE_KINDS, type Piece, type PieceKind, isStickered } from '../pieces';

/** The piece each shape is built as, in its solved place: the first of its kind. */
export const PROTOTYPES = Object.fromEntries(KINDS.map((k) => [k.kind, PIECES[k.pieces[0]]])) as Readonly<
  Record<PieceKind, Piece>
>;

export interface StickerShape {
  /** The face of the prototype piece it lies on. */
  readonly face: number;
  readonly basis: PlaneBasis;
  /** Convex, counter-clockwise outline in that basis. */
  readonly outline: readonly P2[];
}

export interface BuiltShape {
  readonly body: BodyData;
  readonly stickers: readonly StickerShape[];
}

/** Radial distance at which the gap between two pieces is `gapMm` wide (the surface lies at 1 to 1.26). */
const GAP_AT = 1.1;
const HALF_GAP_ANGLE = (LOOK.gapMm * MM) / 2 / GAP_AT;
const RECESS = LOOK.recessMm * MM;
/** How far along its axis a cone reaches: past the dodecahedron's farthest corner (1.26). */
const CONE_HEIGHT = 1.4;
const SEGMENTS = 120;
/** The turn angle between two adjacent face normals: 180° minus the dihedral angle. */
const TURN = Math.acos(1 / Math.sqrt(5));

const BEVEL: FilletOptions = {
  outerRadius: LOOK.bevelOuterMm * MM,
  innerRadius: LOOK.bevelInnerMm * MM,
  step: 2.5 * MM,
  arcStep: (30 * Math.PI) / 180,
  maxReach: 1.2 * LOOK.bevelOuterMm * MM,
};
/** The dodecahedron's own edges: the radius at which the flat of a face stops edgeRoundMm from the edge. */
const EDGE_ROUNDING: FilletOptions = {
  outerRadius: (LOOK.edgeRoundMm * MM) / Math.tan(TURN / 2),
  innerRadius: (LOOK.edgeRoundMm * MM) / Math.tan(TURN / 2),
  step: 3 * MM,
  arcStep: (12 * Math.PI) / 180,
};

/** Kinds whose stickers take the tighter corner: they narrow towards the edge. */
const NARROW: ReadonlySet<PieceKind> = new Set(['wing3']);

type Keep = <T extends { delete(): void }>(m: T) => T;

/** The twenty vertices of the dodecahedron whose inscribed radius is `inradius`. */
export function dodecahedronVertices(inradius = 1): Vec3[] {
  const out: Vec3[] = [];
  for (let a = 0; a < FACE_COUNT; a++) {
    for (let b = a + 1; b < FACE_COUNT; b++) {
      for (let c = b + 1; c < FACE_COUNT; c++) {
        if (!(adjacent(a, b) && adjacent(b, c) && adjacent(a, c))) continue;
        const sum = add(add(FACES[a].n, FACES[b].n), FACES[c].n);
        out.push(scale(sum, inradius / dot(sum, FACES[a].n)));
      }
    }
  }
  return out;
}

/** Column-major matrix taking (x, y, z) to x·u + y·w + z·n. */
const frame = (u: Vec3, w: Vec3, n: Vec3): Mat4 => [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, 0, 0, 0, 1];

/** An orthonormal basis (u, w) of the plane square to n, with u × w = n. */
function across(n: Vec3): { u: Vec3; w: Vec3 } {
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1];
  const u = normalize(cross(ref, n));
  return { u, w: cross(n, u) };
}

function coneSurface(n: Vec3, angle: number, inside: boolean, face: number): Surface {
  const s = inside ? 1 : -1;
  const radial = (p: Vec3): Vec3 => normalize(sub(p, scale(n, dot(p, n))));
  return {
    kind: 'cone',
    g: (p) => s * length(p) * Math.sin(Math.acos(Math.max(-1, Math.min(1, dot(p, n) / length(p)))) - angle),
    n: (p) => scale(sub(scale(radial(p), Math.cos(angle)), scale(n, Math.sin(angle))), s),
    outer: false,
    group: 100 + face,
  };
}

interface Track {
  readonly surfaces: Surface[];
  readonly prims: Map<number, readonly number[]>;
}

/** The solid cone of half-angle `angle` from the centre about a face's axis. */
function coneSolid(wasm: ManifoldToplevel, face: number, angle: number, inside: boolean, track: Track, keep: Keep): Manifold {
  const { Manifold } = wasm;
  const n = FACES[face].n;
  const { u, w } = across(n);
  const cone = keep(Manifold.cylinder(CONE_HEIGHT, 0, CONE_HEIGHT * Math.tan(angle), SEGMENTS));
  const placed = keep(keep(cone.transform(frame(u, w, n))).asOriginal());
  track.prims.set(placed.originalID(), [track.surfaces.push(coneSurface(n, angle, inside, face)) - 1]);
  return placed;
}

/** Everything with n·x ≥ offset for face `face`, as a big box whose one near face is the cut. */
function slabSolid(wasm: ManifoldToplevel, face: number, offset: number, inside: boolean, track: Track, keep: Keep): Manifold {
  const { Manifold } = wasm;
  const n = FACES[face].n;
  const { u, w } = across(n);
  const box = keep(keep(Manifold.cube([4, 4, 2], true)).translate([0, 0, offset + 1]));
  const slab = keep(keep(box.transform(frame(u, w, n))).asOriginal());
  // the body is beyond the plane (inside) or short of it
  const s = inside ? -1 : 1;
  const surface: Surface = {
    kind: 'plane',
    g: (p) => s * (dot(n, p) - offset),
    n: () => scale(n, s),
    outer: false,
    group: 200 + face,
  };
  track.prims.set(slab.originalID(), [track.surfaces.push(surface) - 1]);
  return slab;
}

/** The cut surfaces' numbers, so the photo layover can score a deliberately wrong model. */
export interface Cuts {
  readonly angle: number;
  readonly planes: readonly number[];
}
export const CUTS: Cuts = { angle: CUT_ANGLE, planes: PLANES };

/** The sharp solid of a piece, its cuts moved half the gap apart, and the surfaces that bound it. */
function sharpSolid(wasm: ManifoldToplevel, piece: Piece, keep: Keep, cuts: Cuts = CUTS): { sharp: Manifold; track: Track } {
  const { Manifold } = wasm;
  const track: Track = { surfaces: [], prims: new Map() };
  const height = isStickered(piece.kind) ? 1 : 1 - RECESS;
  const halfGap = (LOOK.gapMm * MM) / 2;

  const faceIds = FACES.map(
    (f, i) => track.surfaces.push({ kind: 'face', g: (p) => dot(f.n, p) - height, n: () => f.n, outer: true, group: i }) - 1,
  );
  const body = keep(keep(Manifold.hull(dodecahedronVertices(height) as [number, number, number][])).asOriginal());
  track.prims.set(body.originalID(), faceIds);

  let solid: Manifold = body;
  const deepest = cuts.planes.length;
  // the outer layers first: they leave a small solid for the cones to cut
  const order = FACES.map((_, f) => f).sort((a, b) => (piece.layers[a] === NONE ? 9 : piece.layers[a]) - (piece.layers[b] === NONE ? 9 : piece.layers[b]));
  for (const f of order) {
    const layer = piece.layers[f];
    if (layer === NONE) {
      // the cuts of a face two away from every layer of the piece cannot reach it
      if (!piece.layers.some((l, g) => l !== NONE && adjacent(g, f))) continue;
      solid = keep(solid.subtract(coneSolid(wasm, f, cuts.angle + HALF_GAP_ANGLE, false, track, keep)));
      continue;
    }
    if (layer < deepest) solid = keep(solid.intersect(slabSolid(wasm, f, cuts.planes[layer] + halfGap, true, track, keep)));
    else solid = keep(solid.intersect(coneSolid(wasm, f, cuts.angle - HALF_GAP_ANGLE, true, track, keep)));
    if (layer > 0) solid = keep(solid.subtract(slabSolid(wasm, f, cuts.planes[layer - 1] - halfGap, false, track, keep)));
  }
  return { sharp: largest(solid, keep), track };
}

/** The largest connected part: booleans of touching surfaces can shed specks. */
function largest(solid: Manifold, keep: Keep): Manifold {
  const parts = solid.decompose().map(keep);
  if (parts.length === 1) return parts[0];
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

function filleted(wasm: ManifoldToplevel, sharp: Manifold, track: Track, keep: Keep): Manifold {
  const removers = findCreases(sharp.getMesh(), track.surfaces, track.prims).flatMap((c) => {
    const [a, b] = [track.surfaces[c.a], track.surfaces[c.b]];
    return creaseRemovers(wasm, a, b, c.points, a.outer && b.outer ? EDGE_ROUNDING : BEVEL).map(keep);
  });
  return removers.length ? largest(keep(wasm.Manifold.difference([sharp, ...removers])), keep) : sharp;
}

/** The finished solid of a piece in its solved place. The caller deletes it. */
export function buildPieceSolid(wasm: ManifoldToplevel, piece: Piece, rounded = true): Manifold {
  return scoped((keep) => {
    const { sharp, track } = sharpSolid(wasm, piece, keep);
    const body = rounded ? filleted(wasm, sharp, track, keep) : sharp;
    return wasm.Manifold.compose([body]);
  });
}

/** A sticker's outline on face `face` of a finished body: the flat of the face, pulled in. */
function stickerOutline(body: Manifold, kind: PieceKind, face: number, keep: Keep): StickerShape {
  const n = FACES[face].n;
  const { u, w } = across(n);
  // turn the body so that the face is on top, then slice just below it
  const inverse: Mat4 = [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1];
  const plateau = keep(keep(body.transform(inverse)).slice(1 - 2e-5));
  const radius = (NARROW.has(kind) ? LOOK.smallRadiusMm : LOOK.stickerRadiusMm) * MM;
  const border = (kind === 'cap' ? LOOK.capBorderMm : LOOK.borderMm) * MM;
  const shrunk = keep(plateau.offset(-(border + radius), 'Round', 2, 48));
  const rounded = keep(shrunk.offset(radius, 'Round', 2, 48));
  // the cap lies outside its neighbours' cones, so its sides bow in by a hair: the sticker's are straight
  const outline = kind === 'cap' ? keep(rounded.hull()) : rounded;
  const polygons = keep(outline.simplify(1.2e-4)).toPolygons();
  if (polygons.length !== 1) throw new Error(`a sticker came out in ${polygons.length} parts`);
  const basis: PlaneBasis = { origin: n, u, w, normal: n };
  return { face, basis, outline: polygons[0].map((p) => [p[0], p[1]] as P2) };
}

/** `cuts` are the configured ones; only the photo layover passes others, to score a wrong model. */
export function buildShape(wasm: ManifoldToplevel, kind: PieceKind, cuts: Cuts = CUTS): BuiltShape {
  const piece = PROTOTYPES[kind];
  return scoped((keep) => {
    const { sharp, track } = sharpSolid(wasm, piece, keep, cuts);
    const body = filleted(wasm, sharp, track, keep);
    const stickers = piece.stickers.map((face) => stickerOutline(body, kind, face, keep));
    return { body: bodyData(body.getMesh(), track.surfaces, track.prims), stickers };
  });
}

export const buildShapes = (wasm: ManifoldToplevel, cuts: Cuts = CUTS): Record<PieceKind, BuiltShape> =>
  Object.fromEntries(PIECE_KINDS.map((k) => [k, buildShape(wasm, k, cuts)])) as Record<PieceKind, BuiltShape>;
