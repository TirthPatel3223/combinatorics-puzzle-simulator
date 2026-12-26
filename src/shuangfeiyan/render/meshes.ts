/**
 * Three.js geometry and piece-visual assembly for the DaYan ShuangFeiYan Cube.
 *
 * Each of the 9 canonical shapes builds one rounded body geometry and its sticker geometries once;
 * all 86 moving pieces share those BufferGeometries while keeping per-piece materials for fast
 * hover and blocked-axis highlighting, plus a solid black internal core sphere.
 */

import * as THREE from 'three';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import type { BodyData } from '../../render/fillet';
import { loadManifoldKernel } from '../../render/manifold';
import { CORE_RADIUS, FACE_COLORS, LOOK } from '../config';
import { FACE_NAMES, type FaceName } from '../geometry';
import { PIECES, type PiecePlacement, type PieceShape, SHAPES } from '../pieces';
import { type BuiltShape, type StickerData, buildShapeCsg } from './csg';

export interface PieceVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface ShuangFeiYanSceneAssets {
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
  dispose(): void;
}

const m4 = new THREE.Matrix4();

export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(
    m[0], m[1], m[2], 0,
    m[3], m[4], m[5], 0,
    m[6], m[7], m[8], 0,
    0, 0, 0, 1,
  );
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

export async function loadShuangFeiYanShapes(): Promise<readonly BuiltShape[]> {
  return baked('shuangfeiyan', 'dayan-shuangfeiyan', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildGenericPieceVisuals(
  builtShapes: readonly BuiltShape[],
  shapeDefs: readonly PieceShape[],
  pieces: readonly PiecePlacement[],
  faceNames: readonly FaceName[],
  faceColors: Readonly<Record<FaceName, number>>,
  coreRadius: number,
  plasticColor: number,
): ShuangFeiYanSceneAssets {
  const root = new THREE.Group();
  const bodies = builtShapes.map((s) => bodyGeometry(s.body));
  const stickerMaps = builtShapes.map((s) => new Map(s.stickers.map((st) => [st.face, stickerGeometry(st)])));

  const coreGeo = new THREE.SphereGeometry(coreRadius + 0.008, 36, 24);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: plasticColor,
    roughness: 0.48,
    metalness: 0.02,
  });
  root.add(new THREE.Mesh(coreGeo, coreMat));

  const visuals: PieceVisual[] = pieces.map((piece, id) => {
    const group = new THREE.Group();
    const shape = shapeDefs[piece.shape];
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: plasticColor,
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
      const colorName = faceNames[piece.colors[idx]];
      const mat = new THREE.MeshPhysicalMaterial({
        color: faceColors[colorName],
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

export function buildPieceVisuals(shapes: readonly BuiltShape[]): ShuangFeiYanSceneAssets {
  return buildGenericPieceVisuals(shapes, SHAPES, PIECES, FACE_NAMES, FACE_COLORS, CORE_RADIUS, LOOK.plasticColor);
}
