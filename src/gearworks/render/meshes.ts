import * as THREE from 'three';
import { mat3Vec } from '../../puzzle/vec';
import type { MeshData } from '../../render/fillet';
import type { Body, Machine, Pose } from '../machine';
import { type GearworkSpec, colourOf } from '../specs';
import type { GearworkGeometry, PartGeometry } from './solids';

export const PICK_LAYER = 1;
export interface BodyVisual extends Body {
  readonly group: THREE.Group;
  readonly pick: THREE.Mesh;
  readonly plastic: THREE.MeshPhysicalMaterial;
  readonly stickers: readonly THREE.MeshPhysicalMaterial[];
}
export interface GearworkVisuals {
  readonly bodies: readonly BodyVisual[];
  readonly core: THREE.Mesh;
  readonly scale: number;
}

/** Little light finds its way down between the teeth: looked up by the depth under the surface, 0 to half an edge. */
const SHADE = (() => {
  const data = new Uint8Array(4 * 64);
  for (let i = 0; i < 64; i++) data.fill(Math.round(255 * (0.05 + 0.95 * Math.exp(-(((i / 63) * 5) ** 1.3)))), 4 * i, 4 * i + 4);
  const t = new THREE.DataTexture(data, 64, 1);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const plastic = () =>
  new THREE.MeshPhysicalMaterial({
    aoMap: SHADE, color: 0x15161a, roughness: 0.38, metalness: 0, specularIntensity: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 0.9,
  });
const vinyl = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.45, metalness: 0, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
const PICK = new THREE.MeshBasicMaterial();

export function buildVisuals(spec: GearworkSpec, machine: Machine, geo: GearworkGeometry): GearworkVisuals {
  const { scale } = spec.look;
  const round = spec.body.kind === 'shift' && !!spec.body.ball;
  const depth = (p: ArrayLike<number>, i: number): number =>
    Math.max(0, 1 - (round ? Math.hypot(p[i], p[i + 1], p[i + 2]) : Math.max(Math.abs(p[i]), Math.abs(p[i + 1]), Math.abs(p[i + 2]))));
  const geometry = (m: MeshData, normals?: Float32Array): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.positions.map((v) => v * scale), 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    if (normals) g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: (m.positions.length / 3) * 2 }, (_, i) => (i % 2 ? 0.5 : depth(m.positions, 1.5 * i))), 2));
    return g;
  };
  const shared = new Map<PartGeometry, { body: THREE.BufferGeometry; pick: THREE.BufferGeometry; stickers: THREE.BufferGeometry[] }>();
  const solved = machine.solved();
  const bodies = machine.bodies.map((b): BodyVisual => {
    const part = geo[b.part];
    let g = shared.get(part);
    if (!g) {
      const normals = (s: PartGeometry['stickers'][number]) => s.normals ?? Float32Array.from({ length: s.positions.length }, (_, i) => s.normal[i % 3]);
      g = { body: geometry(part.body, part.body.normals), pick: geometry(part.pick), stickers: part.stickers.map((s) => geometry(s, normals(s))) };
      shared.set(part, g);
    }
    const group = new THREE.Group();
    group.name = `gearworks-${b.part}-${b.id}`;
    const body = plastic();
    group.add(new THREE.Mesh(g.body, body));
    const home = machine.place(solved, b.id);
    const stickers = part.stickers.map((s, i) => {
      const m = vinyl(colourOf(spec.look, mat3Vec(home.m, s.normal)));
      group.add(new THREE.Mesh(g.stickers[i], m));
      return m;
    });
    const pick = new THREE.Mesh(g.pick, PICK);
    pick.layers.set(PICK_LAYER);
    pick.userData.body = b.id;
    group.add(pick);
    stand(group, home, scale);
    return { ...b, group, pick, plastic: body, stickers };
  });
  // What is seen between the gears: a dark ball that does not move.
  const core = new THREE.Mesh(new THREE.SphereGeometry((spec.look.inner - 0.03) * scale, 64, 48), plastic());
  const at = core.geometry.getAttribute('position').array.map((v) => v / scale);
  core.geometry.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: (at.length / 3) * 2 }, (_, i) => (i % 2 ? 0.5 : depth(at, 1.5 * i))), 2));
  Object.assign(core.material, { clearcoat: 0, roughness: 0.8, specularIntensity: 0.2 });
  core.name = 'gearworks-core';
  return { bodies, core, scale };
}

const M4 = new THREE.Matrix4();
export function stand(group: THREE.Object3D, { m, at }: Pose, scale: number): void {
  group.quaternion.setFromRotationMatrix(M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
  if (at) group.position.set(at[0], at[1], at[2]).multiplyScalar(scale);
  else group.position.set(0, 0, 0);
}

export function highlight(v: BodyVisual, on: boolean): void {
  v.plastic.emissive.setHex(on ? 0x23272f : 0);
  for (const s of v.stickers) s.emissive.setHex(on ? 0x1e1e1e : 0);
}
