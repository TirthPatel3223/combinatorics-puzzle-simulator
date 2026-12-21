/**
 * The solids, by mesh booleans (manifold-3d). Only three shapes exist, one corner, one edge and one
 * centre; every other piece is a turned copy (meshes.ts).
 *
 * A piece is what lies inside the cones of its layers and outside every other cone, over the core:
 *  - a corner fills the dodecahedron up to its faces;
 *  - an edge and a centre stop `recessMm` below the faces, so they show as the dark star the corners
 *    leave in the middle of each face. The edge has a teardrop nub on each of its two arms and the
 *    centre its pentagon cap.
 * In a band under the surface every cone is drawn in a little (config.ts WEB), which leaves the thin
 * bridge that joins the two arms of an edge piece.
 *
 * Creases are rounded by a rolling ball (render/fillet.ts) and every vertex gets its exact normal. A
 * corner's stickers are cut from the finished body itself: the flat plateau of each face, pulled in by
 * the same black border on every side.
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
import { CAP, CORE_RADIUS, CUT_ANGLE, LOOK, MM, WEB } from '../config';
import { FACES, FACE_COUNT, adjacent } from '../geometry';
import { PIECES, type Piece, type PieceKind } from '../pieces';

/** The piece each shape is built as, in its solved place. */
export const PROTOTYPES: Readonly<Record<PieceKind, Piece>> = {
  corner: PIECES.find((p) => p.kind === 'corner')!,
  edge: PIECES.find((p) => p.kind === 'edge')!,
  centre: PIECES.find((p) => p.kind === 'centre')!,
};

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
const CONE_LENGTH = 1.5;
const SEGMENTS = 160;
/** The core is never seen at the surface: its sphere can be coarse. */
const HIDDEN_SEGMENTS = 64;
/** The turn angle between two adjacent face normals: 180° minus the dihedral angle. */
const TURN = Math.acos(1 / Math.sqrt(5));

const BEVEL: FilletOptions = {
  outerRadius: LOOK.bevelOuterMm * MM,
  innerRadius: LOOK.bevelInnerMm * MM,
  step: 0.45 * MM,
  arcStep: (15 * Math.PI) / 180,
  maxReach: 1.2 * LOOK.bevelOuterMm * MM,
};
/** The dodecahedron's own edges: the radius at which the flat of a face stops edgeRoundMm from the edge. */
const EDGE_ROUNDING: FilletOptions = {
  outerRadius: (LOOK.edgeRoundMm * MM) / Math.tan(TURN / 2),
  innerRadius: (LOOK.edgeRoundMm * MM) / Math.tan(TURN / 2),
  step: 0.9 * MM,
  arcStep: (9 * Math.PI) / 180,
};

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

/** The two spheres at the ends of the web's band: the little steps in a layer's side lie on them. */
function stepSurface(radius: number, outward: number, face: number): Surface {
  return {
    kind: 'step',
    g: (p) => outward * (length(p) - radius),
    n: (p) => scale(normalize(p), outward),
    outer: false,
    group: 100 + face,
  };
}

/**
 * The layer of a face: a solid of revolution about its axis, the cone of half-angle `angle` from the
 * centre, drawn in by WEB.angle between the two radii of the web's band. Revolved from its profile.
 */
function layerSolid(wasm: ManifoldToplevel, face: number, angle: number, inside: boolean, track: Track, keep: Keep): Manifold {
  const { Manifold, CrossSection } = wasm;
  const n = FACES[face].n;
  const { u, w } = across(n);
  // (distance from the axis, height along it) of the point at radius r, t away from the axis
  const at = (r: number, t: number): [number, number] => [r * Math.sin(t), r * Math.cos(t)];
  const inner = angle - WEB.angle;
  // the steps at the band's ends part by the gap as the sides of the cuts do
  const s = inside ? 1 : -1;
  const from = WEB.from - (s * LOOK.gapMm * MM) / 2;
  const to = WEB.to + (s * LOOK.gapMm * MM) / 2;
  const profile = keep(
    new CrossSection([
      [
        [0, 0],
        at(from, angle),
        at(from, inner),
        at(to, inner),
        at(to, angle),
        at(CONE_LENGTH, angle),
        [0, CONE_LENGTH],
      ],
    ]),
  );
  const solid = keep(Manifold.revolve(profile, SEGMENTS));
  const layer = keep(keep(solid.transform(frame(u, w, n))).asOriginal());
  const surfaces = [
    coneSurface(n, angle, inside, face),
    coneSurface(n, inner, inside, face),
    stepSurface(from, s, face),
    stepSurface(to, -s, face),
  ];
  track.prims.set(
    layer.originalID(),
    surfaces.map((surface) => track.surfaces.push(surface) - 1),
  );
  return layer;
}

/** The dark hardware on a recessed piece: the cap of a centre, or a nub on each arm of an edge. */
function fittings(wasm: ManifoldToplevel, piece: Piece, keep: Keep): Manifold[] {
  const { Manifold, CrossSection } = wasm;
  const floor = 1 - RECESS - 0.01;
  if (piece.kind === 'centre') {
    const face = piece.layers[0];
    const n = FACES[face].n;
    // towards one of the face's vertices, so the cap sits square with the face
    const [a, b] = faceCorner(face);
    const sum = add(add(n, FACES[a].n), FACES[b].n);
    const u = normalize(sub(sum, scale(n, dot(sum, n))));
    const w = cross(n, u);
    const flat = CAP.inradius - CAP.corner;
    const ring: [number, number][] = Array.from({ length: 5 }, (_, k) => {
      const t = (2 * Math.PI * k) / 5;
      const r = flat / Math.cos(Math.PI / 5);
      return [r * Math.cos(t), r * Math.sin(t)];
    });
    const core = keep(new CrossSection([ring]));
    const outline = (grow: number) => keep(core.offset(grow, 'Round', 2, 40)).toPolygons()[0];
    const top = 1 - CAP.depthMm * MM;
    const chamfer = 0.35 * MM;
    const points: [number, number, number][] = [
      ...outline(CAP.corner).map((p): [number, number, number] => [p[0], p[1], floor]),
      ...outline(CAP.corner).map((p): [number, number, number] => [p[0], p[1], top - chamfer]),
      ...outline(CAP.corner - chamfer).map((p): [number, number, number] => [p[0], p[1], top]),
    ];
    return [keep(keep(Manifold.hull(points)).transform(frame(u, w, n)))];
  }
  if (piece.kind !== 'edge') return [];
  const [f, g] = piece.layers;
  return [[f, g], [g, f]].map(([on, to]) => {
    // on face `on`, from its middle towards the edge it shares with `to`
    const n = FACES[on].n;
    const e = normalize(sub(FACES[to].n, scale(n, dot(FACES[to].n, n))));
    const r = CAP.nubRadius;
    const at = (t: number, height: number, radius: number) =>
      keep(keep(Manifold.sphere(radius, 24)).translate(add(scale(e, t), scale(n, height))));
    const top = 1 - CAP.nubDepthMm * MM - r;
    // a teardrop: round at the outer end, narrower towards the cap
    return keep(
      Manifold.hull([
        at(CAP.nubFrom, top, 0.55 * r),
        at(CAP.nubTo - r, top, r),
        at(CAP.nubFrom, floor, 0.55 * r),
        at(CAP.nubTo - r, floor, r),
      ]),
    );
  });
}

/** Two neighbours of a face that also touch each other: the three meet in a corner of the face. */
function faceCorner(face: number): [number, number] {
  for (let a = 0; a < FACE_COUNT; a++) {
    for (let b = a + 1; b < FACE_COUNT; b++) if (adjacent(face, a) && adjacent(face, b) && adjacent(a, b)) return [a, b];
  }
  throw new Error('a face without corners');
}

/** The sharp solid of a piece, its cuts moved half the gap apart, and the surfaces that bound it. */
function sharpSolid(
  wasm: ManifoldToplevel,
  piece: Piece,
  keep: Keep,
  cut = CUT_ANGLE,
): { sharp: Manifold; track: Track } {
  const { Manifold } = wasm;
  const track: Track = { surfaces: [], prims: new Map() };
  const height = piece.kind === 'corner' ? 1 : 1 - RECESS;

  const faceIds = FACES.map(
    (f, i) => track.surfaces.push({ kind: 'face', g: (p) => dot(f.n, p) - height, n: () => f.n, outer: true, group: i }) - 1,
  );
  const body = keep(keep(Manifold.hull(dodecahedronVertices(height) as [number, number, number][])).asOriginal());
  track.prims.set(body.originalID(), faceIds);

  let solid: Manifold = body;
  for (let f = 0; f < FACE_COUNT; f++) {
    const member = piece.layers.includes(f);
    // a cone two faces away from every layer of the piece cannot reach it
    if (!member && !piece.layers.some((l) => adjacent(l, f))) continue;
    const angle = cut + (member ? -HALF_GAP_ANGLE : HALF_GAP_ANGLE);
    const layer = layerSolid(wasm, f, angle, member, track, keep);
    solid = keep(member ? solid.intersect(layer) : solid.subtract(layer));
  }
  solid = keep(solid.subtract(keep(Manifold.sphere(CORE_RADIUS + (LOOK.gapMm * MM) / 2, HIDDEN_SEGMENTS))));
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
    // the web's little steps are deep inside and stay sharp
    if (a.kind === 'step' || b.kind === 'step') return [];
    return creaseRemovers(wasm, a, b, c.points, a.outer && b.outer ? EDGE_ROUNDING : BEVEL).map(keep);
  });
  return removers.length ? largest(keep(wasm.Manifold.difference([sharp, ...removers])), keep) : sharp;
}

/** The finished solid of a piece in its solved place. The caller deletes it. */
export function buildPieceSolid(wasm: ManifoldToplevel, piece: Piece, rounded = true): Manifold {
  return scoped((keep) => {
    const { sharp, track } = sharpSolid(wasm, piece, keep);
    const body = rounded ? filleted(wasm, sharp, track, keep) : sharp;
    const extra = fittings(wasm, piece, keep);
    return wasm.Manifold.compose([extra.length ? keep(wasm.Manifold.union([body, ...extra])) : body]);
  });
}

/** A sticker's outline on face `face` of a finished corner body: the flat of the face, pulled in. */
function stickerOutline(body: Manifold, face: number, keep: Keep): StickerShape {
  const n = FACES[face].n;
  const { u, w } = across(n);
  // turn the body so that the face is on top, then slice just below it
  const inverse: Mat4 = [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1];
  const plateau = keep(keep(body.transform(inverse)).slice(1 - 2e-5));
  const radius = LOOK.stickerRadiusMm * MM;
  const shrunk = keep(plateau.offset(-(LOOK.borderMm * MM + radius), 'Round', 2, 48));
  const rounded = keep(shrunk.offset(radius, 'Round', 2, 48));
  const polygons = keep(rounded.simplify(2e-4)).toPolygons();
  if (polygons.length !== 1) throw new Error(`a sticker came out in ${polygons.length} parts`);
  const basis: PlaneBasis = { origin: n, u, w, normal: n };
  return { face, basis, outline: polygons[0].map((p) => [p[0], p[1]] as P2) };
}

/** `cut` is the cut angle; only the photo layover passes another, to score a deliberately wrong model. */
export function buildShape(wasm: ManifoldToplevel, kind: PieceKind, cut = CUT_ANGLE): BuiltShape {
  const piece = PROTOTYPES[kind];
  return scoped((keep) => {
    const { sharp, track } = sharpSolid(wasm, piece, keep, cut);
    const body = filleted(wasm, sharp, track, keep);
    const stickers = piece.stickers.map((face) => stickerOutline(body, face, keep));
    const extra = fittings(wasm, piece, keep);
    const whole = extra.length ? keep(wasm.Manifold.union([body, ...extra])) : body;
    return { body: bodyData(whole.getMesh(), track.surfaces, track.prims), stickers };
  });
}

export const buildShapes = (wasm: ManifoldToplevel, cut = CUT_ANGLE): Record<PieceKind, BuiltShape> => ({
  corner: buildShape(wasm, 'corner', cut),
  edge: buildShape(wasm, 'edge', cut),
  centre: buildShape(wasm, 'centre', cut),
});
