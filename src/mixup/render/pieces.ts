import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { type ConvexPolyhedron } from '../../puzzle/polyhedron';
import { type Vec3, add, scale } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { crispCorner } from '../../render/crisp';
import { type P2, insetConvex, planeBasis, roundConvex, signedArea, to2D, to3D } from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import {
  BEVEL_CUT_MM,
  BEVEL_OUTER_MM,
  type FaceId,
  HALF_SIZE_MM,
  ICOSA_INSET_MM,
  STICKER_INSET_MM,
  STICKER_LIFT_MM,
} from '../config';
import { type OctaShape, isOctaOuter } from '../octaPieces';
import { type PieceDef } from '../pieces';

/** Half-cube radius in Three.js world units (matches Stage camera distance 9.4 @ FOV 30° and the [-1, 1]³ scale of the other cubes). */
export const SCENE_HALF_EXTENT = 1.0;
/** Scene units per millimetre (`1 mm` -> `SCENE_MM`). */
export const SCENE_MM = SCENE_HALF_EXTENT / HALF_SIZE_MM;

const BEVEL_OUTER_SCENE = BEVEL_OUTER_MM * SCENE_MM;
const BEVEL_CUT_SCENE = BEVEL_CUT_MM * SCENE_MM;
const STICKER_INSET_SCENE = STICKER_INSET_MM * SCENE_MM;
const STICKER_LIFT_SCENE = STICKER_LIFT_MM * SCENE_MM;
const WING_INSET_SCENE = 1.9 * SCENE_MM;

export interface StickerMeshSpec {
  readonly face: FaceId;
  readonly color?: number;
  readonly geometry: THREE.BufferGeometry;
}

export interface PieceMeshSpec {
  readonly pieceId: number;
  readonly bodyGeo: THREE.BufferGeometry;
  readonly pickGeo: THREE.BufferGeometry;
  readonly stickers: readonly StickerMeshSpec[];
}

function minCentroidEdgeDist(poly: readonly P2[]): number {
  let cx = 0;
  let cy = 0;
  for (const p of poly) {
    cx += p[0];
    cy += p[1];
  }
  cx /= poly.length;
  cy /= poly.length;

  let minDist = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) continue;
    // Signed distance from (cx, cy) to edge a->b (CCW polygon -> inward normal is (-dy, dx)/len)
    const d = (-(cx - a[0]) * dy + (cy - a[1]) * dx) / len;
    if (d < minDist) minDist = d;
  }
  return Math.max(0, minDist);
}

/**
 * Build a convex in-plane chamfered body strictly inside `poly` (scaled by `SCENE_HALF_EXTENT`),
 * preserving crisp flat faces and tight seams matching the physical WitEden plastic shells.
 */
export function buildBevelledBodyGeometry(
  poly: ConvexPolyhedron,
  bevelOuterScene = BEVEL_OUTER_SCENE,
  bevelCutScene = BEVEL_CUT_SCENE,
  octa?: OctaShape,
  outer: readonly Vec3[] = [],
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];

  for (const face of poly.faces) {
    if (face.verts.length < 3) continue;
    const vertsScene = face.verts.map((vi) => scale(poly.vertices[vi], SCENE_HALF_EXTENT));
    let avg: Vec3 = [0, 0, 0];
    for (const v of vertsScene) avg = add(avg, v);
    avg = scale(avg, 1 / vertsScene.length);

    const isOuter =
      (octa ? isOctaOuter(octa.solid, face.plane) : Math.abs(face.plane.d - 1) < 1e-4) ||
      outer.some((m) => m[0] * face.plane.n[0] + m[1] * face.plane.n[1] + m[2] * face.plane.n[2] > 1 - 1e-6);
    const b = planeBasis(avg, face.plane.n);
    const poly2: P2[] = vertsScene.map((v) => to2D(b, v));
    const inr = minCentroidEdgeDist(poly2);
    const targetBev = Math.min(isOuter ? bevelOuterScene : bevelCutScene, inr * 0.16);

    let ring: P2[] | null = null;
    if (targetBev > 1e-6) {
      for (const factor of [1, 0.5, 0.25, 0.1]) {
        const inset = insetConvex(poly2, targetBev * factor);
        if (inset && signedArea(inset) > 1e-9) {
          ring = inset;
          break;
        }
      }
    }

    if (ring) {
      for (const p2 of ring) {
        const p3 = to3D(b, p2, 0);
        pts.push(new THREE.Vector3(p3[0], p3[1], p3[2]));
      }
    } else {
      const p3 = to3D(b, [0, 0], 0);
      pts.push(new THREE.Vector3(p3[0], p3[1], p3[2]));
    }
  }

  const geo = new ConvexGeometry(pts);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Outer faces that are not on the cube, known by their stickers. */
const coloredFaces = (piece: PieceDef): readonly Vec3[] => piece.stickers.flatMap((s) => (s.color === undefined ? [] : [s.normal]));

function geometryToManifold(
  wasm: ManifoldToplevel,
  geo: THREE.BufferGeometry,
  keep: <M extends { delete(): void }>(m: M) => M,
): Manifold {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const vertMap = new Map<string, number>();
  const vertProps: number[] = [];
  const triVerts: number[] = [];

  const getVertIdx = (vi: number): number => {
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const id = vertProps.length / 3;
    vertProps.push(x, y, z);
    vertMap.set(key, id);
    return id;
  };

  for (let t = 0; t < triCount; t++) {
    const a = getVertIdx(idx ? idx.getX(t * 3) : t * 3);
    const b = getVertIdx(idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    const c = getVertIdx(idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    if (a !== b && b !== c && c !== a) {
      triVerts.push(a, b, c);
    }
  }

  const mesh = new wasm.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vertProps),
    triVerts: new Uint32Array(triVerts),
  });
  mesh.merge();
  return keep(new wasm.Manifold(mesh));
}

function manifoldToBufferGeometry(m: Manifold): THREE.BufferGeometry {
  const mesh = m.getMesh();
  const positions = new Float32Array(mesh.numVert * 3);
  for (let i = 0; i < mesh.numVert; i++) {
    positions[i * 3] = mesh.vertProperties[i * mesh.numProp];
    positions[i * 3 + 1] = mesh.vertProperties[i * mesh.numProp + 1];
    positions[i * 3 + 2] = mesh.vertProperties[i * mesh.numProp + 2];
  }
  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  raw.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
  const creased = toCreasedNormals(raw, Math.PI / 6);
  raw.dispose();
  creased.computeBoundingSphere();
  return creased;
}

/** Build an un-beveled convex hull over `poly` (scaled to scene units) for crisp picking & solid intersection. */
export function buildConvexPickGeometry(poly: ConvexPolyhedron): THREE.BufferGeometry {
  const pts = poly.vertices.map(
    (v) =>
      new THREE.Vector3(
        v[0] * SCENE_HALF_EXTENT,
        v[1] * SCENE_HALF_EXTENT,
        v[2] * SCENE_HALF_EXTENT,
      ),
  );
  return new ConvexGeometry(pts);
}

function buildStickerSpecs(piece: PieceDef, octa?: OctaShape): StickerMeshSpec[] {
  const poly = piece.solidPoly;
  const out: StickerMeshSpec[] = [];

  for (const s of piece.stickers) {
    // Match outward face with same normal direction
    let bestFace = poly.faces[0];
    let bestDot = -Infinity;
    for (const f of poly.faces) {
      if (octa && Math.abs(f.plane.d - s.planeOffset) > 1e-5) continue;
      const d =
        f.plane.n[0] * s.normal[0] +
        f.plane.n[1] * s.normal[1] +
        f.plane.n[2] * s.normal[2];
      if (d > bestDot) {
        bestDot = d;
        bestFace = f;
      }
    }
    if (!bestFace || bestDot < 0.99) continue;

    const vertsScene = bestFace.verts.map((vi) => scale(poly.vertices[vi], SCENE_HALF_EXTENT));
    let avg: Vec3 = [0, 0, 0];
    for (const v of vertsScene) avg = add(avg, v);
    avg = scale(avg, 1 / vertsScene.length);

    const b = planeBasis(avg, bestFace.plane.n);
    const raw2: P2[] = vertsScene.map((v) => to2D(b, v));
    const inr = minCentroidEdgeDist(raw2);

    // Clamp inset + corner rounding proportionally so ultra-narrow 30° Mixup strips keep crisp stickers.
    // The Son-Mum V2 wing triangles carry about 1.9 mm of plastic round them in the photos (measured on the rectified face).
    const inset =
      octa
        ? Math.min((octa.borderMm - 0.12) * SCENE_MM, inr * 0.5)
        : piece.kind === 'sm-wing'
        ? Math.min(WING_INSET_SCENE, inr * 0.6)
        : piece.stickerInsetMm !== undefined
          ? piece.stickerInsetMm * SCENE_MM
          : s.color !== undefined
            ? ICOSA_INSET_MM * SCENE_MM
            : Math.min(STICKER_INSET_SCENE, inr * 0.24);
    const cornerR = Math.min(crispCorner(inset), (inr - inset) * 0.5);
    const inner = insetConvex(raw2, inset + cornerR);
    let outline: P2[];
    if (inner && signedArea(inner) > 1e-8) {
      outline = roundConvex(inner, cornerR, 4);
    } else {
      const simple = insetConvex(raw2, Math.min(inset, inr * 0.32));
      outline = simple && signedArea(simple) > 1e-8 ? simple : raw2;
    }

    const geometry = buildVinylStickerGeometry(b, outline, STICKER_LIFT_SCENE);
    out.push({ face: s.face, color: s.color, geometry });
  }

  return out;
}

/** Wall left round an opening of the Wormhole, and how far down its slanted floor the colour reaches (cube units and share). */
const SHELL = 0.036;
const PATCH = 0.62;

/** Opens an inner edge cap from outside: what is left are its walls and its slanted floor, which carries the colour. */
function hollowCap(wasm: ManifoldToplevel, piece: PieceDef, body: THREE.BufferGeometry, keep: <M extends { delete(): void }>(m: M) => M): { body: THREE.BufferGeometry; stickers: StickerMeshSpec[] } {
  const [sticker] = piece.stickers;
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const top = piece.solidPoly.faces.find((f) => dot(f.plane.n, sticker.normal) > 0.99)!;
  const floor = piece.solidPoly.faces.find((f) => dot(f.plane.n, sticker.normal) < -0.1 && dot(f.plane.n, sticker.normal) > -0.95)!;
  const verts = top.verts.map((i) => piece.solidPoly.vertices[i]);
  const b = planeBasis(scale(verts.reduce((s, v) => add(s, v), [0, 0, 0] as Vec3), 1 / verts.length), top.plane.n);
  const rim = insetConvex(verts.map((v) => to2D(b, v)), SHELL)!;
  const far = scale(top.plane.n, -1);
  const down = (p: Vec3, by: number) => add(p, scale(far, by));
  const shaft = geometryToManifold(wasm, new ConvexGeometry(rim.flatMap((q) => { const p = to3D(b, q, 0); return [down(p, -0.05), down(p, 0.6)].map((v) => new THREE.Vector3(...v)); })), keep);
  const n = scale(floor.plane.n, -1);
  const pit = keep(shaft.trimByPlane([n[0], n[1], n[2]], -(floor.plane.d - SHELL)));
  const shell = keep(geometryToManifold(wasm, body, keep).subtract(pit));
  // The lower part of the floor, seen through the opening.
  const onFloor = rim.map((q) => { const p = to3D(b, q, 0); const t = (floor.plane.d - SHELL - dot(floor.plane.n, p)) / dot(floor.plane.n, far); return down(p, t); });
  const depth = onFloor.map((p) => -dot(p, top.plane.n));
  const [lo, hi] = [Math.min(...depth), Math.max(...depth)];
  const middle = (i: number) => onFloor.reduce((best, p, j) => (depth[j] > (lo + hi) / 2 && dot(sub3(p, onFloor[i]), sub3(p, onFloor[i])) < dot(sub3(best, onFloor[i]), sub3(best, onFloor[i])) ? p : best), scale([1, 1, 1], 9) as Vec3);
  const patch = onFloor.map((p, i) => (depth[i] > (lo + hi) / 2 ? p : add(middle(i), scale(sub3(p, middle(i)), PATCH))));
  const f = planeBasis(scale(patch.reduce((s, v) => add(s, v), [0, 0, 0] as Vec3), 1 / patch.length), n);
  let outline = patch.map((p) => to2D(f, p));
  if (signedArea(outline) < 0) outline = outline.reverse();
  const inner = insetConvex(outline, 0.02) ?? outline;
  body.dispose();
  return { body: manifoldToBufferGeometry(shell), stickers: [{ face: sticker.face, color: sticker.color, geometry: buildVinylStickerGeometry(f, inner, STICKER_LIFT_SCENE) }] };
}
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function buildAllPieceMeshSpecs(
  pieces: readonly PieceDef[],
  coreRadiusNorm?: number,
  wasm?: ManifoldToplevel,
  octa?: OctaShape,
  hollow = false,
): PieceMeshSpec[] {
  if (!wasm || !coreRadiusNorm) {
    return pieces.map((piece) => ({
      pieceId: piece.id,
      bodyGeo: buildBevelledBodyGeometry(piece.solidPoly, undefined, undefined, octa, octa ? [] : coloredFaces(piece)),
      pickGeo: buildConvexPickGeometry(piece.solidPoly),
      stickers: buildStickerSpecs(piece, octa),
    }));
  }

  const cutRadiusNorm = coreRadiusNorm + 0.12 / HALF_SIZE_MM;
  const cutRadiusScene = cutRadiusNorm * SCENE_HALF_EXTENT;

  return scoped((keep) => {
    const coreSphere = keep(wasm.Manifold.sphere(cutRadiusScene, 48));
    return pieces.map((piece) => {
      let bodyGeo = buildBevelledBodyGeometry(piece.solidPoly, undefined, undefined, octa, octa ? [] : coloredFaces(piece));
      const needsCoreCut = piece.solidPoly.vertices.some(
        (v) => Math.hypot(v[0], v[1], v[2]) < cutRadiusNorm + 0.02,
      );
      if (needsCoreCut) {
        const solid = geometryToManifold(wasm, bodyGeo, keep);
        const carved = keep(solid.subtract(coreSphere));
        if (!carved.isEmpty() && carved.volume() > 1e-6) {
          bodyGeo.dispose();
          bodyGeo = manifoldToBufferGeometry(carved);
        }
      }
      const opened = hollow && piece.kind === 'plus-inner-edge' ? hollowCap(wasm, piece, bodyGeo, keep) : null;
      return {
        pieceId: piece.id,
        bodyGeo: opened?.body ?? bodyGeo,
        pickGeo: buildConvexPickGeometry(piece.solidPoly),
        stickers: opened?.stickers ?? buildStickerSpecs(piece, octa),
      };
    });
  });
}
