/**
 * Optional rounding of a solid's outer edges and points (`OctaSpec.roundMm`): the shape swept by a ball of that
 * radius rolled about inside. Each face keeps a flat part that ends where the round begins, so a sticker inset
 * from the drawn face is centred on the flat one sees. The solid's faces must all lie at one distance.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, insetPlane, samePlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, dot, normalize, scale } from '../../puzzle/vec';
import { insetConvexBy, planeBasis, to2D, to3D } from '../../render/polygon2d';
import { LOOK } from '../config';
import type { OctaModel } from '../pieces';

/** Facets across the round of an edge, and steps of the grid of normals over a point. */
const EDGE_STEPS = 6;
const POINT_STEPS = 5;

const cache = new WeakMap<OctaModel, readonly Plane[]>();

/**
 * The round as half-spaces. They are chords of the ball's surface, not tangents, so that the first facet of an
 * edge starts exactly where the flat face ends.
 */
export function roundingPlanes(model: OctaModel): readonly Plane[] {
  const known = cache.get(model);
  if (known) return known;
  const r = model.spec.roundMm! * model.mm;
  const faces = model.faces;
  const solid = polyhedronFromPlanes(faces, 1e-12)!;
  const inner = solid.vertices.map((v) => scale(v, 1 - r / faces[0].d));
  /** The faces (by number) that meet at each corner of the solid. */
  const at = solid.vertices.map((v) => faces.flatMap((f, i) => (Math.abs(signedDistance(f, v)) < 1e-6 ? [i] : [])));
  const step = (i: number, j: number) => Math.acos(dot(faces[i].n, faces[j].n)) / EDGE_STEPS;
  const out: Plane[] = [];
  const push = (n: Vec3, half: number) => {
    const plane = { n, d: Math.max(...inner.map((v) => dot(n, v))) + r * Math.cos(half) };
    if (!out.some((p) => samePlane(p, plane, 1e-6))) out.push(plane);
  };
  faces.forEach((a, i) => {
    faces.forEach((b, j) => {
      // Two faces share an edge when two corners lie on both.
      if (j <= i || at.filter((c) => c.includes(i) && c.includes(j)).length < 2) return;
      const turn = step(i, j) * EDGE_STEPS;
      for (let k = 0; k < EDGE_STEPS; k++) {
        const t = (k + 0.5) * step(i, j);
        push(normalize(add(scale(a.n, Math.sin(turn - t)), scale(b.n, Math.sin(t)))), step(i, j) / 2);
      }
    });
  });
  for (const around of at) {
    const axis = normalize(around.reduce<Vec3>((s, i) => add(s, faces[i].n), [0, 0, 0]));
    const half = Math.min(...around.flatMap((i) => around.map((j) => (i < j ? step(i, j) : Infinity)))) / 2;
    around.forEach((i) => {
      around.forEach((j) => {
        if (j <= i || at.filter((c) => c.includes(i) && c.includes(j)).length < 2) return;
        for (let k = 0; k <= POINT_STEPS; k++) {
          for (let l = 0; k + l <= POINT_STEPS; l++) {
            const n = normalize(add(add(scale(faces[i].n, k), scale(faces[j].n, l)), scale(axis, POINT_STEPS - k - l)));
            // A facet nearer a face than half a step would cut into its flat part.
            if (around.every((f) => Math.acos(Math.min(1, dot(n, faces[f].n))) >= half - 1e-9)) push(n, half);
          }
        }
      });
    });
  }
  cache.set(model, out);
  return out;
}

/** A piece's cell with the round taken off it, or the same round `depth` further in. */
export function roundCell(model: OctaModel, cell: ConvexPolyhedron, depth = 0): ConvexPolyhedron {
  const touching = roundingPlanes(model).map((p) => (depth ? insetPlane(p, depth) : p)).filter((r) => cell.vertices.some((v) => signedDistance(r, v) > 1e-9));
  return touching.length ? (polyhedronFromPlanes([...cell.planes, ...touching], 1e-12) ?? cell) : cell;
}

/**
 * The drawn mesh of a rounded piece: bevels only where it meets a cut, so that the round stays whole. The flat
 * of an outer face is drawn in on its sides along cuts, the cut faces on every side.
 */
export function roundedBody(model: OctaModel, body: ConvexPolyhedron): THREE.BufferGeometry {
  const round = roundingPlanes(model);
  const outer = (p: Plane) => model.faces.some((f) => samePlane(f, p, 1e-6));
  const cuts = body.faces.map((f) => f.plane).filter((p) => !outer(p) && !round.some((q) => samePlane(q, p, 1e-6)));
  const onCut = (a: Vec3, b: Vec3) => cuts.some((c) => Math.abs(signedDistance(c, a)) < 1e-6 && Math.abs(signedDistance(c, b)) < 1e-6);
  const points: THREE.Vector3[] = [];
  for (const f of body.faces) {
    const isOuter = outer(f.plane);
    if (!isOuter && !cuts.includes(f.plane)) continue;
    const corners = f.verts.map((v) => body.vertices[v]);
    const b = planeBasis(corners[0], f.plane.n);
    const ring = corners.map((v) => to2D(b, v));
    const bevel = (isOuter ? LOOK.bevelOuterMm : LOOK.bevelCutMm) * model.mm;
    const side = (i: number) => (!isOuter || onCut(corners[i], corners[(i + 1) % corners.length]) ? bevel : 0);
    const drawn = insetConvexBy(ring, side) ?? insetConvexBy(ring, (i) => side(i) / 4) ?? ring;
    for (const p of drawn) points.push(new THREE.Vector3(...to3D(b, p)));
  }
  // The corners of the round itself, clear of the bevels.
  const clear = LOOK.bevelOuterMm * model.mm;
  for (const v of body.vertices) if (cuts.every((c) => signedDistance(c, v) < -clear)) points.push(new THREE.Vector3(...v));
  return new ConvexGeometry(points);
}
