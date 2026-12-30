/** Three.js meshes of the pieces: plastic and stickers in one geometry, each with its own material. */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import { SILVER_STICKER } from '../../render/silver';
import type { Model } from '../model';
import { paletteOf } from '../parts';
import { type BuiltPiece, buildPieces } from './csg';

/** Radius of every puzzle on the stage. */
export const STAGE_RADIUS = 1.62;

export interface PieceVisual {
  readonly id: number;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial[]>;
}

export interface SceneAssets {
  /** The mechanism's frame: its centre lies off the middle of the stage on the shifted puzzles. */
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
}

const m4 = new THREE.Matrix4();
export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(m4);
}

export async function loadPieces(model: Model): Promise<BuiltPiece[]> {
  return baked('shapemods', model.spec.id, async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces);
  });
}

export function buildVisuals(model: Model, built: readonly BuiltPiece[]): SceneAssets {
  const { look, middle } = model.spec;
  const root = new THREE.Group();
  const size = STAGE_RADIUS / model.radius;
  root.scale.setScalar(size);
  if (middle) root.position.set(...middle).multiplyScalar(-size);
  const plastic = new THREE.Color(look.plastic);
  const palette = paletteOf(model.spec).map((c) => new THREE.Color(c));
  const bodyLook: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85 };
  const stickerLook: THREE.MeshPhysicalMaterialParameters = look.silver ? SILVER_STICKER : look.metal ? { vertexColors: true, roughness: 0.32, metalness: 0.35, envMapIntensity: 1.1 } : bodyLook;

  const meshes = built.map((b) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
    const color = new Float32Array(b.positions.length);
    b.paint.forEach((face, i) => (face < 0 ? plastic : palette[face]).toArray(color, 3 * i));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(new THREE.BufferAttribute(b.indices, 1));
    g.addGroup(0, b.stickersFrom, 0);
    if (b.stickersFrom < b.indices.length) g.addGroup(b.stickersFrom, b.indices.length - b.stickersFrom, 1);
    const mesh = new THREE.Mesh(g, [new THREE.MeshPhysicalMaterial(look.skin === 'none' ? stickerLook : bodyLook), new THREE.MeshPhysicalMaterial(stickerLook)]);
    root.add(mesh);
    return mesh;
  });
  const visuals = model.pieces.map((_, id) => {
    meshes[id].userData.piece = id;
    return { id, mesh: meshes[id] };
  });
  if (model.core) meshes[model.pieces.length].name = 'core';
  return { root, visuals };
}
