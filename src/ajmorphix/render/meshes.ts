/**
 * Three.js geometry and piece-visual assembly for the AJ Clover Mastermorphix Plus.
 *
 * Builds the canonical rounded CSG shapes once and instantiates every moving piece, plus the fixed
 * black central cell.
 */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import { loadManifoldKernel } from '../../render/manifold';
import { FACE_COLORS, LOOK } from '../config';
import { FACE_NAMES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import { type BuiltShape, type StickerData, buildCoreSolid, buildShapeCsg } from './csg';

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

export interface LoadedShapes {
  readonly shapes: readonly BuiltShape[];
  readonly core: BodyData;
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

export async function loadAjMorphixShapes(): Promise<LoadedShapes> {
  const wasm = await loadManifoldKernel(wasmUrl);
  return { shapes: SHAPES.map((_, i) => buildShapeCsg(wasm, i)), core: buildCoreSolid(wasm) };
}

export function buildPieceVisuals(loaded: LoadedShapes): AjMorphixSceneAssets {
  const root = new THREE.Group();
  const bodies = loaded.shapes.map((s) => geometryOf(s.body));
  const stickerMaps = loaded.shapes.map((s) => new Map(s.stickers.map((st) => [st.face, geometryOf(st)])));

  const coreGeo = geometryOf(loaded.core);
  const coreMat = new THREE.MeshPhysicalMaterial({ color: LOOK.plasticColor, roughness: 0.48, metalness: 0.02 });
  root.add(new THREE.Mesh(coreGeo, coreMat));

  const visuals: PieceVisual[] = PIECES.map((piece, id) => {
    const group = new THREE.Group();
    const shape = SHAPES[piece.shape];
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.plasticColor,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
    });
    group.add(new THREE.Mesh(bodies[piece.shape], bodyMaterial));

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    shape.faces.forEach((f, idx) => {
      const geo = stickerMaps[piece.shape].get(f);
      if (!geo) return;
      const mat = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[FACE_NAMES[piece.colors[idx]]],
        roughness: 0.22,
        metalness: 0.0,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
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
      coreGeo.dispose();
      coreMat.dispose();
      bodies.forEach((g) => g.dispose());
      stickerMaps.forEach((m) => m.forEach((g) => g.dispose()));
      visuals.forEach((v) => {
        v.bodyMaterial.dispose();
        v.stickerMaterials.forEach((m) => m.dispose());
      });
    },
  };
}
