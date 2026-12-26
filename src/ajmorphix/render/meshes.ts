/**
 * Three.js geometry and piece-visual assembly for the AJ Clover Mastermorphix Plus.
 *
 * Builds the seven canonical rounded CSG shapes once and instantiates every piece.
 */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import type { BodyData } from '../../render/fillet';
import { loadManifoldKernel } from '../../render/manifold';
import { FACE_COLORS, LOOK } from '../config';
import { FACE_NAMES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import { type BuiltShape, type StickerData, buildShapeCsg } from './csg';

export interface PieceVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface AjMorphixSceneAssets {
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
  dispose(): void;
}

const m4 = new THREE.Matrix4();

export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(m4);
}

function geometryOf(b: BodyData | StickerData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
  g.setIndex(new THREE.BufferAttribute(b.indices, 1));
  g.computeBoundingSphere();
  return g;
}

export async function loadAjMorphixShapes(): Promise<BuiltShape[]> {
  return baked('ajmorphix', 'aj-clover-mastermorphix-plus', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildPieceVisuals(shapes: readonly BuiltShape[]): AjMorphixSceneAssets {
  const root = new THREE.Group();
  const bodies = shapes.map((s) => geometryOf(s.body));
  const stickerMaps = shapes.map((s) => new Map(s.stickers.map((st) => [st.face, geometryOf(st)])));

  const visuals: PieceVisual[] = PIECES.map((piece, id) => {
    const group = new THREE.Group();
    const shape = SHAPES[piece.shape];
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.plasticColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    group.add(new THREE.Mesh(bodies[piece.shape], bodyMaterial));

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    shape.faces.forEach((f, idx) => {
      const geo = stickerMaps[piece.shape].get(f);
      if (!geo) return;
      const mat = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[FACE_NAMES[piece.colors[idx]]],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      });
      stickerMaterials.push(mat);
      group.add(new THREE.Mesh(geo, mat));
    });

    root.add(group);
    return { id, group, bodyMaterial, stickerMaterials };
  });

  return {
    root,
    visuals,
    dispose() {
      bodies.forEach((g) => g.dispose());
      stickerMaps.forEach((m) => m.forEach((g) => g.dispose()));
      visuals.forEach((v) => {
        v.bodyMaterial.dispose();
        v.stickerMaterials.forEach((m) => m.dispose());
      });
    },
  };
}
