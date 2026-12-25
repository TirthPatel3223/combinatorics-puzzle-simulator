/**
 * Scene objects. The pieces of a kind are rotated copies of one shape, so geometry is built once per kind
 * and every piece gets its own group and materials (for highlighting). All pieces are convex: a body is the
 * hull of its cell's faces, each pulled in a little in its own plane, and a sticker is the outer face
 * pulled in by the same black border on every side and rounded at the corners.
 */

import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { insetPlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes, slicePolyhedron } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, dot } from '../../puzzle/vec';
import { type P2, insetConvexBy, planeBasis, roundConvex, to2D, to3D } from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { HEX_COLORS, LOOK, MM, PENT_COLORS } from '../config';
import { FACE_DISTANCE, FACE_NORMALS, faceOf } from '../geometry';
import { PIECES, SHAPES, type Shape, coreCell } from '../pieces';
import { StarminxState } from '../state';

export interface StarminxVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

const GAP = LOOK.gapMm * MM;
const BEVEL = LOOK.bevelOuterMm * MM;
const INNER = LOOK.bevelInnerMm * MM;
const EDGE = LOOK.edgeRoundMm * MM;
const RADIUS = LOOK.stickerRadiusMm * MM;
/** Sticker margin from a cut line. */
export const CUT_MARGIN = LOOK.stickerMarginMm * MM;
/** The flat black plastic around a sticker, the same on every side. */
export const FLAT_BORDER = CUT_MARGIN - GAP / 2 - BEVEL;
/** Sticker margin from an edge of the solid. */
export const RIM_MARGIN = EDGE + FLAT_BORDER;

const isOuter = (n: Vec3, d: number): boolean => {
  const f = faceOf(n);
  return f >= 0 && Math.abs(FACE_DISTANCE(f) - d) < 1e-9;
};

/** Does the segment a-b lie on a second outer face as well as on the one with normal n? */
const onRim = (a: Vec3, b: Vec3, n: Vec3): boolean =>
  FACE_NORMALS.some((m, f) => {
    if (dot(m, n) > 1 - 1e-9) return false;
    const d = FACE_DISTANCE(f);
    return Math.abs(dot(m, a) - d) < 1e-6 && Math.abs(dot(m, b) - d) < 1e-6;
  });

export function bodyPoints(poly: ConvexPolyhedron): THREE.Vector3[] {
  const cell =
    polyhedronFromPlanes(
      poly.faces.map((f) => (isOuter(f.plane.n, f.plane.d) ? f.plane : insetPlane(f.plane, GAP / 2))),
      1e-12,
    ) ?? poly;
  const points: THREE.Vector3[] = [];
  const ring = (polygon: readonly Vec3[], n: Vec3, inset: (a: Vec3, b: Vec3) => number) => {
    const basis = planeBasis(polygon[0], n);
    const flat = polygon.map((p) => to2D(basis, p));
    const side = (i: number) => inset(polygon[i], polygon[(i + 1) % polygon.length]);
    const inner = insetConvexBy(flat, side) ?? insetConvexBy(flat, (i) => side(i) / 4) ?? flat;
    for (const p of inner) points.push(new THREE.Vector3(...to3D(basis, p)));
  };
  for (const f of cell.faces) {
    const polygon = f.verts.map((i) => cell.vertices[i]);
    const n = f.plane.n;
    if (!isOuter(n, f.plane.d)) {
      ring(polygon, n, () => INNER);
      continue;
    }
    ring(polygon, n, (a, b) => (onRim(a, b, n) ? EDGE : BEVEL));
    // A second ring just below the surface rounds the bevel along the cuts.
    const depth = 0.29 * BEVEL;
    const slice = slicePolyhedron(cell, { n, d: f.plane.d - depth });
    if (slice) ring(slice, n, (a, b) => (onRim(a, b, n) ? EDGE * 0.35 : depth));
  }
  return points;
}

/** A sticker's outline on its face, counter-clockwise from outside. */
export function stickerOutline(polygon: readonly Vec3[], n: Vec3): { basis: ReturnType<typeof planeBasis>; outline: P2[] } {
  const basis = planeBasis(polygon[0], n);
  const flat = polygon.map((p) => to2D(basis, p));
  const margin = (i: number) => (onRim(polygon[i], polygon[(i + 1) % polygon.length], n) ? RIM_MARGIN : CUT_MARGIN);
  const inner = insetConvexBy(flat, (i) => margin(i) + RADIUS)!;
  return { basis, outline: roundConvex(inner, RADIUS, 6) };
}

const shapeGeometry = (s: Shape) => ({
  body: new ConvexGeometry(bodyPoints(s.poly)),
  stickers: s.stickers.map((k) => {
    const { basis, outline } = stickerOutline(k.polygon, k.normal);
    return buildVinylStickerGeometry(basis, outline, LOOK.stickerLiftMm * MM);
  }),
});

export const faceColor = (f: number): string => (f < 12 ? PENT_COLORS[f] : HEX_COLORS[f - 12]);

const bodyMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.7,
  });

export function buildVisuals(): { root: THREE.Group; visuals: StarminxVisual[] } {
  const root = new THREE.Group();
  root.name = 'tutt-starminx';
  const geometry = SHAPES.map(shapeGeometry);
  const core = new THREE.Mesh(new ConvexGeometry(coreCell().vertices.map((v) => new THREE.Vector3(...v).multiplyScalar(0.992))), bodyMaterial());
  core.name = 'core';
  root.add(core);
  const solved = StarminxState.solved();
  const visuals = PIECES.map((piece, id): StarminxVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${piece.kind}`;
    const material = bodyMaterial();
    const body = new THREE.Mesh(geometry[piece.shape].body, material);
    body.userData.pieceId = id;
    group.add(body);
    const stickerMaterials = geometry[piece.shape].stickers.map((geo, k) => {
      // Matte vinyl, as on the other puzzles in the app.
      const m = new THREE.MeshPhysicalMaterial({
        color: faceColor(piece.faces[k]),
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      });
      const mesh = new THREE.Mesh(geo, m);
      mesh.name = `sticker-${piece.faces[k]}`;
      mesh.userData.pieceId = id;
      group.add(mesh);
      return m;
    });
    const v = { pieceId: id, group, bodyMaterial: material, stickerMaterials };
    place(v, solved.matrix(id));
    root.add(group);
    return v;
  });
  return { root, visuals };
}

const M4 = new THREE.Matrix4();

/** Put a piece where the state says. */
export function place(v: StarminxVisual, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  v.group.quaternion.setFromRotationMatrix(M4);
}

export type Highlight = 'none' | 'moving' | 'blocker';

const MOVING = new THREE.Color('#60a5fa');
const BLOCKER = new THREE.Color('#f43f5e');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: StarminxVisual, h: Highlight): void {
  v.bodyMaterial.emissive.copy(h === 'moving' ? MOVING : h === 'blocker' ? BLOCKER : BLACK);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.85 : 0.5;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : h === 'blocker' ? BLOCKER : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.45 : 0.18;
  }
}
