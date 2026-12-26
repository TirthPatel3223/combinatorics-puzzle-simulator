/**
 * Three.js assembly for the LimCube Dreidel: the 8 canonical shapes are built once (rounded plastic
 * body plus matte vinyl stickers); all 123 pieces share those geometries and keep their own
 * materials, so hover and blocked highlights are cheap.
 */

import * as THREE from 'three';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import type { BodyData } from '../../render/fillet';
import { loadManifoldKernel } from '../../render/manifold';
import { FACE_COLORS, LOOK } from '../config';
import type { DreidelModel } from '../pieces';
import { type BuiltShape, type StickerData, buildShape } from './csg';

export interface PieceVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly body: THREE.Mesh;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface DreidelAssets {
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
  dispose(): void;
}

const m4 = new THREE.Matrix4();

export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(m4);
}

function bodyGeometry(b: BodyData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
  g.setIndex(new THREE.BufferAttribute(b.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function stickerGeometry(s: StickerData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3));
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  g.computeBoundingSphere();
  return g;
}

export async function loadDreidelShapes(model: DreidelModel): Promise<readonly BuiltShape[]> {
  return baked('dreidel', 'limcube-3x3-dreidel', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return model.shapes.map((s) => buildShape(wasm, s));
  });
}

export function buildPieceVisuals(model: DreidelModel, built: readonly BuiltShape[]): DreidelAssets {
  const root = new THREE.Group();
  const bodies = built.map((s) => bodyGeometry(s.body));
  const stickerMaps = built.map((s) => new Map(s.stickers.map((st) => [st.face, stickerGeometry(st)])));

  const visuals: PieceVisual[] = model.pieces.map((piece, id) => {
    const group = new THREE.Group();
    const isCore = piece.kind === 'core';
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: isCore ? LOOK.coreColor : LOOK.plasticColor,
      roughness: 0.4,
      metalness: 0.02,
      specularIntensity: 0.4,
      clearcoat: 0.22,
      clearcoatRoughness: 0.34,
    });
    const body = new THREE.Mesh(bodies[piece.shape], bodyMaterial);
    body.userData.pieceId = id;
    group.add(body);

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const s of piece.stickers) {
      const geo = stickerMaps[piece.shape].get(s.face);
      if (!geo) continue;
      const mat = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[s.color],
        roughness: 0.5,
        metalness: 0,
        specularIntensity: 0.32,
        clearcoat: 0.12,
        clearcoatRoughness: 0.5,
      });
      stickerMaterials.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.pieceId = id;
      group.add(mesh);
    }
    root.add(group);
    return { id, group, body, bodyMaterial, stickerMaterials };
  });

  return {
    root,
    visuals,
    dispose() {
      bodies.forEach((g) => g.dispose());
      stickerMaps.forEach((m) => m.forEach((g) => g.dispose()));
      for (const v of visuals) {
        v.bodyMaterial.dispose();
        v.stickerMaterials.forEach((m) => m.dispose());
      }
    },
  };
}
