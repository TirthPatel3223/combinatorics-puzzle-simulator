/**
 * The plastic, as solids (manifold-3d). A piece is its convex cell with the cut faces moved half the gap
 * in, bevelled and with the dodecahedron's own edges rounded, less the hollow: the sphere every piece
 * ends at, with the ring grooves in its wall. A centre piece is a frame on top of that: the funnel of
 * the hole, the counterbore at its mouth and its top lowered by a cap's thickness. The cap is the slice
 * that was lowered away.
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Plane, halfSpace, insetPlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes, slicePolyhedron } from '../../puzzle/polyhedron';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { insetConvexBy, planeBasis, to2D, to3D } from '../../render/polygon2d';
import { CAP_MM, GROOVE, HOLE, HOLLOW, LOOK, MM, SEAT } from '../config';
import { FACES, FACE_COUNT, adjacent } from '../geometry';
import type { Piece } from '../pieces';

export const DIMS = {
  gap: LOOK.gapMm * MM,
  bevelOuter: LOOK.bevelOuterMm * MM,
  bevelInner: LOOK.bevelInnerMm * MM,
  margin: LOOK.stickerMarginMm * MM,
  radius: LOOK.stickerRadiusMm * MM,
  lift: LOOK.stickerLiftMm * MM,
  cap: CAP_MM * MM,
  seatDepth: SEAT.depthMm * MM,
} as const;

/** The black flat plastic left around a sticker on a cut side, and so on every side. */
export const FLAT_BORDER = DIMS.margin - DIMS.gap / 2 - DIMS.bevelOuter;
/** How far in from the solid's own edge the flat of a face stops. */
export const EDGE_ROUND = LOOK.edgeRoundMm * MM;
/** Sticker margin from the ideal edge of the solid: the rounded part, then the same flat border. */
export const RIM_MARGIN = EDGE_ROUND + FLAT_BORDER;

export const SPHERE_SEGMENTS = 128;

/** The turn angle between two adjacent face normals: 180° minus the dihedral angle. */
const TURN = Math.acos(1 / Math.sqrt(5));

/** The solid's rounded edges and vertices as planes (three facets per edge's arc, one per vertex). */
const ROUNDING: readonly Plane[] = (() => {
  const radius = EDGE_ROUND / (Math.tan(TURN / 2) - Math.tan(TURN / 8));
  const out: Plane[] = [];
  const cosT = Math.cos(TURN);
  for (let i = 0; i < FACE_COUNT; i++) {
    for (let j = i + 1; j < FACE_COUNT; j++) {
      if (!adjacent(i, j)) continue;
      const [ni, nj] = [FACES[i].n, FACES[j].n];
      const q = scale(add(ni, nj), (1 - radius) / (1 + cosT));
      for (const k of [1, 2, 3]) {
        const theta = (k * TURN) / 4;
        const n = normalize(add(scale(ni, Math.sin(TURN - theta)), scale(nj, Math.sin(theta))));
        out.push(halfSpace(n, dot(n, q) + radius));
      }
    }
  }
  for (let a = 0; a < FACE_COUNT; a++) {
    for (let b = a + 1; b < FACE_COUNT; b++) {
      for (let c = b + 1; c < FACE_COUNT; c++) {
        if (!(adjacent(a, b) && adjacent(b, c) && adjacent(a, c))) continue;
        const sum = add(add(FACES[a].n, FACES[b].n), FACES[c].n);
        const v = normalize(sum);
        const q = scale(sum, (1 - radius) / (1 + 2 * cosT));
        out.push(halfSpace(v, dot(v, q) + radius));
      }
    }
  }
  return out;
})();

/** Is the plane one of the solid's twelve faces? */
const isOuter = (p: Plane): boolean =>
  Math.abs(p.d - 1) < 1e-9 && FACES.some((f) => Math.abs(dot(f.n, p.n) - 1) < 1e-9);

/** The piece's cell with its cut faces moved half the gap in and the solid's edges rounded off. */
function roundedCell(piece: Pick<Piece, 'poly'>): { cell: ConvexPolyhedron; cuts: Plane[] } {
  const planes = piece.poly.faces.map((f) => (isOuter(f.plane) ? f.plane : insetPlane(f.plane, DIMS.gap / 2)));
  const cuts = planes.filter((p) => !isOuter(p));
  const sharp = polyhedronFromPlanes(planes, 1e-12) ?? piece.poly;
  const touching = ROUNDING.filter((r) => sharp.vertices.some((v) => signedDistance(r, v) > 1e-9));
  const cell = touching.length ? (polyhedronFromPlanes([...planes, ...touching], 1e-12) ?? sharp) : sharp;
  return { cell, cuts };
}

/**
 * The points whose hull is the bevelled cell: every face of the rounded cell is inset within its own
 * plane, and an outer face gets a second ring just below the surface.
 */
export function bevelPoints(piece: Pick<Piece, 'poly'>): Vec3[] {
  const { cell, cuts } = roundedCell(piece);
  const onCut = (a: Vec3, b: Vec3) =>
    cuts.some((c) => Math.abs(signedDistance(c, a)) < 1e-6 && Math.abs(signedDistance(c, b)) < 1e-6);
  const points: Vec3[] = [];
  const ring = (poly: readonly Vec3[], normal: Vec3, inset: (a: Vec3, b: Vec3) => number) => {
    const basis = planeBasis(poly[0], normal);
    const flat = poly.map((p) => to2D(basis, p));
    const side = (i: number) => inset(poly[i], poly[(i + 1) % poly.length]);
    const inner = insetConvexBy(flat, side) ?? insetConvexBy(flat, (i) => side(i) / 4) ?? flat;
    for (const p of inner) points.push(to3D(basis, p));
  };
  for (const face of cell.faces) {
    const poly = face.verts.map((i) => cell.vertices[i]);
    const n = face.plane.n;
    if (!isOuter(face.plane)) {
      ring(poly, n, () => DIMS.bevelInner);
      continue;
    }
    ring(poly, n, (a, b) => (onCut(a, b) ? DIMS.bevelOuter : 0));
    const depth = 0.29 * DIMS.bevelOuter;
    const slice = slicePolyhedron(cell, { n, d: face.plane.d - depth });
    if (slice) ring(slice, n, (a, b) => (onCut(a, b) ? depth : 0));
  }
  return points;
}

type Keep = <T extends { delete(): void }>(m: T) => T;

/** The thin slabs |n·x ∓ at| < halfWidth about all six axes, whose traces on the wall are the grooves. */
function grooveSlabs(wasm: ManifoldToplevel, keep: Keep): Manifold[] {
  const { Manifold } = wasm;
  const parts: Manifold[] = [];
  for (let a = 0; a < 6; a++) {
    const n = FACES[a].n;
    const u = normalize(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
    const w = cross(n, u);
    for (const at of GROOVE.at) {
      for (const d of [at, -at]) {
        const box = keep(Manifold.cube([2.4, 2.4, 2 * GROOVE.halfWidth], true));
        parts.push(keep(box.transform([...u, 0, ...w, 0, ...n, 0, d * n[0], d * n[1], d * n[2], 1])));
      }
    }
  }
  return parts;
}

/**
 * What the hollow takes away: the ball every piece ends at and the ring grooves in its wall. The
 * grooves are cut slab by slab from (hull ∩ a slightly larger ball), so every boolean stays the size of
 * one piece: cutting the slabs into one ball first, or joining them, is slow.
 */
function hollower(wasm: ManifoldToplevel, keep: Keep): (hull: Manifold) => Manifold {
  const { Manifold } = wasm;
  const ball = keep(Manifold.sphere(HOLLOW, SPHERE_SEGMENTS));
  const outer = keep(Manifold.sphere(HOLLOW + GROOVE.depth, SPHERE_SEGMENTS));
  const slabs = grooveSlabs(wasm, keep);
  return (hull) => {
    const core = keep(hull.intersect(outer));
    let solid = keep(hull.subtract(ball));
    for (const slab of slabs) {
      const groove = keep(core.intersect(slab));
      if (!groove.isEmpty()) solid = keep(solid.subtract(groove));
    }
    // booleans along coincident surfaces can leave specks of no volume behind
    const parts = solid.decompose().map(keep);
    return parts.length === 1 ? solid : parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
  };
}

/** The corners of a pentagon of the given inradius on face f, turned like the centre piece's outline. */
function pentagon(piece: Piece, inradius: number): Vec3[] {
  const n = FACES[piece.stickers[0].face].n;
  const poly = piece.stickers[0].polygon;
  // Distance from the face's middle to a side of the centre piece.
  const mid = scale(add(poly[0], poly[1]), 0.5);
  const own = Math.hypot(...sub(mid, n));
  return poly.map((p) => add(n, scale(sub(p, n), inradius / own)));
}

/** The counterbore and the funnel of the hole through a centre piece. */
function holeSolid(wasm: ManifoldToplevel, piece: Piece, keep: Keep): Manifold {
  const { Manifold } = wasm;
  const n = FACES[piece.stickers[0].face].n;
  const funnel = keep(Manifold.hull([[0, 0, 0], ...pentagon(piece, HOLE).map((p) => scale(p, 1.1) as [number, number, number])]));
  const seat = pentagon(piece, SEAT.inradius);
  const at = (p: Vec3, t: number) => add(p, scale(n, t - 1)) as [number, number, number];
  const bore = keep(Manifold.hull([...seat.map((p) => at(p, 1 - DIMS.seatDepth)), ...seat.map((p) => at(p, 1.1))]));
  return keep(funnel.add(bore));
}

/** Small posts on the ledge of the counterbore, one at each corner, as at the real hole's mouth. */
function posts(wasm: ManifoldToplevel, piece: Piece, keep: Keep): Manifold {
  const { Manifold } = wasm;
  const n = FACES[piece.stickers[0].face].n;
  const r = 0.55 * MM;
  const u = normalize(sub(piece.stickers[0].polygon[0], n));
  const w = cross(n, u);
  const parts = pentagon(piece, SEAT.inradius - 1.1 * MM).map((p) => {
    const ring: [number, number, number][] = [];
    for (const t of [1 - DIMS.seatDepth - 0.002, 1 - DIMS.cap - 0.2 * MM]) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ring.push(add(add(p, scale(n, t - 1)), add(scale(u, r * Math.cos(a)), scale(w, r * Math.sin(a)))) as [number, number, number]);
      }
    }
    return keep(Manifold.hull(ring));
  });
  // each post stands on the ledge: a thin web ties it to the counterbore's wall, so the piece stays one solid
  const webs = pentagon(piece, SEAT.inradius + 0.3 * MM).map((out, i) => {
    const inner = pentagon(piece, SEAT.inradius - 1.1 * MM)[i];
    const across = scale(normalize(cross(n, sub(out, inner))), 0.3 * MM);
    const pts: [number, number, number][] = [];
    for (const t of [1 - DIMS.seatDepth - 0.3 * MM, 1 - DIMS.seatDepth + 0.3 * MM]) {
      for (const p of [inner, out]) {
        for (const s of [1, -1]) pts.push(add(add(p, scale(n, t - 1)), scale(across, s)) as [number, number, number]);
      }
    }
    return keep(Manifold.hull(pts));
  });
  return keep(Manifold.union([...parts, ...webs]));
}

export interface PieceSolids {
  /** The piece as it is in the void puzzle. */
  readonly body: Manifold;
  /** A centre piece's cap, else null. */
  readonly cap: Manifold | null;
}

/**
 * The solids of the given pieces (the app asks for one of each kind and turns copies of it into place).
 * The caller deletes them.
 */
export function pieceSolids(wasm: ManifoldToplevel, pieces: readonly Piece[]): PieceSolids[] {
  const { Manifold } = wasm;
  return scoped((keep) => {
    const hollowed = hollower(wasm, keep);
    return pieces.map((piece): PieceSolids => {
      const hull = keep(Manifold.hull(bevelPoints(piece) as [number, number, number][]));
      const solid = hollowed(hull);
      if (piece.kind !== 'centre') return { body: solid.translate([0, 0, 0]), cap: null };
      const n = FACES[piece.stickers[0].face].n;
      const top = 1 - DIMS.cap;
      const hole = holeSolid(wasm, piece, keep);
      const frame = keep(keep(solid.subtract(hole)).trimByPlane([-n[0], -n[1], -n[2]], -top));
      const body = frame.add(posts(wasm, piece, keep));
      return { body, cap: solid.trimByPlane([n[0], n[1], n[2]], top + 1e-4) };
    });
  });
}
