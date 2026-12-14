import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, insetPlane, samePlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, dot, scale } from '../../puzzle/vec';
import {
  type P2,
  type PlaneBasis,
  insetConvex,
  planeBasis,
  roundConvex,
  signedArea,
  to2D,
  to3D,
} from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { LOOK, MM } from '../config';
import { PRISM_BOUNDS } from '../geometry';
import type { HexPiece, HexSticker } from '../pieces';

export interface PieceMeshSpecs {
  readonly shrunk: ConvexPolyhedron;
  readonly bodyGeo: THREE.BufferGeometry;
  readonly pickGeo: THREE.BufferGeometry;
  readonly stickerGeos: readonly (THREE.BufferGeometry | null)[];
}

const isOuterPlane = (pl: Plane): boolean => PRISM_BOUNDS.some((b) => samePlane(pl, b, 1e-5));

function clipHalfPlane2D(poly: readonly P2[], q: P2, nIn: P2): P2[] {
  const out: P2[] = [];
  const f = (p: P2) => nIn[0] * (p[0] - q[0]) + nIn[1] * (p[1] - q[1]);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function insetConvexWeighted(poly: readonly P2[], insets: readonly number[]): P2[] | null {
  let out: P2[] = poly.slice();
  for (let i = 0; i < poly.length && out.length >= 3; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-12) continue;
    const nIn: P2 = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const d = insets[i];
    out = clipHalfPlane2D(out, [a[0] + nIn[0] * d, a[1] + nIn[1] * d], nIn);
  }
  return out.length >= 3 && signedArea(out) > 1e-10 ? out : null;
}

/** The atom with its cut planes moved in by half the gap between pieces (outer planes stay put). */
export function buildShrunk(piece: HexPiece): ConvexPolyhedron {
  const gapHalf = (LOOK.gapMm / 2) * MM;
  const planes = piece.atom.faces.map((f) => (isOuterPlane(f.plane) ? f.plane : insetPlane(f.plane, gapHalf)));
  return polyhedronFromPlanes(planes, 1e-12) ?? piece.atom;
}

export function polyhedronToBufferGeometry(poly: ConvexPolyhedron): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const v of poly.vertices) positions.push(v[0], v[1], v[2]);
  for (const f of poly.faces) {
    const i0 = f.verts[0];
    for (let k = 1; k + 1 < f.verts.length; k++) indices.push(i0, f.verts[k], f.verts[k + 1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** A convex plastic body: every face inset within its own plane, so bevels never leave the piece. */
export function buildBevelledGeometry(shrunk: ConvexPolyhedron): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const f of shrunk.faces) {
    const targetBev = (isOuterPlane(f.plane) ? LOOK.bevelOuterMm : LOOK.bevelCutMm) * MM;
    const origin = shrunk.vertices[f.verts[0]];
    const b = planeBasis(origin, f.plane.n);
    const poly2 = f.verts.map((vi) => to2D(b, shrunk.vertices[vi]));
    let ring: P2[] | null = null;
    for (const factor of [1, 0.5, 0.25, 0.1]) {
      ring = insetConvex(poly2, targetBev * factor);
      if (ring) break;
    }
    if (ring) {
      for (const p2 of ring) {
        const p3 = to3D(b, p2, 0);
        pts.push(new THREE.Vector3(p3[0], p3[1], p3[2]));
      }
    } else {
      let sum: P2 = [0, 0];
      for (const p2 of poly2) sum = [sum[0] + p2[0], sum[1] + p2[1]];
      const c2: P2 = [sum[0] / poly2.length, sum[1] / poly2.length];
      const p3 = to3D(b, c2, 0);
      pts.push(new THREE.Vector3(p3[0], p3[1], p3[2]));
    }
  }
  const geo = new ConvexGeometry(pts);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function stickerEdgeMargin(a: Vec3, b: Vec3, normal: Vec3, piece: HexPiece): number {
  const mid = scale(add(a, b), 0.5);
  const gapHalf = LOOK.gapMm / 2;
  let best: Plane | null = null;
  let bestErr = 1e-3;
  for (const f of piece.atom.faces) {
    if (dot(f.plane.n, normal) > 0.99) continue;
    const err = Math.abs(signedDistance(f.plane, mid));
    if (err < bestErr) {
      bestErr = err;
      best = f.plane;
    }
  }
  if (best && isOuterPlane(best)) return (LOOK.bevelOuterMm + LOOK.stickerFlatOuterMm) * MM;
  const cosTheta = best ? dot(best.n, normal) : 0;
  const sinTheta = Math.sqrt(Math.max(0.25, 1 - cosTheta * cosTheta));
  return (gapHalf / sinTheta + LOOK.bevelOuterMm + LOOK.stickerFlatCutMm) * MM;
}

function roundedSticker2D(st: HexSticker, piece: HexPiece): { b: PlaneBasis; rounded: P2[] } {
  const verts = st.verts;
  const b = planeBasis(verts[0], st.normal);
  const poly2 = verts.map((v) => to2D(b, v));
  const margins = verts.map((v, i) => stickerEdgeMargin(v, verts[(i + 1) % verts.length], st.normal, piece));
  const baseRadius = LOOK.stickerCornerMm * MM;
  let rounded: P2[] | null = null;
  for (const rFactor of [1, 0.6, 0.3, 0]) {
    const r = baseRadius * rFactor;
    const inset = insetConvexWeighted(poly2, margins.map((m) => m + r));
    if (inset) {
      rounded = r > 1e-5 ? roundConvex(inset, r, 4) : inset;
      break;
    }
  }
  if (!rounded) rounded = insetConvexWeighted(poly2, margins.map((m) => m * 0.5)) ?? poly2;
  return { b, rounded };
}

export function buildStickerGeometry(st: HexSticker, piece: HexPiece): THREE.BufferGeometry | null {
  const { b, rounded } = roundedSticker2D(st, piece);
  if (rounded.length < 3) return null;
  return buildVinylStickerGeometry(b, rounded, LOOK.stickerLiftMm * MM);
}

export function buildStickerWorldPolygon(st: HexSticker, piece: HexPiece): Vec3[] {
  const { b, rounded } = roundedSticker2D(st, piece);
  return rounded.map((p2) => to3D(b, p2, LOOK.stickerLiftMm * MM));
}

export function buildAllPieceMeshSpecs(pieces: readonly HexPiece[]): PieceMeshSpecs[] {
  return pieces.map((piece) => {
    const shrunk = buildShrunk(piece);
    return {
      shrunk,
      bodyGeo: buildBevelledGeometry(shrunk),
      pickGeo: polyhedronToBufferGeometry(piece.atom),
      stickerGeos: piece.stickers.map((s) => buildStickerGeometry(s, piece)),
    };
  });
}
