import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { insetPlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, scale } from '../../puzzle/vec';
import { type P2, insetConvex, planeBasis, roundConvex, signedArea, to2D, to3D } from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { LOOK, MM } from '../config';
import type { DuoPiece, DuoSticker } from '../pieces';

export interface PieceMeshSpec {
  readonly bodyGeo: THREE.BufferGeometry;
  /** The unshrunk solid, for picking. */
  readonly pickGeo: THREE.BufferGeometry;
  /** One entry per sticker of the piece; null where the face is too small to carry one. */
  readonly stickerGeos: readonly (THREE.BufferGeometry | null)[];
}

/** The piece shrunk by half the gap on every cut face (the cube's own faces stay flush). */
export function shrunkPiece(poly: ConvexPolyhedron): ConvexPolyhedron {
  const gapHalf = (LOOK.gapMm / 2) * MM;
  const planes = poly.faces.map((f) => (Math.abs(f.plane.d - 1) < 1e-5 ? f.plane : insetPlane(f.plane, gapHalf)));
  return polyhedronFromPlanes(planes, 1e-9) ?? poly;
}

export function solidGeometry(poly: ConvexPolyhedron): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const v of poly.vertices) positions.push(v[0], v[1], v[2]);
  for (const f of poly.faces) {
    for (let k = 1; k + 1 < f.verts.length; k++) indices.push(f.verts[0], f.verts[k], f.verts[k + 1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Black plastic body with chamfered edges: the hull of every face pulled in within its own plane. */
function bodyGeometry(shrunk: ConvexPolyhedron): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const f of shrunk.faces) {
    const bevel = (Math.abs(f.plane.d - 1) < 1e-5 ? LOOK.bevelOuterMm : LOOK.bevelCutMm) * MM;
    const b = planeBasis(shrunk.vertices[f.verts[0]], f.plane.n);
    const poly = f.verts.map((i) => to2D(b, shrunk.vertices[i]));
    let ring: P2[] | null = null;
    for (const factor of [1, 0.5, 0.25, 0.1]) {
      ring = insetConvex(poly, bevel * factor);
      if (ring) break;
    }
    for (const p of ring ?? poly) pts.push(new THREE.Vector3(...to3D(b, p, 0)));
  }
  const geo = new ConvexGeometry(pts);
  geo.computeBoundingSphere();
  return geo;
}

/** Inset a convex CCW polygon with its own distance per edge `i -> i+1`. */
function insetWeighted(poly: readonly P2[], insets: readonly number[]): P2[] | null {
  let out: P2[] = poly.slice();
  for (let i = 0; i < poly.length && out.length >= 3; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-12) continue;
    const n: P2 = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const q: P2 = [a[0] + n[0] * insets[i], a[1] + n[1] * insets[i]];
    const side = (p: P2) => n[0] * (p[0] - q[0]) + n[1] * (p[1] - q[1]);
    const clipped: P2[] = [];
    for (let k = 0; k < out.length; k++) {
      const s = out[k];
      const t = out[(k + 1) % out.length];
      const ds = side(s);
      const dt = side(t);
      if (ds >= 0) clipped.push(s);
      if (ds >= 0 !== dt >= 0) {
        const u = ds / (ds - dt);
        clipped.push([s[0] + (t[0] - s[0]) * u, s[1] + (t[1] - s[1]) * u]);
      }
    }
    out = clipped;
  }
  return out.length >= 3 && signedArea(out) > 1e-10 ? out : null;
}

/** Wider black margin along the cube's own edges than along the cuts, as on the real stickers. */
function marginFor(a: Vec3, b: Vec3): number {
  const mid = scale(add(a, b), 0.5);
  const onRim = mid.filter((c) => Math.abs(Math.abs(c) - 1) < 1e-4).length >= 2;
  return (onRim ? LOOK.stickerOuterMarginMm : LOOK.stickerCutMarginMm) * MM;
}

/** Sticker outline in its face plane: the face polygon inset by the margins, corners rounded. */
export function stickerOutline(sticker: DuoSticker): { basis: ReturnType<typeof planeBasis>; outline: P2[] } | null {
  const basis = planeBasis(sticker.verts[0], sticker.normal);
  const poly = sticker.verts.map((v) => to2D(basis, v));
  const margins = sticker.verts.map((v, i) => marginFor(v, sticker.verts[(i + 1) % sticker.verts.length]));
  for (const factor of [1, 0.6, 0.3, 0]) {
    const r = LOOK.stickerCornerMm * MM * factor;
    const inset = insetWeighted(
      poly,
      margins.map((m) => m + r),
    );
    if (inset) return { basis, outline: r > 1e-6 ? roundConvex(inset, r, 4) : inset };
  }
  // Slivers narrower than their margins carry no sticker, as on the real puzzle.
  return null;
}

/** Sticker outlines of a piece in cube coordinates (used by the layover and by tests). */
export function stickerWorldPolygons(piece: DuoPiece): Vec3[][] {
  return piece.stickers.map((s) => {
    const o = stickerOutline(s);
    return o ? o.outline.map((p) => to3D(o.basis, p, LOOK.stickerLiftMm * MM)) : [];
  });
}

export function buildPieceMeshSpecs(pieces: readonly DuoPiece[]): PieceMeshSpec[] {
  return pieces.map((piece) => ({
    bodyGeo: bodyGeometry(shrunkPiece(piece.poly)),
    pickGeo: solidGeometry(piece.poly),
    stickerGeos: piece.stickers.map((s) => {
      const o = stickerOutline(s);
      return o ? buildVinylStickerGeometry(o.basis, o.outline, LOOK.stickerLiftMm * MM) : null;
    }),
  }));
}
