/** Three.js meshes of the pieces: plastic and stickers in one geometry, each with its own material. */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import { SILVER_STICKER } from '../../render/silver';
import type { Model } from '../model';
import { type BuiltPiece, INK, STAR, buildPieces } from './csg';

/** Radius of every puzzle on the stage. */
export const STAGE_RADIUS = 1.62;

export interface PieceVisual {
  readonly id: number;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial[]>;
}

export interface SceneAssets {
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
}

const m4 = new THREE.Matrix4();
export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(m4);
}

export async function loadPieces(model: Model): Promise<BuiltPiece[]> {
  return baked('assorted', model.spec.id, async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces);
  });
}

export function buildVisuals(model: Model, built: readonly BuiltPiece[]): SceneAssets {
  const { look, colors, body, star } = model.spec;
  const root = new THREE.Group();
  const size = STAGE_RADIUS / (model.spec.sculpt?.reach ?? model.radius);
  root.scale.setScalar(size);
  const plastic = new THREE.Color(look.plastic);
  const inks = colors.map((c) => new THREE.Color(c));
  const starColor = new THREE.Color(star?.color ?? look.plastic);
  const colorOf = (tag: number) => (tag < 0 ? plastic : tag === STAR ? starColor : tag >= INK ? inks[tag - INK] : inks[body[tag].color]);
  const bodyLook: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85, ...(look.metal ? { roughness: 0.2, metalness: 0.85, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.3 } : {}) };
  const fade = look.fade?.map(([y, c]) => ({ y, color: new THREE.Color(c) }));
  const faded = (y: number): THREE.Color => {
    const i = Math.max(1, fade!.findIndex((f, k) => k > 0 && (y < f.y || k === fade!.length - 1)));
    const [a, b] = [fade![i - 1], fade![i]];
    return a.color.clone().lerp(b.color, Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))));
  };
  
  const meshes = built.map((b) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
    const color = new Float32Array(b.positions.length);
    b.paint.forEach((face, i) => (fade ? faded(b.positions[3 * i + 1]) : colorOf(face)).toArray(color, 3 * i));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(new THREE.BufferAttribute(b.indices, 1));
    g.addGroup(0, b.stickersFrom, 0);
    if (b.stickersFrom < b.indices.length) g.addGroup(b.stickersFrom, b.indices.length - b.stickersFrom, 1);
    const mesh = new THREE.Mesh(g, [new THREE.MeshPhysicalMaterial(bodyLook), new THREE.MeshPhysicalMaterial(look.silver ? SILVER_STICKER : bodyLook)]);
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
