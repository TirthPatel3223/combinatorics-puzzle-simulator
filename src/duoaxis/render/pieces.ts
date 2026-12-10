import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { insetPlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, dot } from '../../puzzle/vec';
import { type P2, insetConvex, planeBasis, roundConvex, to2D, to3D } from '../../render/polygon2d';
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

/**
 * Sticker outline in its face plane: the face of the plastic piece (after the cut gap has been taken
 * off) pulled in by the same margin on every side, so the sticker sits centred with an even black
 * border, then its corners rounded.
 */
export function stickerOutline(
  shrunk: ConvexPolyhedron,
  sticker: DuoSticker,
): { basis: ReturnType<typeof planeBasis>; outline: P2[] } | null {
  const face = shrunk.faces.find((f) => dot(f.plane.n, sticker.normal) > 1 - 1e-6);
  if (!face) return null;
  const basis = planeBasis(shrunk.vertices[face.verts[0]], sticker.normal);
  const poly = face.verts.map((i) => to2D(basis, shrunk.vertices[i]));
  // On the narrowest pieces the corner radius gives way first; the margin never does.
  for (const factor of [1, 0.6, 0.3, 0]) {
    const r = LOOK.stickerCornerMm * MM * factor;
    const inset = insetConvex(poly, LOOK.stickerMarginMm * MM + r);
    if (inset) return { basis, outline: r > 1e-6 ? roundConvex(inset, r, 4) : inset };
  }
  // Slivers narrower than their margins carry no sticker, as on the real puzzle.
  return null;
}

/** Sticker outlines of a piece in cube coordinates (used by the layover and by tests). */
export function stickerWorldPolygons(piece: DuoPiece): Vec3[][] {
  const shrunk = shrunkPiece(piece.poly);
  return piece.stickers.map((s) => {
    const o = stickerOutline(shrunk, s);
    return o ? o.outline.map((p) => to3D(o.basis, p, LOOK.stickerLiftMm * MM)) : [];
  });
}

export function buildPieceMeshSpecs(pieces: readonly DuoPiece[]): PieceMeshSpec[] {
  return pieces.map((piece) => {
    const shrunk = shrunkPiece(piece.poly);
    return {
      bodyGeo: bodyGeometry(shrunk),
      pickGeo: solidGeometry(piece.poly),
      stickerGeos: piece.stickers.map((s) => {
        const o = stickerOutline(shrunk, s);
        return o ? buildVinylStickerGeometry(o.basis, o.outline, LOOK.stickerLiftMm * MM) : null;
      }),
    };
  });
}
