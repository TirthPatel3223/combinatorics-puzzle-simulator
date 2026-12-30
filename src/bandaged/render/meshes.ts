/** Three.js meshes of the pieces: plastic and stickers in one geometry, each with its own material. */

import * as THREE from 'three';
import type { Model } from '../model';
import type { Spec } from '../spec';
import type { Motion } from '../state';
import type { BuiltPiece } from './build';
import { SILVER_STICKER } from '../../render/silver';

/** Radius of every puzzle on the stage. */
export const STAGE_RADIUS = 1.62;
const GROOVE = new THREE.Color('#141517');

export interface PieceVisual {
  readonly id: number;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial[]>;
}

export interface SceneAssets {
  /** The puzzle's own coordinates, in cubies. */
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
}

const m4 = new THREE.Matrix4();
export function place({ r, t }: Motion, mesh: THREE.Object3D): void {
  m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1);
  mesh.quaternion.setFromRotationMatrix(m4);
  mesh.position.set(...t);
}

export function buildVisuals(model: Model, built: readonly BuiltPiece[]): SceneAssets {
  const { look, colors, middle } = model.spec;
  const root = new THREE.Group();
  const size = STAGE_RADIUS / model.radius;
  root.scale.setScalar(size);
  if (middle) root.position.set(...middle).multiplyScalar(-size);
  const plastic = new THREE.Color(look.plastic);
  const palette = colors.map((c) => new THREE.Color(c));
  const matte: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85 };
  const metal: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.3, metalness: 0.45, envMapIntensity: 1.15 };
  const visuals = built.map((b, id): PieceVisual => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
    const color = new Float32Array(b.positions.length);
    b.paint.forEach((c, i) => (c === -3 ? GROOVE : c < 0 ? plastic : palette[c]).toArray(color, 3 * i));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(new THREE.BufferAttribute(b.indices, 1));
    g.addGroup(0, b.stickersFrom, 0);
    if (b.stickersFrom < b.indices.length) g.addGroup(b.stickersFrom, b.indices.length - b.stickersFrom, 1);
    const mesh = new THREE.Mesh(g, [new THREE.MeshPhysicalMaterial(look.metal ? metal : matte), new THREE.MeshPhysicalMaterial(look.silver ? SILVER_STICKER : matte)]);
    mesh.userData.piece = id;
    root.add(mesh);
    return { id, mesh };
  });
  return { root, visuals };
}

const at = new THREE.Vector3();
/** Joined puzzles swing round each other; the stage follows them. */
export function recentre({ root, visuals }: SceneAssets, { bodies, balance }: Spec): void {
  if (!bodies || !balance) return;
  root.position.set(0, 0, 0);
  bodies.forEach((b, i) => {
    const { mesh } = visuals[b.core];
    root.position.addScaledVector(at.set(...b.centre).applyQuaternion(mesh.quaternion).add(mesh.position), -balance[i] * root.scale.x);
  });
}
