/**
 * Scene objects: one group per piece, built in its solved place and turned by its pose. Every piece is
 * convex, so the body is the bevelled hull of its cell, with the solid's own edges and vertices
 * rounded, and a sticker is the cell's face pulled in from its sides and rounded at the corners.
 *
 * Sticker margins (fitted to photos): a fixed distance from every cut line, and a fixed, larger one
 * from the solid's sharp edge, which puts the sticker where the edge starts to round.
 */

import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, halfSpace, insetPlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes, slicePolyhedron } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, dot, normalize, scale } from '../../puzzle/vec';
import { type P2, insetConvexBy, planeBasis, to2D, to3D } from '../../render/polygon2d';
import { FACE_COLORS, LOOK, MM } from '../config';
import { CORNERS, FACES } from '../geometry';
import { PIECES, type Piece, type Sticker } from '../pieces';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export const DIMS = {
  gap: LOOK.gapMm * MM,
  bevelOuter: LOOK.bevelOuterMm * MM,
  bevelInner: LOOK.bevelInnerMm * MM,
  /** From a cut line to the sticker. */
  margin: LOOK.stickerMarginMm * MM,
  /** From the solid's sharp edge to the sticker. */
  rim: LOOK.stickerRimMm * MM,
  edgeRadius: LOOK.edgeRadiusMm * MM,
  vertexRadius: LOOK.vertexRadiusMm * MM,
  radius: LOOK.stickerRadiusMm * MM,
  apexRadius: LOOK.apexRadiusMm * MM,
  lift: LOOK.stickerLiftMm * MM,
} as const;

/** The angle between two face normals (180° minus the dihedral angle). */
const TURN = Math.acos(-1 / 3);
/** How far in from the solid's own edge the flat of a face stops. */
export const EDGE_FLAT = DIMS.edgeRadius * Math.tan(TURN / 2);

/** The corner-most value of n·x over the solid shrunk so that a ball of radius r rolls just inside it. */
const support = (n: Vec3, r: number): number => Math.max(...CORNERS.map((c) => (1 - r) * dot(n, c))) + r;

/**
 * The rounded edges and vertices as planes: facets along each edge's arc, and a fan over each vertex
 * with its own, larger radius (only directions well inside the vertex's cone, so they trim the tip and
 * leave the edges alone).
 */
export const ROUNDING: readonly Plane[] = (() => {
  const out: Plane[] = [];
  const STEPS = 6;
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      for (let k = 1; k < STEPS; k++) {
        const theta = (k * TURN) / STEPS;
        const n = normalize(add(scale(FACES[i].n, Math.sin(TURN - theta)), scale(FACES[j].n, Math.sin(theta))));
        out.push(halfSpace(n, support(n, DIMS.edgeRadius)));
      }
    }
  }
  const FAN = 8;
  for (let v = 0; v < 4; v++) {
    const [a, b, c] = FACES.filter((f) => dot(f.n, CORNERS[v]) > 0).map((f) => f.n);
    for (let i = 1; i < FAN - 1; i++) {
      for (let j = 1; i + j < FAN; j++) {
        const n = normalize(add(add(scale(a, i), scale(b, j)), scale(c, FAN - i - j)));
        out.push(halfSpace(n, support(n, DIMS.vertexRadius)));
      }
    }
  }
  return out;
})();

/** Is the plane one of the solid's four faces? */
const isOuter = (p: Plane): boolean => Math.abs(p.d - 1) < 1e-9 && FACES.some((f) => Math.abs(dot(f.n, p.n) - 1) < 1e-9);

/** The piece's cell with its cut faces moved half the gap in and the solid's edges rounded off. */
function roundedCell(piece: Piece): { cell: ConvexPolyhedron; cuts: Plane[] } {
  const planes = piece.poly.faces.map((f) => (isOuter(f.plane) ? f.plane : insetPlane(f.plane, DIMS.gap / 2)));
  const cuts = planes.filter((p) => !isOuter(p));
  const sharp = polyhedronFromPlanes(planes, 1e-12) ?? piece.poly;
  const touching = ROUNDING.filter((r) => sharp.vertices.some((v) => signedDistance(r, v) > 1e-9));
  const cell = touching.length ? (polyhedronFromPlanes([...planes, ...touching], 1e-12) ?? sharp) : sharp;
  return { cell, cuts };
}

/**
 * Plastic body: every face of the rounded cell is inset within its own plane (a bevel along the cuts),
 * outer faces get a second ring just below the surface, and the body is the hull of all those rings.
 */
export function bodyGeometry(piece: Piece): THREE.BufferGeometry {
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
    if (!isOuter(face.plane)) {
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

/** Does the side a-b of a sticker's polygon lie on one of the solid's own edges (a second face plane)? */
export function onRimSide(a: Vec3, b: Vec3, face: number): boolean {
  return FACES.some((g, i) => i !== face && Math.abs(dot(g.n, a) - 1) < 1e-6 && Math.abs(dot(g.n, b) - 1) < 1e-6);
}

/** A convex CCW polygon with each corner replaced by an arc of its own radius, tangent to both sides. */
function fillet(poly: readonly P2[], radius: (i: number) => number, segments = 8): P2[] {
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
    const r = radius(i);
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

/**
 * A sticker's outline in its face plane: every side of the cell's face moved in by its margin (wider
 * along the edges of the solid), then the corners rounded.
 */
export function stickerOutline(sticker: Sticker): { points: Vec3[]; flat: P2[] } | null {
  const n = FACES[sticker.face].n;
  const poly = sticker.polygon;
  const basis = planeBasis(poly[0], n);
  const flat = poly.map((p) => to2D(basis, p));
  const margin = (i: number) => (onRimSide(poly[i], poly[(i + 1) % poly.length], sticker.face) ? DIMS.rim : DIMS.margin);
  const inner = insetConvexBy(flat, margin);
  if (!inner) return null;
  // the corner next to a vertex of the puzzle takes its own radius
  const apexes = CORNERS.filter((c) => poly.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 1e-6)).map(
    (c) => to2D(basis, c),
  );
  const atApex = (p: P2) => apexes.some((c) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 3 * DIMS.rim);
  const outline = fillet(inner, (i) => (atApex(inner[i]) ? DIMS.apexRadius : DIMS.radius));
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
  root.name = 'master-pyraminx';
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
      const mesh = new THREE.Mesh(stickerGeometry(outline.points, FACES[s.face].n), material);
      mesh.name = `sticker-${FACES[s.face].name}`;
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
