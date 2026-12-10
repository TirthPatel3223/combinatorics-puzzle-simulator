import type { Manifold, ManifoldToplevel, Mesh as ManifoldMesh } from 'manifold-3d';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, insetPlane, samePlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, dot, length, scale, sub } from '../../puzzle/vec';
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
import { type PieceSticker, type QuantumPiece } from '../pieces';

export interface PieceMeshSpecs {
  readonly shrunkAtoms: readonly ConvexPolyhedron[];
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

export function insetConvexWeighted(poly: readonly P2[], insets: readonly number[]): P2[] | null {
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

/** Check whether plane `pl` separates two sub-atoms belonging to the same piece (so it is an internal seam, NOT an exterior gap). */
function isInternalSharedPlane(pl: Plane, atomIdx: number, allAtoms: readonly ConvexPolyhedron[]): boolean {
  const opp: Plane = { n: [-pl.n[0], -pl.n[1], -pl.n[2]], d: -pl.d };
  for (let j = 0; j < allAtoms.length; j++) {
    if (j === atomIdx) continue;
    for (const f of allAtoms[j].faces) {
      if (samePlane(f.plane, opp, 1e-5)) return true;
    }
  }
  return false;
}

/**
 * Inset cut planes shared with OTHER pieces by `gapMm / 2`, while keeping cube bounds (`d = 1`)
 * and internal intra-piece seams (`between atoms of the same piece`) flush.
 */
export function buildShrunkAtoms(piece: QuantumPiece): ConvexPolyhedron[] {
  const gapHalf = (LOOK.gapMm / 2) * MM;
  const out: ConvexPolyhedron[] = [];
  for (let i = 0; i < piece.atoms.length; i++) {
    const atom = piece.atoms[i];
    const facePlanes = atom.faces.map((f) => f.plane);
    const shrunkPlanes = facePlanes.map((pl) => {
      if (Math.abs(pl.d - 1) < 1e-5) return pl;
      if (piece.atoms.length > 1 && isInternalSharedPlane(pl, i, piece.atoms)) {
        // Overlap internal intra-piece seams slightly so CSG union merges cleanly with zero tangent gaps.
        return insetPlane(pl, -1.5e-4);
      }
      return insetPlane(pl, gapHalf);
    });
    out.push(polyhedronFromPlanes(shrunkPlanes, 1e-9) ?? atom);
  }
  return out;
}

export function polyhedronToManifoldMesh(
  poly: ConvexPolyhedron,
  mod: ManifoldToplevel,
): ManifoldMesh {
  const vertProperties = new Float32Array(poly.vertices.length * 3);
  for (let i = 0; i < poly.vertices.length; i++) {
    vertProperties[i * 3] = poly.vertices[i][0];
    vertProperties[i * 3 + 1] = poly.vertices[i][1];
    vertProperties[i * 3 + 2] = poly.vertices[i][2];
  }
  const triIndices: number[] = [];
  for (const f of poly.faces) {
    const i0 = f.verts[0];
    for (let k = 1; k + 1 < f.verts.length; k++) {
      triIndices.push(i0, f.verts[k], f.verts[k + 1]);
    }
  }
  return new mod.Mesh({
    numProp: 3,
    vertProperties,
    triVerts: new Uint32Array(triIndices),
  });
}

function mergeConvexGeometries(geos: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.getAttribute('position').count;
    totalIdx += g.getIndex() ? g.getIndex()!.count : g.getAttribute('position').count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const n = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
    pos.set(p.array as Float32Array, vOff * 3);
    if (n) norm.set(n.array as Float32Array, vOff * 3);
    const gi = g.getIndex();
    if (gi) {
      for (let k = 0; k < gi.count; k++) idx[iOff + k] = gi.getX(k) + vOff;
      iOff += gi.count;
    } else {
      for (let k = 0; k < p.count; k++) idx[iOff + k] = k + vOff;
      iOff += p.count;
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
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

function edgeMidOnInternalAtomSeam(
  a: Vec3,
  b: Vec3,
  atomIdx: number,
  allAtoms: readonly ConvexPolyhedron[],
): boolean {
  const mid = scale(add(a, b), 0.5);
  for (let j = 0; j < allAtoms.length; j++) {
    if (j === atomIdx) continue;
    // If midpoint lies strictly on another atom of the SAME piece (both atoms share edge), skip bevel on that edge.
    let insideOther = true;
    let maxSd = -Infinity;
    for (const f of allAtoms[j].faces) {
      const sd = signedDistance(f.plane, mid);
      if (sd > 1e-4) {
        insideOther = false;
        break;
      }
      if (sd > maxSd) maxSd = sd;
    }
    if (insideOther && Math.abs(maxSd) < 1e-4) return true;
  }
  return false;
}

/** Build a convex in-plane chamfered plastic body strictly inside `shrunk`. */
export function buildBevelledAtomGeometry(
  shrunk: ConvexPolyhedron,
  atomIdx: number,
  allShrunk: readonly ConvexPolyhedron[],
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (const f of shrunk.faces) {
    // If this entire face lies on a shared intra-piece seam, keep it un-beveled so Manifold union stitches cleanly.
    if (allShrunk.length > 1 && isInternalSharedPlane(f.plane, atomIdx, allShrunk)) {
      for (const vi of f.verts) {
        const v = shrunk.vertices[vi];
        pts.push(new THREE.Vector3(v[0], v[1], v[2]));
      }
      continue;
    }

    const isOuter = Math.abs(f.plane.d - 1) < 1e-5;
    const targetBev = (isOuter ? LOOK.bevelOuterMm : LOOK.bevelCutMm) * MM;
    const origin = shrunk.vertices[f.verts[0]];
    const b = planeBasis(origin, f.plane.n);
    const poly2 = f.verts.map((vi) => to2D(b, shrunk.vertices[vi]));

    const perEdgeZero =
      allShrunk.length > 1
        ? f.verts.map((vi, idx) =>
            edgeMidOnInternalAtomSeam(
              shrunk.vertices[vi],
              shrunk.vertices[f.verts[(idx + 1) % f.verts.length]],
              atomIdx,
              allShrunk,
            ),
          )
        : null;

    let ring: P2[] | null = null;
    for (const factor of [1, 0.5, 0.25, 0.1]) {
      const bev = targetBev * factor;
      ring = perEdgeZero
        ? insetConvexWeighted(
            poly2,
            perEdgeZero.map((z) => (z ? 0 : bev)),
          )
        : insetConvex(poly2, bev);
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

function bufferGeoToManifold(geo: THREE.BufferGeometry, mod: ManifoldToplevel): Manifold {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const posAttr = nonIdx.getAttribute('position') as THREE.BufferAttribute;
  // Quantized vertex dedup so ConvexGeometry creates a valid closed Manifold mesh.
  const pts: number[] = [];
  const vertMap = new Map<string, number>();
  const triVerts = new Uint32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    let vi = vertMap.get(key);
    if (vi === undefined) {
      vi = pts.length / 3;
      pts.push(x, y, z);
      vertMap.set(key, vi);
    }
    triVerts[i] = vi;
  }
  if (nonIdx !== geo) nonIdx.dispose();
  const mesh = new mod.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(pts),
    triVerts,
  });
  mesh.merge();
  const man = mod.Manifold.ofMesh(mesh);
  return man;
}

function manifoldToBufferGeometry(man: Manifold): THREE.BufferGeometry {
  const mesh = man.getMesh();
  const pos = new Float32Array(mesh.vertProperties.length);
  pos.set(mesh.vertProperties);
  const idx = new Uint32Array(mesh.triVerts.length);
  idx.set(mesh.triVerts);
  const nonIdx = new THREE.BufferGeometry();
  nonIdx.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  nonIdx.setIndex(new THREE.BufferAttribute(idx, 1));
  // Split shared vertices per-face for crisp flat-shaded bevel normals.
  const crisp = nonIdx.toNonIndexed();
  nonIdx.dispose();
  crisp.computeVertexNormals();
  crisp.computeBoundingSphere();
  return crisp;
}

function stickerEdgeMargin(
  a: Vec3,
  b: Vec3,
  normal: Vec3,
  piece?: QuantumPiece,
): number {
  const mid = scale(add(a, b), 0.5);
  const gapHalf = LOOK.gapMm / 2;

  if (piece) {
    let bestPlane: Plane | null = null;
    let bestErr = 1e-3;
    for (const atom of piece.atoms) {
      for (const f of atom.faces) {
        if (dot(f.plane.n, normal) > 0.99) continue;
        const err = Math.abs(signedDistance(f.plane, mid));
        if (err < bestErr) {
          bestErr = err;
          bestPlane = f.plane;
        }
      }
    }
    if (bestPlane) {
      if (Math.abs(bestPlane.d - 1) < 1e-4) {
        return (LOOK.bevelOuterMm + LOOK.stickerFlatOuterMm) * MM;
      }
      const cosTheta = dot(bestPlane.n, normal);
      const sinTheta = Math.sqrt(Math.max(0.25, 1 - cosTheta * cosTheta));
      const cutGapOnFaceMm = gapHalf / sinTheta;
      return (cutGapOnFaceMm + LOOK.bevelOuterMm + LOOK.stickerFlatCutMm) * MM;
    }
  }

  let unitCoords = 0;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(Math.abs(mid[k]) - 1) < 1e-4) unitCoords++;
  }
  return (
    (unitCoords >= 2
      ? LOOK.bevelOuterMm + LOOK.stickerFlatOuterMm
      : gapHalf + LOOK.bevelOuterMm + LOOK.stickerFlatCutMm) * MM
  );
}

function roundedSticker2D(
  verts: readonly Vec3[],
  normal: Vec3,
  piece?: QuantumPiece,
): { b: PlaneBasis; rounded: P2[] } {
  const b = planeBasis(verts[0], normal);
  const poly2 = verts.map((v) => to2D(b, v));
  const margins = verts.map((v, i) =>
    stickerEdgeMargin(v, verts[(i + 1) % verts.length], normal, piece),
  );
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

export function buildStickerGeometry(
  sticker: PieceSticker,
  piece?: QuantumPiece,
): THREE.BufferGeometry {
  const { b, rounded } = roundedSticker2D(sticker.verts, sticker.normal, piece);
  return buildVinylStickerGeometry(b, rounded, LOOK.stickerLiftMm * MM);
}

export function buildStickerWorldPolygons(piece: QuantumPiece): Vec3[][] {
  return piece.stickers.map((st) => {
    const { b, rounded } = roundedSticker2D(st.verts, st.normal, piece);
    return rounded.map((p2) => to3D(b, p2, LOOK.stickerLiftMm * MM));
  });
}

export function buildAllPieceMeshSpecs(
  pieces: readonly QuantumPiece[],
  mod?: ManifoldToplevel,
): PieceMeshSpecs[] {
  return pieces.map((piece) => {
    const shrunkAtoms = buildShrunkAtoms(piece);
    const bevelledSubs = shrunkAtoms.map((sa, idx) =>
      buildBevelledAtomGeometry(sa, idx, shrunkAtoms),
    );

    let bodyGeo: THREE.BufferGeometry;
    if (bevelledSubs.length === 1) {
      bodyGeo = bevelledSubs[0];
    } else if (mod) {
      const mans = bevelledSubs.map((g) => {
        const m = bufferGeoToManifold(g, mod);
        g.dispose();
        return m;
      });
      const unioned = mod.Manifold.union(mans);
      for (const m of mans) m.delete();
      bodyGeo = manifoldToBufferGeometry(unioned);
      unioned.delete();
    } else {
      bodyGeo = mergeConvexGeometries(bevelledSubs);
    }

    const pickSubs = piece.atoms.map(polyhedronToBufferGeometry);
    const pickGeo = pickSubs.length === 1 ? pickSubs[0] : mergeConvexGeometries(pickSubs);
    const stickerGeos = piece.stickers.map((s) => buildStickerGeometry(s, piece));
    return { shrunkAtoms, bodyGeo, pickGeo, stickerGeos };
  });
}

export { length, sub };
