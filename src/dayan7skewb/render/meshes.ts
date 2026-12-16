/**
 * Scene objects: one group per piece, built in its solved place and turned by its pose. Every piece is
 * convex, so the body is the bevelled hull of its cell, with the cube's own edges rounded, and a
 * sticker is the cell's face pulled in from its sides and rounded at the corners.
 */

import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { FACE_NORMALS, type StickerDef, cubeFaceOf } from '../../puzzle/pieces';
import { type Plane, halfSpace, insetPlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes, slicePolyhedron } from '../../puzzle/polyhedron';
import type { Mat3, Vec3 } from '../../puzzle/vec';
import type { LookDims } from '../../render/meshes';
import { type P2, insetConvexBy, planeBasis, roundConvex, to2D, to3D } from '../../render/polygon2d';
import { FACE_COLORS, LOOK, MM } from '../config';
import { PIECES, type Piece } from '../pieces';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export const DIMS: LookDims = {
  gap: LOOK.gapMm * MM,
  bevelOuter: LOOK.bevelOuterMm * MM,
  bevelInner: LOOK.bevelInnerMm * MM,
  margin: LOOK.stickerMarginMm * MM,
  radius: LOOK.stickerRadiusMm * MM,
  lift: LOOK.stickerLiftMm * MM,
};
const EDGE_MARGIN = LOOK.stickerEdgeMarginMm * MM;
const TRIANGLE_RADIUS = LOOK.triangleRadiusMm * MM;

/** The black flat plastic left around a sticker on a cut side, and so on every side. */
export const FLAT_BORDER = DIMS.margin - DIMS.gap / 2 - DIMS.bevelOuter;
/** How far in from the cube's own edge the flat of a face stops, to leave that same border there. */
export const EDGE_ROUND = EDGE_MARGIN - FLAT_BORDER;

/**
 * The cube's rounded edges and vertices as planes: three facets around each edge's quarter circle and
 * one across each vertex. The circle's radius is chosen so that the flat of a face ends EDGE_ROUND in.
 */
const ROUNDING: readonly Plane[] = (() => {
  const radius = EDGE_ROUND / (1 - Math.tan(Math.PI / 16));
  const out: Plane[] = [];
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
    for (const si of [1, -1]) {
      for (const sj of [1, -1]) {
        for (const angle of [1, 2, 3].map((k) => (k * Math.PI) / 8)) {
          const n: [number, number, number] = [0, 0, 0];
          n[i] = si * Math.cos(angle);
          n[j] = sj * Math.sin(angle);
          out.push(halfSpace(n, (1 - radius) * (Math.cos(angle) + Math.sin(angle)) + radius));
        }
      }
    }
  }
  for (let c = 0; c < 8; c++) {
    const n: Vec3 = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
    out.push(halfSpace(n, (1 - radius) * 3 + radius * Math.sqrt(3)));
  }
  return out;
})();

/** The piece's cell with its cut faces moved half the gap in and the cube's edges rounded off. */
function roundedCell(piece: Piece): { cell: ConvexPolyhedron; cuts: Plane[] } {
  const planes = piece.poly.faces.map((f) => (cubeFaceOf(f.plane) ? f.plane : insetPlane(f.plane, DIMS.gap / 2)));
  const cuts = planes.filter((p) => !cubeFaceOf(p));
  const sharp = polyhedronFromPlanes(planes, 1e-12) ?? piece.poly;
  const touching = ROUNDING.filter((r) => sharp.vertices.some((v) => signedDistance(r, v) > 1e-9));
  const cell = touching.length ? (polyhedronFromPlanes([...planes, ...touching], 1e-12) ?? sharp) : sharp;
  return { cell, cuts };
}

/**
 * Plastic body: every face of the rounded cell is inset within its own plane (a bevel along the cuts),
 * outer faces get a second ring just below the surface, and the body is the hull of all those rings.
 */
function bodyGeometry(piece: Piece): THREE.BufferGeometry {
  const { cell, cuts } = roundedCell(piece);
  const onCut = (a: Vec3, b: Vec3) =>
    cuts.some((c) => Math.abs(signedDistance(c, a)) < 1e-6 && Math.abs(signedDistance(c, b)) < 1e-6);
  const points: THREE.Vector3[] = [];
  const ring = (poly: readonly Vec3[], normal: Vec3, inset: (a: Vec3, b: Vec3) => number) => {
    const basis = planeBasis(poly[0], normal);
    const flat = poly.map((p) => to2D(basis, p));
    const side = (i: number) => inset(poly[i], poly[(i + 1) % poly.length]);
    const inner = insetConvexBy(flat, side) ?? insetConvexBy(flat, (i) => side(i) / 4) ?? flat;
    for (const p of inner) points.push(new THREE.Vector3(...to3D(basis, p)));
  };
  for (const face of cell.faces) {
    const poly = face.verts.map((i) => cell.vertices[i]);
    const n = face.plane.n;
    if (!cubeFaceOf(face.plane)) {
      ring(poly, n, () => DIMS.bevelInner);
      continue;
    }
    ring(poly, n, (a, b) => (onCut(a, b) ? DIMS.bevelOuter : 0));
    // a second ring below the surface rounds the bevel along the cuts
    const depth = 0.29 * DIMS.bevelOuter;
    const slice = slicePolyhedron(cell, { n, d: face.plane.d - depth });
    if (slice) ring(slice, n, (a, b) => (onCut(a, b) ? depth : 0));
  }
  return new ConvexGeometry(points);
}

/** Does the side a-b of a sticker's face polygon lie on one of the cube's own edges? */
function onCubeEdge(a: Vec3, b: Vec3, face: Vec3): boolean {
  return [0, 1, 2].some(
    (k) => face[k] === 0 && Math.abs(Math.abs(a[k]) - 1) < 1e-6 && Math.abs(a[k] - b[k]) < 1e-6,
  );
}

/**
 * A sticker's outline in its face plane: every side of the cell's face moved in by the black border it
 * has (wider along the cube's rounded edges), then the corners rounded.
 */
export function stickerOutline(sticker: StickerDef): { points: Vec3[]; flat: P2[] } | null {
  const n = FACE_NORMALS[sticker.face];
  const poly = sticker.polygon;
  const basis = planeBasis(poly[0], n);
  const flat = poly.map((p) => to2D(basis, p));
  const margin = (i: number) => (onCubeEdge(poly[i], poly[(i + 1) % poly.length], n) ? EDGE_MARGIN : DIMS.margin);
  const radius = poly.length === 3 ? TRIANGLE_RADIUS : DIMS.radius;
  const inner = insetConvexBy(flat, (i) => margin(i) + radius);
  if (!inner) return null;
  const outline = roundConvex(inner, radius, 8);
  return { points: outline.map((p) => to3D(basis, p, DIMS.lift)), flat: outline };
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
  root.name = 'dayan7skewb';
  const visuals = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${piece.kind}`;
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
      const outline = stickerOutline(s);
      if (!outline) continue;
      // Matte vinyl, as on the other puzzles in the app.
      const material = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[s.face],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(stickerGeometry(outline.points, FACE_NORMALS[s.face]), material);
      mesh.name = `sticker-${s.face}`;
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
