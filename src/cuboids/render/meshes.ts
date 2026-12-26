import * as THREE from 'three';
import { LOOK, STICKER_PALETTES } from '../config';
import { type Box6, CUBE_GROUP, type FaceId, boxCenter } from '../geometry';
import { type CuboidModel, drawnBox } from '../model';
import { buildBigCubeAssets } from './bigCube';
import {
  type BodyMeshData,
  type CuboidGeometry,
  type PickMeshData,
  type StickerMeshData,
  buildCuboidGeometry,
  drawnSize,
  sizeKey,
} from './pieces';

/** Raycast-only layer (the camera never draws it; the picker queries only this layer). */
export const PICK_LAYER = 1;

export type HighlightMode = 'none' | 'moving' | 'blocker';

export interface CuboidVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshPhysicalMaterial;
  readonly stickerMats: THREE.MeshPhysicalMaterial[];
  /** Big cubes only (bigCube.ts), where `group` is not on the stage: draws the piece where `group` is. */
  place?(): void;
  /** Big cubes only: the highlight, as the materials are shared. */
  light?(mode: HighlightMode): void;
}

export interface CuboidSceneAssets {
  readonly visuals: CuboidVisual[];
  readonly coreMesh: THREE.Mesh | null;
  /** Big cubes only: what goes on the stage in place of the visuals' groups. */
  readonly root?: THREE.Group;
  dispose(): void;
}

function toBodyGeometry(data: BodyMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return g;
}

function toPickGeometry(data: PickMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  g.computeVertexNormals();
  return g;
}

function toStickerGeometry(data: StickerMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return g;
}

/** Build all piece visuals + optional core mesh, sharing BufferGeometries per shape signature. */
export function buildCuboidSceneAssets(model: CuboidModel, geo: CuboidGeometry): CuboidSceneAssets {
  const palette = STICKER_PALETTES[model.spec.palette ?? 'western'];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const bodyGeos = new Map<string, THREE.BufferGeometry>();
  const pickGeos = new Map<string, THREE.BufferGeometry>();
  const stickerGeos = new Map<string, Partial<Record<FaceId, THREE.BufferGeometry>>>();

  for (const [key, shape] of geo.shapes) {
    const bg = toBodyGeometry(shape.body);
    const pg = toPickGeometry(shape.pick);
    bodyGeos.set(key, bg);
    pickGeos.set(key, pg);
    ownedGeos.push(bg, pg);

    const sMap: Partial<Record<FaceId, THREE.BufferGeometry>> = {};
    for (const face of Object.keys(shape.stickers) as FaceId[]) {
      const sg = toStickerGeometry(shape.stickers[face]);
      sMap[face] = sg;
      ownedGeos.push(sg);
    }
    stickerGeos.set(key, sMap);
  }

  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  ownedMats.push(pickMat);

  const visuals: CuboidVisual[] = [];

  for (const piece of model.pieces) {
    const key = sizeKey(drawnSize(model, piece));
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: LOOK.bodyRoughness,
      metalness: 0.04,
      clearcoat: LOOK.bodyClearcoat,
      clearcoatRoughness: LOOK.bodyClearcoatRoughness,
    });
    ownedMats.push(bodyMat);

    const bodyMesh = new THREE.Mesh(bodyGeos.get(key)!, bodyMat);
    bodyMesh.userData.pieceId = piece.id;
    group.add(bodyMesh);

    const pickMesh = new THREE.Mesh(pickGeos.get(key)!, pickMat);
    pickMesh.layers.set(PICK_LAYER);
    pickMesh.userData.pieceId = piece.id;
    group.add(pickMesh);

    const sGeos = stickerGeos.get(key)!;
    const stickerMats: THREE.MeshPhysicalMaterial[] = [];
    for (const st of piece.stickers) {
      const smat = new THREE.MeshPhysicalMaterial({
        color: palette[st.color],
        roughness: LOOK.stickerRoughness,
        metalness: 0.0,
        clearcoat: LOOK.stickerClearcoat,
        clearcoatRoughness: LOOK.stickerClearcoatRoughness,
      });
      ownedMats.push(smat);
      const smesh = new THREE.Mesh(sGeos[st.face]!, smat);
      smesh.userData.pieceId = piece.id;
      group.add(smesh);
      stickerMats.push(smat);
    }

    const vis: CuboidVisual = { pieceId: piece.id, group, bodyMat, stickerMats };
    setPieceTransform(vis, model, piece.homeBox, CUBE_GROUP.identity);
    visuals.push(vis);
  }

  let coreMesh: THREE.Mesh | null = null;
  if (geo.core && model.coreBox) {
    const cg = toBodyGeometry(geo.core);
    const cm = new THREE.MeshStandardMaterial({
      color: LOOK.coreColor,
      roughness: 0.88,
      metalness: 0.0,
    });
    ownedGeos.push(cg);
    ownedMats.push(cm);
    coreMesh = new THREE.Mesh(cg, cm);
    const [cx, cy, cz] = boxCenter(model.coreBox);
    coreMesh.position.set(cx * model.halfUnitScale, cy * model.halfUnitScale, cz * model.halfUnitScale);
  }

  return {
    visuals,
    coreMesh,
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}

/** Place a piece's group where the exact doubled AABB `box` is drawn, with orientation `oriIdx`. */
export function setPieceTransform(
  vis: CuboidVisual,
  model: CuboidModel,
  box: Box6,
  oriIdx: number,
): void {
  const [cx, cy, cz] = boxCenter(drawnBox(model, box));
  const s = model.halfUnitScale;
  vis.group.position.set(cx * s, cy * s, cz * s);
  const [qx, qy, qz, qw] = CUBE_GROUP.quats[oriIdx];
  vis.group.quaternion.set(qx, qy, qz, qw);
  vis.place?.();
}

/** Builds whatever stands on the stage for a model: single meshes, or copies of a few for the big cubes. */
export function buildAssets(model: CuboidModel, rounded = true): CuboidSceneAssets {
  return model.spec.shape ? buildBigCubeAssets(model, rounded) : buildCuboidSceneAssets(model, buildCuboidGeometry(model, rounded));
}

/** The objects to put on the stage. */
export function stageObjects(assets: CuboidSceneAssets): THREE.Object3D[] {
  return [...(assets.root ? [assets.root] : assets.visuals.map((v) => v.group)), ...(assets.coreMesh ? [assets.coreMesh] : [])];
}

/** Set hover / bandaged highlight state on a piece's body and stickers. */
export function setHighlight(vis: CuboidVisual, mode: HighlightMode): void {
  if (vis.light) {
    vis.light(mode);
    return;
  }
  if (mode === 'none') {
    vis.bodyMat.emissive.setHex(0x000000);
    vis.bodyMat.emissiveIntensity = 0;
    for (const sm of vis.stickerMats) {
      sm.emissive.setHex(0x000000);
      sm.emissiveIntensity = 0;
    }
    return;
  }
  const color = mode === 'blocker' ? LOOK.highlightBlocker : LOOK.highlightMoving;
  const intensity = mode === 'blocker' ? LOOK.highlightBlockerIntensity : LOOK.highlightMovingIntensity;
  vis.bodyMat.emissive.setHex(color);
  vis.bodyMat.emissiveIntensity = intensity * 0.7;
  for (const sm of vis.stickerMats) {
    sm.emissive.setHex(color);
    sm.emissiveIntensity = intensity;
  }
}
