import * as THREE from 'three';
import { FRAME_STRIP, LOOK, STICKER_PALETTES } from '../config';
import { AXIS_INDEX, type Box6, CUBE_GROUP, FACE_AXIS, type FaceId, boxCenter } from '../geometry';
import { type CuboidModel, drawnBox } from '../model';
import {
  type BodyMeshData,
  type CuboidGeometry,
  type PickMeshData,
  type StickerMeshData,
  shapeKey,
} from './pieces';
import { buildFramedSticker } from './circlePieces';

/** Raycast-only layer (the camera never draws it; the picker queries only this layer). */
export const PICK_LAYER = 1;

export type HighlightMode = 'none' | 'moving' | 'blocker';

export interface CuboidVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshPhysicalMaterial;
  readonly stickerMats: THREE.MeshPhysicalMaterial[];
}

export interface CuboidSceneAssets {
  readonly visuals: CuboidVisual[];
  readonly coreMesh: THREE.Mesh | null;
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
    const key = shapeKey(model, piece);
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
    const addSticker = (g: THREE.BufferGeometry, color: FaceId) => {
      const smat = new THREE.MeshPhysicalMaterial({
        color: palette[color],
        roughness: LOOK.stickerRoughness,
        metalness: 0.0,
        clearcoat: LOOK.stickerClearcoat,
        clearcoatRoughness: LOOK.stickerClearcoatRoughness,
      });
      ownedMats.push(smat);
      const smesh = new THREE.Mesh(g, smat);
      smesh.userData.pieceId = piece.id;
      group.add(smesh);
      stickerMats.push(smat);
    };
    for (const st of piece.stickers) {
      if (!st.strips?.length) {
        addSticker(sGeos[st.face]!, st.color);
        continue;
      }
      const shape = geo.shapes.get(key)!;
      const pitch = geo.cubiePitch;
      const axis = AXIS_INDEX[FACE_AXIS[st.face].axis];
      const framed = buildFramedSticker(
        st.face,
        [(piece.size[0] * pitch) / 4, (piece.size[1] * pitch) / 4, (piece.size[2] * pitch) / 4],
        shape.halfBody[axis],
        st.strips.map((s) => s.side),
        { margin: geo.stickerMargin, radius: geo.stickerRadius, lift: geo.stickerLift, strip: FRAME_STRIP * pitch, seg: 6 },
      );
      for (const part of framed) {
        const g = toStickerGeometry(part.mesh);
        ownedGeos.push(g);
        addSticker(g, part.side ? st.strips.find((s) => s.side === part.side)!.color : st.color);
      }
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
}

/** Set hover / bandaged highlight state on a piece's body and stickers. */
export function setHighlight(vis: CuboidVisual, mode: HighlightMode): void {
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
