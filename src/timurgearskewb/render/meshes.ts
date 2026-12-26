import * as THREE from 'three';
import { type Mat3, mat3Vec } from '../../puzzle/vec';
import type { MeshData } from '../../render/fillet';
import { BODIES, type Body } from '../bodies';
import { COLORS, INSIDE, LOOK, SCENE_SCALE } from '../config';
import { faceOf } from '../geometry';
import type { PartGeometry, SkewbGeometry } from './solids';

export const PICK_LAYER = 1;

export interface BodyVisual extends Body {
  readonly group: THREE.Group;
  readonly pick: THREE.Mesh;
  readonly plastic: THREE.MeshPhysicalMaterial;
  readonly stickers: readonly THREE.MeshPhysicalMaterial[];
}
export interface SkewbVisuals {
  readonly bodies: readonly BodyVisual[];
  readonly core: THREE.Mesh;
}

/**
 * Little light finds its way down between the posts. How much is looked up by the depth under the cube's surface, which
 * `geometry` stores as the first texture coordinate (0 at the surface, 1 at half an edge below it).
 */
const SHADE = (() => {
  const data = new Uint8Array(4 * 64);
  for (let i = 0; i < 64; i++) data.fill(Math.round(255 * (0.05 + 0.95 * Math.exp(-(((i / 63) * 5) ** 1.3)))), 4 * i, 4 * i + 4);
  const t = new THREE.DataTexture(data, 64, 1);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const depthOf = (p: Float32Array): Float32Array =>
  Float32Array.from({ length: (p.length / 3) * 2 }, (_, i) => (i % 2 ? 0.5 : Math.max(0, 1 - Math.max(...[0, 1, 2].map((k) => Math.abs(p[1.5 * i + k]))))));

/** Moulded black plastic: a soft shine along the rounded edges. */
const plastic = () =>
  new THREE.MeshPhysicalMaterial({
    aoMap: SHADE,
    color: LOOK.bodyColor, roughness: 0.38, metalness: 0, specularIntensity: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 0.9,
  });
const vinyl = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.45, metalness: 0, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
const PICK = new THREE.MeshBasicMaterial();

function geometry(m: MeshData, normals?: Float32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions.map((v) => v * SCENE_SCALE), 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  if (normals) g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(depthOf(m.positions), 2));
  return g;
}

export function buildVisuals(geo: SkewbGeometry): SkewbVisuals {
  const shared = new Map<PartGeometry, { body: THREE.BufferGeometry; pick: THREE.BufferGeometry; stickers: THREE.BufferGeometry[] }>();
  const bodies = BODIES.map((b): BodyVisual => {
    const part = geo[b.part];
    let g = shared.get(part);
    if (!g) {
      const flat = (s: PartGeometry['stickers'][number]) => Float32Array.from({ length: s.positions.length }, (_, i) => s.normal[i % 3]);
      g = { body: geometry(part.body, part.body.normals), pick: geometry(part.pick), stickers: part.stickers.map((s) => geometry(s, flat(s))) };
      shared.set(part, g);
    }
    const group = new THREE.Group();
    group.name = `timurgearskewb-${b.part}-${b.piece}`;
    const body = plastic();
    group.add(new THREE.Mesh(g.body, body));
    const stickers = part.stickers.map((s, i) => {
      const m = vinyl(COLORS[faceOf(mat3Vec(b.home, s.normal))]);
      group.add(new THREE.Mesh(g.stickers[i], m));
      return m;
    });
    const pick = new THREE.Mesh(g.pick, PICK);
    pick.layers.set(PICK_LAYER);
    pick.userData.piece = b.piece;
    group.add(pick);
    place(group, b.home);
    return { ...b, group, pick, plastic: body, stickers };
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(INSIDE.core * SCENE_SCALE, 64, 48), plastic());
  core.geometry.setAttribute('uv', new THREE.BufferAttribute(depthOf(core.geometry.getAttribute('position').array as Float32Array), 2));
  core.name = 'timurgearskewb-core';
  return { bodies, core };
}

const M4 = new THREE.Matrix4();
export function place(group: THREE.Object3D, m: Mat3): void {
  group.quaternion.setFromRotationMatrix(M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
}

export function highlight(v: BodyVisual, on: boolean): void {
  v.plastic.emissive.setHex(on ? 0x23272f : 0);
  for (const s of v.stickers) s.emissive.setHex(on ? 0x1e1e1e : 0);
}
