/**
 * Three.js geometry and piece-visual assembly for the VeryPuzzle Clover Octahedron.
 *
 * Builds the canonical rounded CSG shapes once and instantiates every piece.
 */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import type { BodyData } from '../../render/fillet';
import { loadManifoldKernel } from '../../render/manifold';
import { CORE_RADIUS, FACE_COLORS, LOOK, SCENE_SCALE } from '../config';
import { PIECES, SHAPES } from '../pieces';
import { type BuiltShape, type StickerData, buildShapeCsg } from './csg';

export interface PieceVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly body: THREE.Mesh;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface CloverOctSceneAssets {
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

export async function loadCloverOctShapes(): Promise<BuiltShape[]> {
  return baked('cloveroctahedron', 'verypuzzle-clover-octahedron', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildPieceVisuals(shapes: readonly BuiltShape[]): CloverOctSceneAssets {
  const root = new THREE.Group();
  root.scale.setScalar(SCENE_SCALE);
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
    const body = new THREE.Mesh(bodies[piece.shape], bodyMaterial);
    body.userData.piece = id;
    group.add(body);

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    shape.faces.forEach((f, idx) => {
      const geo = stickerMaps[piece.shape].get(f);
      if (!geo) return;
      const mat = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[piece.colors[idx]],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        // Keeps the plastic just beneath from showing through on faces seen at a slant.
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      stickerMaterials.push(mat);
      group.add(new THREE.Mesh(geo, mat));
    });

    root.add(group);
    return { id, group, body, bodyMaterial, stickerMaterials };
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(CORE_RADIUS, 64, 40),
    new THREE.MeshPhysicalMaterial({ color: LOOK.plasticColor, roughness: 0.55, specularIntensity: 0.3 }),
  );
  core.name = 'core';
  root.add(core);

  return {
    root,
    visuals,
    dispose() {
      core.geometry.dispose();
      core.material.dispose();
      bodies.forEach((g) => g.dispose());
      stickerMaps.forEach((m) => m.forEach((g) => g.dispose()));
      visuals.forEach((v) => {
        v.bodyMaterial.dispose();
        v.stickerMaterials.forEach((m) => m.dispose());
      });
    },
  };
}
