import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, insetPlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, scale } from '../../puzzle/vec';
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
import { INSANITY_CORE, type InsanityPiece, type InsanitySticker } from '../pieces';

export interface InsanityMeshSpec {
  readonly shrunkPoly: ConvexPolyhedron;
  readonly bodyGeo: THREE.BufferGeometry;
  readonly pickGeo: THREE.BufferGeometry;
  readonly stickerGeos: readonly THREE.BufferGeometry[];
}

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

/** Inset internal cut planes by `gapMm / 2` while keeping cube exterior faces (`d = 1`) flush. */
export function buildShrunkPolyhedron(poly: ConvexPolyhedron): ConvexPolyhedron {
  const gapHalf = (LOOK.gapMm / 2) * MM;
  const shrunkPlanes: Plane[] = poly.planes.map((pl) =>
    Math.abs(pl.d - 1) < 1e-5 ? pl : insetPlane(pl, gapHalf),
  );
  return polyhedronFromPlanes(shrunkPlanes, 1e-9) ?? poly;
}

export function polyhedronToBufferGeometry(poly: ConvexPolyhedron): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const v of poly.vertices) positions.push(v[0], v[1], v[2]);
  for (const f of poly.faces) {
    const i0 = f.verts[0];
    for (let k = 1; k + 1 < f.verts.length; k++) {
      indices.push(i0, f.verts[k], f.verts[k + 1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function buildBevelledBodyGeometry(shrunk: ConvexPolyhedron): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const f of shrunk.faces) {
    const isOuter = Math.abs(f.plane.d - 1) < 1e-5;
    const targetBev = (isOuter ? LOOK.bevelOuterMm : LOOK.bevelCutMm) * MM;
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
      let sx = 0;
      let sy = 0;
      for (const p2 of poly2) {
        sx += p2[0];
        sy += p2[1];
      }
      const p3 = to3D(b, [sx / poly2.length, sy / poly2.length], 0);
      pts.push(new THREE.Vector3(p3[0], p3[1], p3[2]));
    }
  }

  const geo = new ConvexGeometry(pts);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Classify whether an exterior polygon edge lies on an outer cube ridge (`>= 2` coords = ±1) or cut line. */
function stickerEdgeMargin(a: Vec3, b: Vec3): number {
  const mid = scale(add(a, b), 0.5);
  let unitCoords = 0;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(Math.abs(mid[k]) - 1) < 1e-4) unitCoords++;
  }
  return (unitCoords >= 2 ? LOOK.stickerOuterMarginMm : LOOK.stickerCutMarginMm) * MM;
}

function roundedSticker2D(verts: readonly Vec3[], normal: Vec3): { b: PlaneBasis; rounded: P2[] } {
  const b = planeBasis(verts[0], normal);
  const poly2 = verts.map((v) => to2D(b, v));
  const margins = verts.map((v, i) => stickerEdgeMargin(v, verts[(i + 1) % verts.length]));
  const baseRadius = LOOK.stickerCornerMm * MM;

  let rounded: P2[] | null = null;
  for (const rFactor of [1, 0.6, 0.3, 0]) {
    const r = baseRadius * rFactor;
    const inset = insetConvexWeighted(
      poly2,
      margins.map((m) => m + r),
    );
    if (inset) {
      rounded = r > 1e-5 ? roundConvex(inset, r, 4) : inset;
      break;
    }
  }
  if (!rounded) {
    rounded =
      insetConvexWeighted(
        poly2,
        margins.map((m) => m * 0.5),
      ) ?? poly2;
  }
  return { b, rounded };
}

export function buildStickerGeometry(sticker: InsanitySticker): THREE.BufferGeometry {
  const { b, rounded } = roundedSticker2D(sticker.verts, sticker.normal);
  return buildVinylStickerGeometry(b, rounded, LOOK.stickerLiftMm * MM);
}

export function buildStickerWorldPolygons(piece: InsanityPiece): Vec3[][] {
  return piece.stickers.map((st) => {
    const { b, rounded } = roundedSticker2D(st.verts, st.normal);
    return rounded.map((p2) => to3D(b, p2, LOOK.stickerLiftMm * MM));
  });
}

export function buildAllPieceMeshSpecs(pieces: readonly InsanityPiece[]): InsanityMeshSpec[] {
  return pieces.map((piece) => {
    const shrunkPoly = buildShrunkPolyhedron(piece.poly);
    const bodyGeo = buildBevelledBodyGeometry(shrunkPoly);
    const pickGeo = polyhedronToBufferGeometry(piece.poly);
    const stickerGeos = piece.stickers.map((s) => buildStickerGeometry(s));
    return { shrunkPoly, bodyGeo, pickGeo, stickerGeos };
  });
}

/** Build the inset trigonal-bipyramid core geometry. */
export function buildCoreGeometry(): THREE.BufferGeometry {
  const delta = LOOK.coreInsetMm * MM;
  const planes = INSANITY_CORE.poly.planes.map((pl) => insetPlane(pl, delta));
  const shrunk = polyhedronFromPlanes(planes, 1e-9) ?? INSANITY_CORE.poly;
  return buildBevelledBodyGeometry(shrunk);
}
