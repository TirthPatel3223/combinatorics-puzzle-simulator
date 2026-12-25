/**
 * Pieces of a stickerless puzzle: a pale core with a coloured plastic cap on every outer face. The cap goes
 * down the piece's own walls, its top edge is rounded over, and there is no border round it: between two
 * pieces there is only the gap. Where two caps of one piece meet, at an edge of the solid, they are mitred.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, insetPlane, samePlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { dot, length } from '../../puzzle/vec';
import { type P2, type PlaneBasis, insetConvex, planeBasis, roundConvex, to3D } from '../../render/polygon2d';
import type { OctaModel } from '../pieces';

export interface TileGeometry {
  readonly face: number;
  readonly geometry: THREE.BufferGeometry;
  /**
   * Brightness of the colour. 1 is the cap's top; its walls are darker, and so is the floor under it, which
   * reaches the piece's cut itself: seams and the little holes where they cross read dark, as on the puzzle.
   */
  readonly shade: number;
}

/** Share of its colour a wall and the floor of a cap keep (in linear light). */
const WALL_SHADE = 0.4;
const FLOOR_SHADE = 0.14;

/** The planes that bound the cap of one face of a piece: the piece itself, cut off at the mitres. */
function capPlanes(model: OctaModel, body: ConvexPolyhedron, face: number, others: readonly number[]): Plane[] {
  const f = model.faces[face];
  const mitres = others.map((g): Plane => {
    const o = model.faces[g];
    // The cap keeps what lies no deeper under its own face than under the other one.
    const n = [o.n[0] - f.n[0], o.n[1] - f.n[1], o.n[2] - f.n[2]] as const;
    const l = length(n);
    return { n: [n[0] / l, n[1] / l, n[2] / l], d: (o.d - f.d) / l };
  });
  return [...body.planes, ...mitres];
}

/** Part of a polygon with a x + b y <= c. */
function clip(ring: readonly P2[], a: number, b: number, c: number): P2[] {
  return ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const sp = a * p[0] + b * p[1] - c;
    const sq = a * q[0] + b * q[1] - c;
    const out: P2[] = sp <= 0 ? [p] : [];
    if (sp * sq < 0) out.push([p[0] + ((q[0] - p[0]) * sp) / (sp - sq), p[1] + ((q[1] - p[1]) * sp) / (sp - sq)]);
    return out;
  });
}

/** Cross-section of a convex body, given by its planes, `depth` under a face: a polygon in the face's frame. */
function section(planes: readonly Plane[], face: Plane, b: PlaneBasis, depth: number): P2[] {
  const at = face.d - depth;
  const origin = [face.n[0] * at, face.n[1] * at, face.n[2] * at] as const;
  const far = 10;
  let ring: P2[] = [[-far, -far], [far, -far], [far, far], [-far, far]];
  for (const p of planes) {
    const nu = dot(p.n, b.u);
    const nv = dot(p.n, b.w);
    const rest = p.d - dot(p.n, origin);
    const l = Math.hypot(nu, nv);
    if (l < 1e-9) continue;
    ring = clip(ring, nu / l, nv / l, rest / l);
    if (ring.length < 3) return [];
  }
  return ring;
}

/** The outline drawn in by `inset` with round corners; a narrow neck gets smaller corners. */
function rounded(ring: readonly P2[], inset: number, radius: number): P2[] | null {
  for (const part of [1, 0.6, 0.3, 0.1]) {
    const core = insetConvex(ring, inset + radius * part);
    if (core) return roundConvex(core, radius * part, 5);
  }
  return insetConvex(ring, inset);
}

export function capGeometries(model: OctaModel, atom: ConvexPolyhedron, body: ConvexPolyhedron, faces: readonly number[]): TileGeometry[] {
  const style = model.spec.stickerless!;
  const bevel = style.bevelMm * model.mm;
  const depth = style.depthMm * model.mm;
  const radius = model.spec.cornerMm * model.mm;
  return faces.flatMap((face) => {
    const f = model.faces[face];
    const planes = capPlanes(model, body, face, faces.filter((g) => g !== face));
    // Any point of the face plane does as origin of its frame: every depth uses the same two axes.
    const b = planeBasis([f.n[0] * f.d, f.n[1] * f.d, f.n[2] * f.d], f.n);
    const ringAt = (h: number, inset: number) => {
      const ring = section(planes, f, b, h);
      const out = ring.length >= 3 ? rounded(ring, inset, radius) : null;
      return out?.map((p) => new THREE.Vector3(...to3D(b, p)).addScaledVector(new THREE.Vector3(...f.n), -h)) ?? [];
    };
    // Quarter round over the top edge: at angle t the profile is in by r (1 - sin t) and down by r (1 - cos t).
    const over = [0, 30, 60, 90].map((deg) => ringAt(bevel * (1 - Math.cos((deg * Math.PI) / 180)), bevel * (1 - Math.sin((deg * Math.PI) / 180))));
    if (over[0].length < 3) return [];
    const top: TileGeometry = { face, shade: 1, geometry: new ConvexGeometry(over.flat()) };
    const bottom = ringAt(depth, 0);
    const walls = bottom.length >= 3 ? [{ face, shade: WALL_SHADE, geometry: new ConvexGeometry([...over[3], ...bottom]) }] : [];
    // A thin plate just over the plastic below, out to the uncut piece.
    const whole = capPlanes(model, atom, face, faces.filter((g) => g !== face));
    const plate = [0.8, 0.84].flatMap((part) =>
      section(whole, f, b, depth * part).map((p) => new THREE.Vector3(...to3D(b, p)).addScaledVector(new THREE.Vector3(...f.n), -depth * part)),
    );
    const floor = plate.length >= 6 ? [{ face, shade: FLOOR_SHADE, geometry: new ConvexGeometry(plate) }] : [];
    return [top, ...walls, ...floor];
  });
}

/**
 * The pale plastic under the caps: the piece with its walls a hair further in than the caps' and its outer
 * faces sunk most of the way to the caps' floor.
 */
export function corePolyhedron(model: OctaModel, body: ConvexPolyhedron): ConvexPolyhedron | null {
  const style = model.spec.stickerless!;
  const sink = 0.85 * style.depthMm * model.mm;
  const hair = 0.04 * model.mm;
  const planes = body.faces.map((f) => insetPlane(f.plane, model.faces.some((g) => samePlane(g, f.plane, 1e-6)) ? sink : hair));
  return polyhedronFromPlanes(planes, 1e-12);
}
