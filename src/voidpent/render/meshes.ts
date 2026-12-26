/**
 * Scene objects: one group per piece, built in its solved place and turned by its pose.
 *
 * A body is the piece's cell (a cone from the centre over its part of the surface) with the cuts moved half
 * the gap in and the edges bevelled, minus the ball of the hollow, and for a centre minus the pentagonal
 * hole with its sloping walls. Every cut passes through the centre and the hollow is a ball about it, so
 * pieces that turn past each other never meet.
 *
 * Stickers: the three triangles of a corner, the pentagonal ring of a centre and the five round dots on its
 * hole walls. The black border round a sticker is the same on every side of a flat.
 */

import type { Manifold as ManifoldSolid, ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Plane, halfSpace, insetPlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes, slicePolyhedron } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, cross, dot, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { type P2, type PlaneBasis, insetConvexBy, planeBasis, roundConvex, to2D, to3D } from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { DOT, FACE_COLORS, LOOK, MM, SHAPE } from '../config';
import {
  FACES,
  FACE_COUNT,
  GROUP,
  SOLID_HALFSPACES,
  VERTICES,
  adjacent,
  cutPlanes,
  neighbours,
  tipPolygon,
  towards,
} from '../geometry';
import { PIECES, type Piece } from '../pieces';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
  readonly dots: readonly THREE.Mesh[];
}

const GAP = LOOK.gapMm * MM;
const BEVEL_CUT = LOOK.bevelCutMm * MM;
const BEVEL_INNER = LOOK.bevelInnerMm * MM;
const EDGE_ROUND = LOOK.edgeRoundMm * MM;
const HOLE_BEVEL = LOOK.holeBevelMm * MM;
const INSET = LOOK.stickerInsetMm * MM;
const CORNER = LOOK.stickerCornerMm * MM;
const LIFT = LOOK.stickerLiftMm * MM;
const COS36 = Math.cos(Math.PI / 5);
/** A face's inradius, and the distance from its middle to the cuts that bound its pentagon. */
export const FACE_INRADIUS = 0.6180339887;
export const RING_CUT = 0.5;

/** Black from a cut line to the sticker, and from the solid's own edge to the sticker. */
export const CUT_MARGIN = GAP / 2 + BEVEL_CUT + INSET;
export const RIM_MARGIN = EDGE_ROUND + INSET;
/** Inradius of the hole in the flat of a face, after its chamfer. */
export const MOUTH = SHAPE.hole + (1 - SHAPE.wallSlope) * HOLE_BEVEL;
export const RING_OUTER = RING_CUT - CUT_MARGIN;
export const RING_INNER = MOUTH + INSET;

/** The turn angle between two adjacent face normals: 180° minus the dihedral angle. */
const TURN = Math.acos(1 / Math.sqrt(5));

/** The solid's rounded edges and vertices as planes, so that the flat of a face ends EDGE_ROUND from an edge. */
const ROUNDING: readonly Plane[] = (() => {
  const radius = EDGE_ROUND / (Math.tan(TURN / 2) - Math.tan(TURN / 8));
  const out: Plane[] = [];
  const cosT = Math.cos(TURN);
  for (let i = 0; i < FACE_COUNT; i++) {
    for (let j = i + 1; j < FACE_COUNT; j++) {
      if (!adjacent(i, j)) continue;
      const [ni, nj] = [FACES[i].n, FACES[j].n];
      const q = scale(add(ni, nj), (1 - radius) / (1 + cosT));
      for (const k of [1, 2, 3]) {
        const theta = (k * TURN) / 4;
        const n = normalize(add(scale(ni, Math.sin(TURN - theta)), scale(nj, Math.sin(theta))));
        out.push(halfSpace(n, dot(n, q) + radius));
      }
    }
  }
  for (const { faces } of VERTICES) {
    const sum = add(add(FACES[faces[0]].n, FACES[faces[1]].n), FACES[faces[2]].n);
    const v = normalize(sum);
    const q = scale(sum, (1 - radius) / (1 + 2 * cosT));
    out.push(halfSpace(v, dot(v, q) + radius));
  }
  return out;
})();

const isOuter = (p: Plane): boolean => Math.abs(p.d - 1) < 1e-9 && FACES.some((f) => dot(f.n, p.n) > 1 - 1e-9);

/** The piece's cell with its cut faces moved half the gap in and the solid's edges rounded off. */
function roundedCell(piece: Piece): { cell: ConvexPolyhedron; cuts: Plane[] } {
  const cuts = cutPlanes(piece).map((p) => insetPlane(p, GAP / 2));
  const planes = [...SOLID_HALFSPACES, ...cuts];
  const sharp = polyhedronFromPlanes(planes, 1e-12)!;
  const touching = ROUNDING.filter((r) => sharp.vertices.some((v) => signedDistance(r, v) > 1e-9));
  return { cell: polyhedronFromPlanes([...planes, ...touching], 1e-12)!, cuts };
}

/** Points whose hull is the bevelled cell: every face inset in its own plane. */
function bevelPoints(piece: Piece): Vec3[] {
  const { cell, cuts } = roundedCell(piece);
  const onCut = (a: Vec3, b: Vec3) =>
    cuts.some((c) => Math.abs(signedDistance(c, a)) < 1e-6 && Math.abs(signedDistance(c, b)) < 1e-6);
  const points: Vec3[] = [];
  const ring = (poly: readonly Vec3[], normal: Vec3, inset: (a: Vec3, b: Vec3) => number) => {
    const basis = planeBasis(poly[0], normal);
    const flat = poly.map((p) => to2D(basis, p));
    const side = (i: number) => inset(poly[i], poly[(i + 1) % poly.length]);
    const inner = insetConvexBy(flat, side) ?? insetConvexBy(flat, (i) => side(i) / 4) ?? flat;
    for (const p of inner) points.push(to3D(basis, p));
  };
  for (const face of cell.faces) {
    const poly = face.verts.map((i) => cell.vertices[i]);
    const n = face.plane.n;
    if (!isOuter(face.plane)) {
      ring(poly, n, () => BEVEL_INNER);
      continue;
    }
    ring(poly, n, (a, b) => (onCut(a, b) ? BEVEL_CUT : 0));
    // a second ring below the surface rounds the bevel along the cuts
    const depth = 0.29 * BEVEL_CUT;
    const slice = slicePolyhedron(cell, { n, d: face.plane.d - depth });
    if (slice) ring(slice, n, (a, b) => (onCut(a, b) ? depth : 0));
  }
  return points;
}

/** The neighbours of a face in order round it, anticlockwise seen from outside. */
export function ringOrder(f: number): number[] {
  const n = FACES[f].n;
  const list = neighbours(f);
  const u = towards(f, list[0]);
  const w = cross(n, u);
  const angle = (g: number) => Math.atan2(dot(towards(f, g), w), dot(towards(f, g), u));
  return list.sort((a, b) => angle(a) - angle(b));
}

/** The corners of the hole of face f at depth z, for an inradius r; they point at the face's edges. */
export function holeRing(f: number, r: number, z: number): Vec3[] {
  return ringOrder(f).map((g) => add(scale(FACES[f].n, 1 - z), scale(towards(f, g), r / COS36)));
}

/** A piece's plastic as a manifold solid. The caller deletes it. */
export function bodySolid(wasm: ManifoldToplevel, piece: Piece): ManifoldSolid {
  const { Manifold } = wasm;
  const hull = (points: Vec3[]) => Manifold.hull(points.map((p) => [p[0], p[1], p[2]] as [number, number, number]));
  return scoped((keep) => {
    const cell = keep(hull(bevelPoints(piece)));
    const ball = keep(Manifold.sphere(SHAPE.cavity, 160));
    let body = cell.subtract(ball);
    if (piece.kind === 'centre') {
      const f = piece.faces[0];
      const wall = (z: number) => SHAPE.hole - SHAPE.wallSlope * z;
      const mouth = keep(
        hull([...holeRing(f, wall(HOLE_BEVEL) + HOLE_BEVEL + 0.05, -0.05), ...holeRing(f, wall(HOLE_BEVEL), HOLE_BEVEL)]),
      );
      const shaft = keep(hull([...holeRing(f, wall(HOLE_BEVEL / 2), HOLE_BEVEL / 2), ...holeRing(f, wall(0.5), 0.5)]));
      const tool = keep(mouth.add(shaft));
      const holed = body.subtract(tool);
      body.delete();
      body = holed;
    }
    return body;
  });
}

function toGeometry(solid: ManifoldSolid): THREE.BufferGeometry {
  const mesh = solid.getMesh();
  const positions = new Float32Array(mesh.numVert * 3);
  for (let i = 0; i < mesh.numVert; i++) {
    for (let k = 0; k < 3; k++) positions[3 * i + k] = mesh.vertProperties[mesh.numProp * i + k];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
  // flat where the faces meet at an angle, smooth over the round hollow
  const creased = toCreasedNormals(g, Math.PI / 10);
  g.dispose();
  return creased;
}

/** The group element that carries the reference piece of a kind onto this piece. */
function placement(piece: Piece, ref: Piece): Mat3 {
  return GROUP.find((g) =>
    ref.faces.every((f) => {
      const to = mat3Vec(g, FACES[f].n);
      return piece.faces.some((h) => dot(FACES[h].n, to) > 1 - 1e-6);
    }),
  )!;
}

/** A corner's sticker on one face: the tip triangle pulled in by its margins, corners rounded. */
export function tipOutline(cornerPiece: Piece, face: number): { basis: PlaneBasis; outline: P2[] } {
  const v = VERTICES.find((q) => q.faces.join() === cornerPiece.faces.join())!;
  const poly = tipPolygon(v, face);
  const n = FACES[face].n;
  const basis = planeBasis(poly[0], n);
  const flat = poly.map((p) => to2D(basis, p));
  // a side on the solid's own edge is one whose two ends lie on a second face plane
  const onRim = (a: Vec3, b: Vec3) =>
    FACES.some((g, i) => i !== face && Math.abs(dot(g.n, a) - 1) < 1e-6 && Math.abs(dot(g.n, b) - 1) < 1e-6);
  const margin = (i: number) => (onRim(poly[i], poly[(i + 1) % poly.length]) ? RIM_MARGIN : CUT_MARGIN);
  const inner = insetConvexBy(flat, (i) => margin(i) + CORNER)!;
  return { basis, outline: roundConvex(inner, CORNER, 6) };
}

/**
 * A centre's ring on its face: the rounded outlines of its outer and inner edge. The pentagon's corners lie on
 * the solid's own edges, so there the sticker is cut short to keep the rim margin.
 */
export function ringOutlines(f: number): { basis: PlaneBasis; outer: P2[]; inner: P2[] } {
  const n = FACES[f].n;
  const basis = planeBasis(n, n);
  const flat = (r: number) => holeRing(f, r, 0).map((p) => to2D(basis, p));
  // towards the face's edges, where the pentagon's corners point
  const tips = flat(1).map((p): P2 => {
    const l = Math.hypot(p[0], p[1]);
    return [p[0] / l, p[1] / l];
  });
  let core = insetConvexBy(flat(RING_OUTER), () => CORNER)!;
  for (const [x, y] of tips) core = clip(core, [x, y], FACE_INRADIUS - RIM_MARGIN - CORNER);
  return {
    basis,
    outer: roundConvex(core, CORNER, 6),
    // offset outwards from the mouth of the hole, so the black round it is even, corners included
    inner: roundConvex(flat(MOUTH), RING_INNER - MOUTH, 6),
  };
}

/** The part of a convex polygon with p·d <= limit. */
function clip(poly: readonly P2[], d: P2, limit: number): P2[] {
  const out: P2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [sa, sb] = [a[0] * d[0] + a[1] * d[1] - limit, b[0] * d[0] + b[1] * d[1] - limit];
    if (sa <= 0) out.push(a);
    if (sa * sb < 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

/** A flat ring-shaped sticker with the same profile as buildVinylStickerGeometry's. */
export function annulusGeometry(b: PlaneBasis, outer: readonly P2[], inner: readonly P2[]): THREE.BufferGeometry {
  const n = b.normal;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const push = (p: Vec3, q: Vec3) => {
    positions.push(...p);
    normals.push(...q);
    return positions.length / 3 - 1;
  };
  // the in-plane direction out of the sticker at every point of an edge loop
  const outwards = (loop: readonly P2[], sign: number): P2[] =>
    loop.map((_, i) => {
      const [a, c] = [loop[(i + loop.length - 1) % loop.length], loop[(i + 1) % loop.length]];
      const [x, y] = [(c[1] - a[1]) * sign, -(c[0] - a[0]) * sign];
      const l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    });
  const loops = [
    { edge: outer, out: outwards(outer, 1), sign: 1 },
    { edge: inner, out: outwards(inner, -1), sign: -1 },
  ].map((l) => ({
    ...l,
    cap: l.edge.map((p, i): P2 => [p[0] - l.out[i][0] * LIFT * 0.35, p[1] - l.out[i][1] * LIFT * 0.35]),
  }));

  // the cap: everything between the two loops, with the face's normal
  const top = loops.flatMap((l) => l.cap.map((p) => push(to3D(b, p, LIFT), n)));
  const shape = loops.map((l) => l.cap.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape[0], [shape[1]])) {
    const [a, c, d] = [shape.flat()[i], shape.flat()[j], shape.flat()[k]];
    const ccw = (c.x - a.x) * (d.y - a.y) - (c.y - a.y) * (d.x - a.x) > 0;
    indices.push(top[i], top[ccw ? j : k], top[ccw ? k : j]);
  }
  // the two short skirts down to the plastic
  for (const { edge, cap, out, sign } of loops) {
    const tilt = out.map(([x, y]): Vec3 =>
      normalize([
        x * b.u[0] + y * b.w[0] + 0.55 * n[0],
        x * b.u[1] + y * b.w[1] + 0.55 * n[1],
        x * b.u[2] + y * b.w[2] + 0.55 * n[2],
      ]),
    );
    const hi = cap.map((p, i) => push(to3D(b, p, LIFT), tilt[i]));
    const lo = edge.map((p, i) => push(to3D(b, p, 0), tilt[i]));
    const m = edge.length;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      if (sign > 0) indices.push(hi[i], lo[i], lo[j], hi[i], lo[j], hi[j]);
      else indices.push(hi[i], lo[j], lo[i], hi[i], hi[j], lo[j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

/** Where the dot of face f that looks towards neighbour h sits: a point on that wall and its normal. */
export function dotPlace(f: number, h: number): { at: Vec3; normal: Vec3 } {
  const n = FACES[f].n;
  const e = scale(towards(f, h), -1); // outwards from the hole's axis to the wall
  const r = SHAPE.hole - SHAPE.wallSlope * DOT.depth;
  return {
    at: add(scale(n, 1 - DOT.depth), scale(e, r)),
    normal: normalize(sub(scale(n, SHAPE.wallSlope), e)),
  };
}

function dotGeometry(f: number, h: number): THREE.BufferGeometry {
  const { at, normal } = dotPlace(f, h);
  const basis = planeBasis(at, normal);
  const circle = Array.from({ length: 36 }, (_, i): P2 => {
    const a = (i / 36) * Math.PI * 2;
    return [DOT.radius * Math.cos(a), DOT.radius * Math.sin(a)];
  });
  return buildVinylStickerGeometry(basis, circle, LIFT);
}

/** Matte vinyl, as on the other puzzles in the app. */
const vinyl = (color: string) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.45,
    metalness: 0,
    specularIntensity: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

const refOf = (kind: Piece['kind']): Piece => PIECES.find((p) => p.kind === kind)!;

/** The body of the first piece of each kind. */
export function buildBodies(wasm: ManifoldToplevel): Bodies {
  const body = (kind: Piece['kind']) => {
    const solid = bodySolid(wasm, refOf(kind));
    const geometry = toGeometry(solid);
    solid.delete();
    return geometry;
  };
  return { centre: body('centre'), corner: body('corner') };
}
export type Bodies = Readonly<Record<Piece['kind'], THREE.BufferGeometry>>;

export function buildVisuals(bodies: Bodies): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'voidpent';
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
    const m = placement(piece, refOf(piece.kind));
    const turn = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
    group.add(new THREE.Mesh(bodies[piece.kind].clone().applyMatrix4(turn), bodyMaterial));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    const dots: THREE.Mesh[] = [];
    for (const s of piece.stickers) {
      const material = vinyl(FACE_COLORS[s.home]);
      let geometry: THREE.BufferGeometry;
      if (s.kind === 'ring') {
        const r = ringOutlines(s.home);
        geometry = annulusGeometry(r.basis, r.outer, r.inner);
      } else if (s.kind === 'tip') {
        const t = tipOutline(piece, s.home);
        geometry = buildVinylStickerGeometry(t.basis, t.outline, LIFT);
      } else {
        geometry = dotGeometry(piece.faces[0], s.home);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${s.kind}-${FACES[s.home].name}`;
      if (s.kind === 'dot') dots.push(mesh);
      group.add(mesh);
      stickerMaterials.push(material);
    }
    root.add(group);
    return { piece: id, group, bodyMaterial, stickerMaterials, dots };
  });
  return { root, visuals };
}

const M4 = new THREE.Matrix4();

/** Orientation of a piece's group in the pose `pose` (every group sits at the centre). */
export function groupPlacement(pose: Mat3, q: THREE.Quaternion): void {
  const m = pose;
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

export type Highlight = 'none' | 'moving';

const MOVING = new THREE.Color('#60a5fa');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: PieceVisual, h: Highlight): void {
  v.bodyMaterial.emissive.copy(h === 'moving' ? MOVING : BLACK);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : 0.28;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : 0.2;
  }
}
