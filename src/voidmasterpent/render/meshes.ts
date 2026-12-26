/**
 * Scene objects: one group per piece, built in its solved place and turned by its pose. The pieces of a
 * kind are all one shape, so each kind's body is made once (solids.ts) and turned into its places.
 *
 * Stickers: every sticker sits the same distance in from the flat of its plastic face on every side.
 * The twelve centre pieces are open frames; their stickers are on the caps, which are hidden until they
 * are asked for.
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Mat3, type Vec3, dot, mat3Vec } from '../../puzzle/vec';
import { insetConvexBy, planeBasis, roundConvex, to2D } from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { FACE_COLORS, HOLLOW, LOOK, MM } from '../config';
import { FACES, GROUP } from '../geometry';
import { PIECES, PIECE_KINDS, type Piece, type Sticker } from '../pieces';
import { DIMS, RIM_MARGIN, pieceSolids } from './solids';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterials: readonly THREE.MeshPhysicalMaterial[];
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
  /** A centre piece's cap with its sticker, else null. */
  readonly cap: THREE.Group | null;
}

const SMALL_RADIUS = LOOK.smallRadiusMm * MM;

/** Does the side a-b of a sticker's polygon lie on one of the solid's own edges (a second face plane)? */
export function onRimSide(a: Vec3, b: Vec3, face: number): boolean {
  return FACES.some((g, i) => i !== face && Math.abs(dot(g.n, a) - 1) < 1e-6 && Math.abs(dot(g.n, b) - 1) < 1e-6);
}

/** A sticker's outline in its face plane: every side moved in by its margin, then the corners rounded. */
export function stickerOutline(sticker: Sticker, kind: Piece['kind']) {
  const n = FACES[sticker.face].n;
  const poly = sticker.polygon;
  const basis = planeBasis(poly[0], n);
  const flat = poly.map((p) => to2D(basis, p));
  const margin = (i: number) => (onRimSide(poly[i], poly[(i + 1) % poly.length], sticker.face) ? RIM_MARGIN : DIMS.margin);
  const radius = kind === 'corner' || kind === 'edge' ? SMALL_RADIUS : DIMS.radius;
  const inner = insetConvexBy(flat, (i) => margin(i) + radius);
  if (!inner) return null;
  return { basis, flat: roundConvex(inner, radius, 8) };
}

/**
 * A solid as a mesh with sharp creases, its triangles in two groups: the outer plastic (material 0) and
 * the inside, meaning the hollow's wall and the funnels (material 1).
 */
export function solidGeometry(solid: Manifold): THREE.BufferGeometry {
  const mesh = solid.getMesh();
  const at = (i: number): Vec3 => [
    mesh.vertProperties[i * mesh.numProp],
    mesh.vertProperties[i * mesh.numProp + 1],
    mesh.vertProperties[i * mesh.numProp + 2],
  ];
  const outer: number[] = [];
  const inner: number[] = [];
  const wall = HOLLOW + 1e-3;
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const [a, b, c] = [at(mesh.triVerts[t]), at(mesh.triVerts[t + 1]), at(mesh.triVerts[t + 2])];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    if (length < 1e-12) continue;
    const deep = Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(...c)) < wall;
    // the funnel of a hole is made of planes through the centre
    const funnel = Math.abs(dot(n, a)) / length < 2e-4;
    (deep || funnel ? inner : outer).push(...a, ...b, ...c);
  }
  const flat = new THREE.BufferGeometry();
  flat.setAttribute('position', new THREE.Float32BufferAttribute([...outer, ...inner], 3));
  const g = toCreasedNormals(flat, (14 * Math.PI) / 180);
  // The hollow's wall is one smooth ball, whatever piece it belongs to.
  const [p, ns] = [g.getAttribute('position'), g.getAttribute('normal')];
  for (let i = outer.length / 3; i < p.count; i += 3) {
    const r = [0, 1, 2].map((j) => Math.hypot(p.getX(i + j), p.getY(i + j), p.getZ(i + j)));
    if (Math.max(...r) < wall) r.forEach((l, j) => ns.setXYZ(i + j, -p.getX(i + j) / l, -p.getY(i + j) / l, -p.getZ(i + j) / l));
  }
  g.addGroup(0, outer.length / 3, 0);
  g.addGroup(outer.length / 3, inner.length / 3, 1);
  return g;
}

const M4 = new THREE.Matrix4();

/** Orientation of a group in the pose `pose` (every group sits at the centre). */
export function groupPlacement(pose: Mat3, q: THREE.Quaternion): void {
  const m = pose;
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

/** The rotation that takes piece `from` onto piece `to` (of the same kind), as an index into GROUP. */
export function placing(from: Piece, to: Piece): number {
  const g = GROUP.findIndex((m) => {
    const p = mat3Vec(m, from.rep);
    return Math.hypot(p[0] - to.rep[0], p[1] - to.rep[1], p[2] - to.rep[2]) < 1e-6;
  });
  if (g < 0) throw new Error('pieces of one kind are not copies of each other');
  return g;
}

const plastic = (color: string, roughness: number, clearcoat: number, envMapIntensity: number) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat,
    clearcoatRoughness: 0.25,
    envMapIntensity,
  });

const templates = PIECE_KINDS.map((kind) => PIECES.find((p) => p.kind === kind)!);

export interface ShapeGeometry {
  readonly body: THREE.BufferGeometry;
  readonly cap: THREE.BufferGeometry | null;
}

/** The first piece of each kind. */
export function buildShapes(wasm: ManifoldToplevel): ShapeGeometry[] {
  const solids = pieceSolids(wasm, templates);
  const shapes = solids.map((s) => ({ body: solidGeometry(s.body), cap: s.cap ? solidGeometry(s.cap) : null }));
  for (const s of solids) {
    s.body.delete();
    s.cap?.delete();
  }
  return shapes;
}

export function buildVisuals(shapes: readonly ShapeGeometry[]): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'voidmasterpent';

  const visuals = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${piece.kind}`;
    group.userData.piece = id;
    const k = PIECE_KINDS.indexOf(piece.kind);
    const turn = GROUP[placing(templates[k], piece)];
    const bodyMaterials = [plastic(LOOK.bodyColor, 0.42, 0.3, 0.7), plastic(LOOK.innerColor, 0.55, 0.15, 0.9)];
    const body = new THREE.Mesh(shapes[k].body, bodyMaterials);
    body.name = 'body';
    groupPlacement(turn, body.quaternion);
    group.add(body);

    let cap: THREE.Group | null = null;
    if (piece.kind === 'centre') {
      cap = new THREE.Group();
      cap.name = 'cap';
      cap.visible = false;
      const lid = new THREE.Mesh(shapes[k].cap!, bodyMaterials);
      groupPlacement(turn, lid.quaternion);
      cap.add(lid);
      group.add(cap);
    }

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const s of piece.stickers) {
      const outline = stickerOutline(s, piece.kind);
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
      const mesh = new THREE.Mesh(buildVinylStickerGeometry(outline.basis, outline.flat, DIMS.lift), material);
      mesh.name = `sticker-${FACES[s.face].name}`;
      (cap ?? group).add(mesh);
      stickerMaterials.push(material);
    }
    root.add(group);
    return { piece: id, group, bodyMaterials, stickerMaterials, cap };
  });
  return { root, visuals };
}

export function setCaps(visuals: readonly PieceVisual[], on: boolean): void {
  for (const v of visuals) if (v.cap) v.cap.visible = on;
}

export type Highlight = 'none' | 'moving';

const MOVING = new THREE.Color('#60a5fa');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: PieceVisual, h: Highlight): void {
  for (const m of v.bodyMaterials) {
    m.emissive.copy(h === 'moving' ? MOVING : BLACK);
    m.emissiveIntensity = h === 'none' ? 0 : 0.5;
  }
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : 0.2;
  }
}
