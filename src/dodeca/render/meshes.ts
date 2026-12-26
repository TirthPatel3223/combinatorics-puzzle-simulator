import type { ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { type Mat3, type Vec3, add, dot, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type Seam, type Soup, splitAt } from '../../render/split';
import { LOOK, VIEW_SCALE } from '../config';
import { type DodecaModel, zoneAt } from '../model';
import { type PieceSolid, buildSolid } from './csg';

export const PICK_LAYER = 1;

/** The solids, one per kind of piece. */
export function solidsOf(wasm: ManifoldToplevel, model: DodecaModel): PieceSolid[] {
  return model.kinds.map((kind) => {
    const { solid: whole } = model.pieces.find((p) => model.kinds[p.kind] === kind)!;
    const own = kind.faces.length === 3 ? model.spec.look.corners : undefined;
    const solid = own ? { ...whole, faces: whole.faces.map((f) => ({ ...f, d: f.d - own.low })) } : whole;
    const look = { ...model.spec.look, ...solid.look, ...(own && { edge: own.edge, rim: own.rim }) };
    return buildSolid(wasm, model, kind, solid, {
    gap: ((look.bare ? LOOK.gapBareMm : LOOK.gapMm) / 2) * model.mm,
    outer: look.groove,
    rim: look.edge,
    inner: 0,
    sticker: look.bare ? null : { border: look.border, rim: look.rim, corner: look.corner, lift: LOOK.stickerLiftMm * model.mm, small: LOOK.smallBorder },
    });
  });
}

export interface DodecaVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly pick: THREE.Mesh | null;
  readonly body: THREE.MeshPhysicalMaterial;
  readonly stickers: readonly THREE.MeshPhysicalMaterial[];
}

const plastic = (color: number, painted: boolean) =>
  new THREE.MeshPhysicalMaterial({
    color: painted ? 0xffffff : color, vertexColors: painted, roughness: 0.42, metalness: 0, specularIntensity: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 0.7,
  });
const vinyl = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.45, metalness: 0, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
const PICK = new THREE.MeshBasicMaterial();

/** Carries a list of points or directions by `m`, and scales it. */
export function carried(xs: Float32Array, m: Mat3, k: number): Float32Array {
  const out = new Float32Array(xs.length);
  for (let i = 0; i < xs.length; i += 3) {
    const [x, y, z] = [xs[i], xs[i + 1], xs[i + 2]];
    out[i] = k * (m[0] * x + m[1] * y + m[2] * z);
    out[i + 1] = k * (m[3] * x + m[4] * y + m[5] * z);
    out[i + 2] = k * (m[6] * x + m[7] * y + m[8] * z);
  }
  return out;
}
const triangles = (positions: Float32Array, normals: Float32Array | null): THREE.BufferGeometry => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (normals) geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geo;
};

/**
 * A bare piece is coloured through and through: every spot takes the colour of that one of the piece's own faces which it
 * is nearest to, so its walls are parted along planes from its edges to the middle of the puzzle.
 */
export function bareSoup(model: DodecaModel, kind: number, solid: PieceSolid): Soup {
  const normals = nearestFaces(model, kind);
  return splitAt(solid, normals.flatMap((a, i) => normals.slice(i + 1).map((b): Seam => (p) => dot(sub(a, b), p))));
}
/** A piece that shows no face has the colours of the faces over it. */
const nearestFaces = ({ kinds, spec }: DodecaModel, kind: number): Vec3[] => {
  const { faces } = kinds[kind];
  return (faces.length ? faces : spec.solid.faces.map((_, i) => i)).map((f) => scale(spec.solid.faces[f].n, 1 / spec.solid.faces[f].d));
};
/** Colour of every corner of that plastic. */
export function paint(model: DodecaModel, kind: number, soup: Soup, home: Mat3): Float32Array {
  const { spec } = model;
  const rgb = new Float32Array(soup.positions.length);
  const own = nearestFaces(model, kind).map((n) => ({ n, hue: new THREE.Color(spec.colours[zoneAt(spec, mat3Vec(home, n))]) }));
  for (let t = 0; t < rgb.length; t += 9) {
    const mid = [0, 1, 2].map((a) => soup.positions[t + a] + soup.positions[t + 3 + a] + soup.positions[t + 6 + a]) as unknown as Vec3;
    const { hue } = own.reduce((a, b) => (dot(b.n, mid) > dot(a.n, mid) ? b : a));
    for (let j = 0; j < 3; j++) rgb.set([hue.r, hue.g, hue.b], t + 3 * j);
  }
  return rgb;
}

/** The button on a kind of piece, if it has one: over the middle of the caps it lies in. */
export function knobOf(model: DodecaModel, kind: number): { readonly at: Vec3; readonly r: number } | null {
  const { knobs } = model.spec;
  const k = model.kinds[kind];
  if (!knobs || k.at.length !== knobs.count || !k.inside.length) return null;
  return { at: scale(normalize(k.inside.map((i) => model.caps[i].n).reduce(add)), 1 + knobs.out - knobs.r), r: knobs.r };
}

export function buildVisuals(model: DodecaModel, solids: readonly PieceSolid[]): DodecaVisual[] {
  const { spec } = model;
  // One geometry per kind and one group per piece: the home rotation sits between them.
  const bodies = solids.map((s) => triangles(carried(s.positions, [1, 0, 0, 0, 1, 0, 0, 0, 1], VIEW_SCALE), s.normals));
  const tiles = solids.map((s) => s.stickers.map((q) => triangles(carried(q.positions, [1, 0, 0, 0, 1, 0, 0, 0, 1], VIEW_SCALE), q.normals)));
  const soups = solids.map((s, kind) => (spec.look.bare ? bareSoup(model, kind, s) : null));
  const bares = soups.map((s) => s && triangles(carried(s.positions, [1, 0, 0, 0, 1, 0, 0, 0, 1], VIEW_SCALE), s.normals));
  const picks = solids.map((s) => triangles(carried(s.pick, [1, 0, 0, 0, 1, 0, 0, 0, 1], VIEW_SCALE), null));
  const hidden = plastic(spec.look.body, false);
  return model.pieces.map((piece) => {
    const solid = solids[piece.kind];
    const group = new THREE.Group();
    group.name = `dodeca-piece-${piece.id}`;
    const home = new THREE.Group();
    home.quaternion.setFromRotationMatrix(matrix4(piece.home));
    group.add(home);
    const shown = piece.id < model.surface;
    const soup = soups[piece.kind];
    let geo = bodies[piece.kind];
    if (soup) {
      geo = bares[piece.kind]!.clone();
      geo.setAttribute('color', new THREE.BufferAttribute(paint(model, piece.kind, soup, piece.home), 3));
    }
    const body = shown || soup ? plastic(spec.look.body, soup !== null) : hidden;
    home.add(new THREE.Mesh(geo, body));
    const stickers = solid.stickers.map((s, i) => {
      const at = mat3Vec(piece.home, [0, 1, 2].map((a) => (s.positions[a] + s.positions[3 + a] + s.positions[6 + a]) / 3) as unknown as Vec3);
      const mat = vinyl(spec.colours[zoneAt(spec, at)]);
      home.add(new THREE.Mesh(tiles[piece.kind][i], mat));
      return mat;
    });
    const knob = knobOf(model, piece.kind);
    if (knob) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(knob.r * VIEW_SCALE, 32, 20), body);
      mesh.position.set(knob.at[0] * VIEW_SCALE, knob.at[1] * VIEW_SCALE, knob.at[2] * VIEW_SCALE);
      home.add(mesh);
    }
    let pick: THREE.Mesh | null = null;
    if (shown) {
      pick = new THREE.Mesh(picks[piece.kind], PICK);
      pick.layers.set(PICK_LAYER);
      pick.userData.pieceId = piece.id;
      home.add(pick);
    }
    return { id: piece.id, group, pick, body, stickers };
  });
}

const matrix4 = (m: Mat3) => new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
export function placeVisual(v: DodecaVisual, m: Mat3): void {
  v.group.quaternion.setFromRotationMatrix(matrix4(m));
}

export type Highlight = 'none' | 'moving' | 'blocker';
export function highlight(v: DodecaVisual, how: Highlight): void {
  if (!v.pick) return;
  v.body.emissive.setHex(how === 'blocker' ? 0x551818 : how === 'moving' ? 0x2a2f3a : 0);
  for (const s of v.stickers) s.emissive.setHex(how === 'blocker' ? 0x451212 : how === 'moving' ? 0x1e1e1e : 0);
}
