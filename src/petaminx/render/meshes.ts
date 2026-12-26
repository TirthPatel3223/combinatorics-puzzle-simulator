/**
 * Scene objects. A Petaminx has 962 pieces and 1212 stickers, too many to draw one by one, but the
 * pieces of a kind are copies of one another (pieces.ts). So each kind has one body geometry and one
 * geometry per sticker, built for its first piece and drawn once per piece with that piece's placement
 * (instancing): a piece stands at pose · home, and its sticker colours are the faces its home carries the
 * first piece's stickers to.
 *
 * Every piece is convex, so the body is the bevelled hull of its cell, with the solid's own edges
 * rounded, and a sticker is the cell's face pulled in from its sides and rounded at the corners.
 *
 * Sticker margins: every sticker sits the same distance in from the flat of its plastic face on every
 * side. Along a cut the flat stops after half the gap and the bevel; along the solid's own rounded
 * edge it stops EDGE_ROUND in from the edge. So the black border looks equal all round.
 */

import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, halfSpace, insetPlane, signedDistance } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes, slicePolyhedron } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, dot, mat3Vec, normalize, scale } from '../../puzzle/vec';
import type { LookDims } from '../../render/meshes';
import { type P2, insetConvexBy, planeBasis, roundConvex, to2D, to3D } from '../../render/polygon2d';
import { CUTS, FACE_COLORS, LOOK, MM } from '../config';
import { FACES, FACE_COUNT, GROUP, adjacent, faceOfPoint } from '../geometry';
import { KINDS, PIECES, PIECE_COUNT, type Kind, type Piece, type Sticker } from '../pieces';

export const DIMS: LookDims = {
  gap: LOOK.gapMm * MM,
  bevelOuter: LOOK.bevelOuterMm * MM,
  bevelInner: LOOK.bevelInnerMm * MM,
  margin: LOOK.stickerMarginMm * MM,
  radius: LOOK.stickerRadiusMm * MM,
  lift: LOOK.stickerLiftMm * MM,
};
const SMALL_RADIUS = LOOK.smallRadiusMm * MM;
/** Kinds whose stickers take the tighter corner: the middle edge's sticker is narrow at the face's edge. */
const SMALL: ReadonlySet<Piece['kind']> = new Set(['edge']);

/** The black flat plastic left around a sticker on a cut side, and so on every side. */
export const FLAT_BORDER = DIMS.margin - DIMS.gap / 2 - DIMS.bevelOuter;
/** How far in from the solid's own edge the flat of a face stops. */
export const EDGE_ROUND = LOOK.edgeRoundMm * MM;
/** Sticker margin from the ideal edge of the solid: the rounded part, then the same flat border. */
export const RIM_MARGIN = EDGE_ROUND + FLAT_BORDER;

/** The turn angle between two adjacent face normals: 180° minus the dihedral angle. */
const TURN = Math.acos(1 / Math.sqrt(5));

/**
 * The solid's rounded edges and vertices as planes: three facets around each edge's arc and one across
 * each vertex. The arc's radius is chosen so that the flat of a face ends EDGE_ROUND from the edge.
 */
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
  for (let a = 0; a < FACE_COUNT; a++) {
    for (let b = a + 1; b < FACE_COUNT; b++) {
      for (let c = b + 1; c < FACE_COUNT; c++) {
        if (!(adjacent(a, b) && adjacent(b, c) && adjacent(a, c))) continue;
        const sum = add(add(FACES[a].n, FACES[b].n), FACES[c].n);
        const v = normalize(sum);
        const q = scale(sum, (1 - radius) / (1 + 2 * cosT));
        out.push(halfSpace(v, dot(v, q) + radius));
      }
    }
  }
  return out;
})();

/** Is the plane one of the solid's twelve faces? */
const isOuter = (p: Plane): boolean =>
  Math.abs(p.d - 1) < 1e-9 && FACES.some((f) => Math.abs(dot(f.n, p.n) - 1) < 1e-9);

/** The piece's cell with its cut faces moved half the gap in and the solid's edges rounded off. */
function roundedCell(piece: Pick<Piece, 'poly'>): { cell: ConvexPolyhedron; cuts: Plane[] } {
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
export function bodyGeometry(piece: Pick<Piece, 'poly'>): THREE.BufferGeometry {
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
  return FACES.some(
    (g, i) => i !== face && Math.abs(dot(g.n, a) - 1) < 1e-6 && Math.abs(dot(g.n, b) - 1) < 1e-6,
  );
}

/**
 * A sticker's outline in its face plane: every side of the cell's face moved in by its margin (wider
 * along the rounded edges of the solid, so the border looks the same), then the corners rounded.
 */
export function stickerOutline(sticker: Sticker, kind: Piece['kind']): { points: Vec3[]; flat: P2[] } | null {
  const n = FACES[sticker.face].n;
  const poly = sticker.polygon;
  const basis = planeBasis(poly[0], n);
  const flat = poly.map((p) => to2D(basis, p));
  const margin = (i: number) => (onRimSide(poly[i], poly[(i + 1) % poly.length], sticker.face) ? RIM_MARGIN : DIMS.margin);
  const radius = SMALL.has(kind) ? SMALL_RADIUS : DIMS.radius;
  const inner = insetConvexBy(flat, (i) => margin(i) + radius);
  if (!inner) return null;
  const outline = roundConvex(inner, radius, 6);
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

/** The quaternion of a rotation of the group. */
export function rotationQuaternion(m: Mat3, q = new THREE.Quaternion()): THREE.Quaternion {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return q.setFromRotationMatrix(M4);
}

/** The instanced meshes of one kind of piece: instance i of each is piece kind.pieces[i]. */
export interface KindVisual {
  readonly kind: Kind;
  readonly body: THREE.InstancedMesh;
  /** One per sticker of the kind's first piece. */
  readonly stickers: readonly THREE.InstancedMesh[];
}

const MOVING_BODY = new THREE.Color('#2f66ad');
const MOVING_TINT = new THREE.Color('#60a5fa');

const bodyMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: '#ffffff', // the instance colour is the plastic's
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.7,
  });

/** Matte vinyl, as on the other puzzles in the app. */
const stickerMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: '#ffffff', // the instance colour is the sticker's
    roughness: 0.45,
    metalness: 0,
    specularIntensity: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

export class PetaminxVisuals {
  readonly root = new THREE.Group();
  readonly kinds: readonly KindVisual[];
  /** Where each piece is drawn: [its kind, its instance number]. */
  private readonly slot: (readonly [number, number])[] = new Array(PIECE_COUNT);
  /** Each piece's rotation from its kind's first piece, in the solved puzzle. */
  private readonly home: THREE.Quaternion[] = new Array(PIECE_COUNT);
  private lit = new Set<number>();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();

  constructor() {
    this.root.name = 'petaminx';
    const body = bodyMaterial();
    const sticker = stickerMaterial();
    this.kinds = KINDS.map((kind, k): KindVisual => {
      const first = PIECES[kind.pieces[0]];
      const make = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string) => {
        const mesh = new THREE.InstancedMesh(geometry, material, kind.pieces.length);
        mesh.name = name;
        mesh.userData.unit = k; // instance i of every mesh of a kind is one piece (src/rungs/match.ts)
        mesh.frustumCulled = false; // its pieces move all round the puzzle
        this.root.add(mesh);
        return mesh;
      };
      const visual: KindVisual = {
        kind,
        body: make(bodyGeometry(first), body, `body-${kind.kind}`),
        stickers: first.stickers.map((s, i) => {
          const outline = stickerOutline(s, kind.kind);
          if (!outline) throw new Error(`no sticker on a ${kind.kind} piece: the margin swallows it`);
          return make(stickerGeometry(outline.points, FACES[s.face].n), sticker, `sticker-${kind.kind}-${i}`);
        }),
      };
      kind.pieces.forEach((piece, i) => {
        this.slot[piece] = [k, i];
        this.home[piece] = rotationQuaternion(GROUP[kind.home[i]]);
      });
      return visual;
    });
    const solved = new THREE.Quaternion();
    for (let i = 0; i < PIECE_COUNT; i++) {
      this.paint(i, false);
      this.setPose(i, solved);
    }
    this.root.add(coreMesh());
  }

  /** The face whose colour sticker `s` of the piece's kind has on this piece. */
  stickerColorFace(piece: number, s: number): number {
    const [k, i] = this.slot[piece];
    const { kind } = this.kinds[k];
    return faceOfPoint(mat3Vec(GROUP[kind.home[i]], FACES[PIECES[kind.pieces[0]].stickers[s].face].n));
  }

  /** Turn a piece to `pose`, its rotation from its solved place. */
  setPose(piece: number, pose: THREE.Quaternion): void {
    const [k, i] = this.slot[piece];
    const v = this.kinds[k];
    this.m.makeRotationFromQuaternion(this.q.multiplyQuaternions(pose, this.home[piece]));
    for (const mesh of [v.body, ...v.stickers]) {
      mesh.setMatrixAt(i, this.m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private paint(piece: number, moving: boolean): void {
    const [k, i] = this.slot[piece];
    const v = this.kinds[k];
    const colour = new THREE.Color();
    v.body.setColorAt(i, moving ? MOVING_BODY : colour.set(LOOK.bodyColor));
    v.body.instanceColor!.needsUpdate = true;
    v.stickers.forEach((mesh, sticker) => {
      colour.set(FACE_COLORS[this.stickerColorFace(piece, sticker)]);
      if (moving) colour.lerp(MOVING_TINT, 0.3);
      mesh.setColorAt(i, colour);
      mesh.instanceColor!.needsUpdate = true;
    });
  }

  /** Light up these pieces (the layer a hover or click would turn). */
  highlight(pieces: readonly number[]): void {
    const next = new Set(pieces);
    for (const p of this.lit) if (!next.has(p)) this.paint(p, false);
    for (const p of next) if (!this.lit.has(p)) this.paint(p, true);
    this.lit = next;
  }
}

/**
 * The inside: every cell in neither outer layer of any axis, which together make the dodecahedron
 * |n·x| < CUTS[0]. It is drawn as the sphere that dodecahedron holds: a turn of any layer leaves a
 * sphere where it was, so no turning piece ever passes through it, and it fills the view through the
 * gaps that open between layers.
 */
function coreMesh(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(CUTS[0] - DIMS.gap, 64, 48),
    new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.8 }),
  );
  mesh.name = 'core';
  mesh.userData.core = true;
  return mesh;
}
