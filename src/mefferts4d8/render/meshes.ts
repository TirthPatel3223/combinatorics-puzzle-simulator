/**
 * Scene objects: one group per piece, built in its solved place and turned by its pose. Every piece is convex, so a body
 * is its cell with the edges rounded, and a sticker is a face of the cell pulled in evenly and rounded at the corners.
 */

import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { slicePolyhedron } from '../../puzzle/polyhedron';
import type { Mat3, Vec3 } from '../../puzzle/vec';
import { type P2, insetConvexBy, planeBasis, to2D, to3D } from '../../render/polygon2d';
import { COLORS, LOOK, MM } from '../config';
import { PIECES, type Piece, type Sticker } from '../pieces';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

/** Rounded body: rings on every face and just below it, pulled in so that their hull rounds the edges. */
export function bodyGeometry(piece: Piece): THREE.BufferGeometry {
  const r = (piece.tip ? LOOK.bevelTipMm : LOOK.bevelBaseMm) * MM;
  const points: THREE.Vector3[] = [];
  const ring = (poly: readonly Vec3[], normal: Vec3, inset: number) => {
    const basis = planeBasis(poly[0], normal);
    const flat = poly.map((p) => to2D(basis, p));
    for (const p of insetConvexBy(flat, () => inset) ?? flat) points.push(new THREE.Vector3(...to3D(basis, p)));
  };
  for (const { plane, verts } of piece.poly.faces) {
    ring(verts.map((i) => piece.poly.vertices[i]), plane.n, r);
    const slice = slicePolyhedron(piece.poly, { n: plane.n, d: plane.d - 0.29 * r });
    if (slice) ring(slice, plane.n, 0.29 * r);
  }
  return new ConvexGeometry(points);
}

/** A convex CCW polygon with each corner replaced by an arc of radius r, tangent to both sides. */
function fillet(poly: readonly P2[], r: number, segments = 8): P2[] {
  const out: P2[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const cur = poly[i];
    const unit = (p: P2): P2 => {
      const d = Math.hypot(p[0] - cur[0], p[1] - cur[1]);
      return [(p[0] - cur[0]) / d, (p[1] - cur[1]) / d];
    };
    const a = unit(poly[(i + n - 1) % n]);
    const b = unit(poly[(i + 1) % n]);
    const half = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) / 2;
    const reach = r / Math.tan(half);
    const bisector: P2 = [a[0] + b[0], a[1] + b[1]];
    const len = Math.hypot(bisector[0], bisector[1]);
    const centre: P2 = [
      cur[0] + (bisector[0] / len) * (r / Math.sin(half)),
      cur[1] + (bisector[1] / len) * (r / Math.sin(half)),
    ];
    const from = Math.atan2(cur[1] + a[1] * reach - centre[1], cur[0] + a[0] * reach - centre[0]);
    let to = Math.atan2(cur[1] + b[1] * reach - centre[1], cur[0] + b[0] * reach - centre[0]);
    while (to < from) to += 2 * Math.PI;
    for (let k = 0; k <= segments; k++) {
      const t = from + ((to - from) * k) / segments;
      out.push([centre[0] + r * Math.cos(t), centre[1] + r * Math.sin(t)]);
    }
  }
  return out;
}

/** A sticker's outline in its face plane: every side of the face moved in by the same border, then the corners rounded. */
export function stickerOutline(sticker: Sticker): Vec3[] {
  const basis = planeBasis(sticker.polygon[0], sticker.normal);
  const border = (sticker.cap ? LOOK.borderCapMm : LOOK.borderSideMm) * MM;
  const inner = insetConvexBy(sticker.polygon.map((p) => to2D(basis, p)), () => border)!;
  return fillet(inner, LOOK.stickerRadiusMm * MM).map((p) => to3D(basis, p, LOOK.stickerLiftMm * MM));
}

function stickerGeometry(points: readonly Vec3[], normal: Vec3): THREE.BufferGeometry {
  const centre = points.reduce<Vec3>((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]);
  const positions: number[] = centre.map((v) => v / points.length);
  for (const p of points) positions.push(...p);
  const indices: number[] = [];
  for (let i = 0; i < points.length; i++) indices.push(0, 1 + i, 1 + ((i + 1) % points.length));
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < normals.length; i += 3) normals.set(normal, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

const M4 = new THREE.Matrix4();

/** Orientation of a piece's group in the pose `pose` (every group sits at the centre). */
export function groupPlacement(pose: Mat3, q: THREE.Quaternion): void {
  const m = pose;
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

export function buildVisuals(): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'mefferts-4d8';
  root.add(new THREE.Mesh(new THREE.SphereGeometry(LOOK.coreRadius, 32, 20), new THREE.MeshPhysicalMaterial({ color: LOOK.bodyColor })));
  const visuals = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `${piece.tip ? 'tip' : 'base'}-${piece.corner}`;
    group.userData.piece = id;
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    group.add(new THREE.Mesh(bodyGeometry(piece), bodyMaterial));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const s of piece.stickers) {
      // Matte vinyl, as on the other puzzles in the app.
      const material = new THREE.MeshPhysicalMaterial({
        color: COLORS[s.color],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(stickerGeometry(stickerOutline(s), s.normal), material);
      mesh.name = s.cap ? 'sticker-cap' : 'sticker-side';
      group.add(mesh);
      stickerMaterials.push(material);
    }
    root.add(group);
    return { piece: id, group, bodyMaterial, stickerMaterials };
  });
  return { root, visuals };
}

export type Highlight = 'none' | 'moving';

const MOVING = new THREE.Color('#60a5fa');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: PieceVisual, h: Highlight): void {
  v.bodyMaterial.emissive.copy(h === 'moving' ? MOVING : BLACK);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : 0.5;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : 0.2;
  }
}
