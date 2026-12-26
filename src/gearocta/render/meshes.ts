import * as THREE from 'three';
import { type Mat3, dot, mat3Vec } from '../../puzzle/vec';
import type { MeshData } from '../../render/fillet';
import { INSIDE, LOOK, VIEW_RADIUS } from '../config';
import { CORNER_AXIS, CORNER_SLOTS, type CornerId, EDGE_SLOTS, FACE_SLOTS } from '../geometry';
import { FACES, PIECES, faceAt } from '../pieces';
import type { GearOctaGeometry, PartGeometry } from './solids';

export const PICK_LAYER = 1;

export interface GearOctaVisual {
  readonly group: THREE.Group;
  readonly pick: THREE.Mesh;
  readonly body: THREE.MeshPhysicalMaterial;
  readonly stickers: readonly THREE.MeshPhysicalMaterial[];
}
export interface GearOctaVisuals {
  /** Pieces of the puzzle, by id. */
  readonly pieces: readonly GearOctaVisual[];
  /** The plates under the gears. They go round with a turn and look the same afterwards, so they belong to slots. */
  readonly carriers: readonly { readonly visual: GearOctaVisual; readonly frame: Mat3; readonly on: (c: CornerId) => boolean }[];
  readonly core: THREE.Mesh;
}

/** Many separate pieces of plastic, only the colour of their glow changes. */
const plastic = () =>
  new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor, roughness: 0.4, metalness: 0, specularIntensity: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.22, envMapIntensity: 0.75,
  });
const vinyl = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.45, metalness: 0, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
const PICK = new THREE.MeshBasicMaterial();

function geometry(m: MeshData, normals?: Float32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions.map((v) => v * VIEW_RADIUS), 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  if (normals) g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return g;
}

export function buildVisuals(geo: GearOctaGeometry): GearOctaVisuals {
  const shared = new Map<PartGeometry, { body: THREE.BufferGeometry; pick: THREE.BufferGeometry; stickers: THREE.BufferGeometry[] }>();
  const build = (part: PartGeometry, home: Mat3, name: string): GearOctaVisual => {
    let g = shared.get(part);
    if (!g) {
      const flat = (s: PartGeometry['stickers'][number]) => Float32Array.from({ length: s.positions.length }, (_, i) => s.normal[i % 3]);
      g = { body: geometry(part.body, part.body.normals), pick: geometry(part.pick), stickers: part.stickers.map((s) => geometry(s, flat(s))) };
      shared.set(part, g);
    }
    const group = new THREE.Group();
    group.name = name;
    const body = plastic();
    group.add(new THREE.Mesh(g.body, body));
    const stickers = part.stickers.map((s, i) => {
      const m = vinyl(FACES[faceAt(mat3Vec(home, s.normal))].color);
      group.add(new THREE.Mesh(g.stickers[i], m));
      return m;
    });
    const pick = new THREE.Mesh(g.pick, PICK);
    pick.layers.set(PICK_LAYER);
    group.add(pick);
    place(group, home);
    return { group, pick, body, stickers };
  };
  const pieces = PIECES.map((p) => {
    const [part, slots] = p.kind === 'corner' ? [geo.cornerGear, CORNER_SLOTS] : p.kind === 'edge' ? [geo.edgeGear, EDGE_SLOTS] : [geo.face, FACE_SLOTS];
    return build(part, slots[p.home].frame, `gearocta-${p.kind}-${p.name}`);
  });
  const carriers = [
    ...CORNER_SLOTS.map((s) => ({ s, part: geo.cornerCarrier })),
    ...EDGE_SLOTS.map((s) => ({ s, part: geo.edgeCarrier })),
  ].map(({ s, part }) => ({ visual: build(part, s.frame, `gearocta-carrier-${s.id}`), frame: s.frame, on: (c: CornerId) => dot(CORNER_AXIS[c], s.dir) > 0.3 }));
  const core = new THREE.Mesh(new THREE.SphereGeometry(INSIDE.core * VIEW_RADIUS, 48, 32), new THREE.MeshBasicMaterial({ color: 0x050506 }));
  core.name = 'gearocta-core';
  return { pieces, carriers, core };
}

const M4 = new THREE.Matrix4();
export function place(group: THREE.Object3D, m: Mat3): void {
  group.quaternion.setFromRotationMatrix(M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
}

export function highlight(v: GearOctaVisual, on: boolean): void {
  v.body.emissive.setHex(on ? 0x23272f : 0);
  for (const s of v.stickers) s.emissive.setHex(on ? 0x1e1e1e : 0);
}
