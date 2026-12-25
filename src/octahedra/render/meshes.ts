import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { type Plane, insetPlane, samePlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import type { Mat3, Vec3 } from '../../puzzle/vec';
import { type P2, type PlaneBasis, insetConvex, planeBasis, roundConvex, signedArea, to2D, to3D } from '../../render/polygon2d';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { LOOK } from '../config';
import type { OctaModel, OctaPiece } from '../pieces';
import { roundCell, roundedBody, roundingPlanes } from './rounding';
import { capGeometries, corePolyhedron } from './stickerless';

export const PICK_LAYER = 1;

/** The piece with its cut faces moved in by half the gap; outer faces stay, the puzzle's round is taken off. */
export function shrink(model: OctaModel, piece: OctaPiece): ConvexPolyhedron {
  const half = (LOOK.gapMm / 2) * model.mm;
  const planes = piece.atom.faces.map((f) => (outer(model, f.plane) ? f.plane : insetPlane(f.plane, half)));
  const cell = polyhedronFromPlanes(planes, 1e-12) ?? piece.atom;
  return model.spec.roundMm ? roundCell(model, cell) : cell;
}

function outer(model: OctaModel, plane: ConvexPolyhedron['planes'][number]): boolean {
  return model.faces.some((f) => samePlane(f, plane, 1e-6));
}

/**
 * A cut through the centre is one flat slit across the whole puzzle: seen edge-on, light comes through the gap.
 * So a piece on such a cut also gets a hidden solid that does reach the cut, a little below the surface.
 */
export function slitFilling(model: OctaModel, piece: OctaPiece): ConvexPolyhedron | null {
  const central = (p: Plane) => Math.abs(p.d) < 1e-9;
  if (!piece.atom.faces.some((f) => central(f.plane))) return null;
  const depth = LOOK.fillingDepthMm * model.mm;
  const half = (LOOK.gapMm / 2) * model.mm;
  const planes = piece.atom.faces.map((f) => (central(f.plane) ? f.plane : insetPlane(f.plane, outer(model, f.plane) ? depth : half)));
  const round = model.spec.roundMm ? roundingPlanes(model).map((p) => insetPlane(p, depth)) : [];
  return polyhedronFromPlanes([...planes, ...round], 1e-12);
}

/** Hull of the piece's faces, each drawn in within its own plane: straight bevels that never leave the piece. */
export function bodyGeometry(model: OctaModel, body: ConvexPolyhedron): THREE.BufferGeometry {
  if (model.spec.roundMm) return roundedBody(model, body);
  const points: THREE.Vector3[] = [];
  for (const f of body.faces) {
    const b = planeBasis(body.vertices[f.verts[0]], f.plane.n);
    const ring = f.verts.map((v) => to2D(b, body.vertices[v]));
    const bevel = (outer(model, f.plane) ? LOOK.bevelOuterMm : LOOK.bevelCutMm) * model.mm;
    let drawn: P2[] | null = null;
    for (const part of [1, 0.5, 0.25, 0.1]) if ((drawn = insetConvex(ring, bevel * part))) break;
    const mean = (i: 0 | 1) => ring.reduce((s, p) => s + p[i], 0) / ring.length;
    for (const p of drawn ?? [[mean(0), mean(1)] as P2]) points.push(new THREE.Vector3(...to3D(b, p)));
  }
  return new ConvexGeometry(points);
}

/** Outline of a sticker: the plastic's own face with the same border on every side, corners rounded. */
export function stickerOutline(model: OctaModel, body: ConvexPolyhedron, face: number): { b: PlaneBasis; outline: P2[] } | null {
  const f = body.faces.find((x) => samePlane(x.plane, model.faces[face], 1e-6));
  if (!f) return null;
  const b = planeBasis(body.vertices[f.verts[0]], f.plane.n);
  const ring = f.verts.map((v) => to2D(b, body.vertices[v]));
  const { spec, mm } = model;
  const cut = spec.small && signedArea(ring) < spec.small.below * mm * mm ? spec.small : spec;
  const border = cut.borderMm * mm;
  for (const [part, corner] of [[1, 1], [1, 0.5], [1, 0.2], [0.75, 0.2], [0.5, 0.1]]) {
    const r = cut.cornerMm * corner * mm;
    const core = insetConvex(ring, border * part + r);
    if (core) return { b, outline: roundConvex(core, r, 4) };
  }
  return null;
}

function flatGeometry(poly: ConvexPolyhedron): THREE.BufferGeometry {
  const at: number[] = [];
  const push = (v: Vec3) => at.push(v[0], v[1], v[2]);
  for (const f of poly.faces) {
    for (let k = 1; k + 1 < f.verts.length; k++) [0, k, k + 1].forEach((i) => push(poly.vertices[f.verts[i]]));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface PieceGeometry {
  readonly body: THREE.BufferGeometry;
  /** Stickers, or the caps of a stickerless piece, which are darkened by `shade` on their walls. */
  readonly stickers: readonly { readonly face: number; readonly geometry: THREE.BufferGeometry; readonly shade?: number }[];
}

export function pieceGeometry(model: OctaModel, piece: OctaPiece): PieceGeometry {
  const body = shrink(model, piece);
  if (!piece.stickers.length) return { body: flatGeometry(body), stickers: [] };
  if (model.spec.stickerless) {
    const core = corePolyhedron(model, body);
    return { body: core ? bodyGeometry(model, core) : flatGeometry(body), stickers: capGeometries(model, piece.atom, body, piece.stickers.map((s) => s.face)) };
  }
  return {
    body: bodyGeometry(model, body),
    stickers: piece.stickers.flatMap((s) => {
      const o = stickerOutline(model, body, s.face);
      return o ? [{ face: s.face, geometry: buildVinylStickerGeometry(o.b, o.outline, LOOK.stickerLiftMm * model.mm) }] : [];
    }),
  };
}

export interface OctaVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly pick: THREE.Mesh | null;
  readonly body: THREE.MeshPhysicalMaterial;
  readonly stickers: readonly THREE.MeshPhysicalMaterial[];
}

const plastic = () =>
  new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor, roughness: 0.42, metalness: 0, specularIntensity: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 0.7,
  });
const vinyl = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.45, metalness: 0, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
/** Coloured and pale plastic of a stickerless puzzle. */
const moulded = (color: number, shade = 1) => {
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.38, metalness: 0, specularIntensity: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 0.7,
  });
  m.color.multiplyScalar(shade);
  return m;
};
const PICK = new THREE.MeshBasicMaterial();

export function buildVisuals(model: OctaModel): OctaVisual[] {
  const open = model.spec.stickerless;
  const core = () => (open ? moulded(open.coreColor) : plastic());
  const inside = core();
  return model.pieces.map((piece) => {
    const geo = pieceGeometry(model, piece);
    const group = new THREE.Group();
    const surface = piece.id < model.surface;
    group.name = `octa-${surface ? 'piece' : 'inside'}-${piece.id}`;
    const body = surface ? core() : inside;
    group.add(new THREE.Mesh(geo.body, body));
    const filling = slitFilling(model, piece);
    if (filling) group.add(new THREE.Mesh(flatGeometry(filling), body));
    const stickers = geo.stickers.map((s) => {
      const colour = model.spec.faces[s.face].color;
      const m = open ? moulded(colour, s.shade) : vinyl(colour);
      group.add(new THREE.Mesh(s.geometry, m));
      return m;
    });
    let pick: THREE.Mesh | null = null;
    if (surface) {
      pick = new THREE.Mesh(flatGeometry(piece.atom), PICK);
      pick.layers.set(PICK_LAYER);
      pick.userData.pieceId = piece.id;
      group.add(pick);
    }
    return { id: piece.id, group, pick, body, stickers };
  });
}

export function placeVisual(v: OctaVisual, m: Mat3): void {
  v.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
}

export type Highlight = 'none' | 'moving' | 'blocker';
export function highlight(v: OctaVisual, how: Highlight): void {
  if (!v.pick) return;
  v.body.emissive.setHex(how === 'blocker' ? 0x551818 : how === 'moving' ? 0x2a2f3a : 0);
  for (const s of v.stickers) s.emissive.setHex(how === 'blocker' ? 0x451212 : how === 'moving' ? 0x1e1e1e : 0);
}
