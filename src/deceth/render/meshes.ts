import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { type LookDims, bodyGeometry, stickerOutline } from '../../render/meshes';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { COLORS, CORE_R, LOOK, MM } from '../config';
import { FACE_NORMAL } from '../geometry';
import type { DecethModel, DecethPiece } from '../pieces';

export interface DecethVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export const LOOK_DIMS: LookDims = {
  gap: LOOK.gapMm * MM,
  bevelOuter: LOOK.bevelOuterMm * MM,
  bevelInner: LOOK.bevelInnerMm * MM,
  margin: LOOK.stickerMarginMm * MM,
  radius: LOOK.stickerRadiusMm * MM,
  lift: LOOK.stickerLiftMm * MM,
};

/** The body and sticker geometries of one piece, in its home position. */
export function pieceGeometry(piece: DecethPiece): { body: THREE.BufferGeometry; stickers: THREE.BufferGeometry[] } {
  return {
    body: bodyGeometry(piece, LOOK_DIMS),
    stickers: piece.stickers.map((s) => {
      const o = stickerOutline(s.polygon, FACE_NORMAL[s.face], LOOK_DIMS);
      if (!o) throw new Error(`piece ${piece.id}: sticker on ${s.face} vanished`);
      return buildVinylStickerGeometry(o.basis, o.outline, LOOK_DIMS.lift);
    }),
  };
}

export function buildVisuals(model: DecethModel): DecethVisual[] {
  return model.pieces.map((piece) => {
    const geo = pieceGeometry(piece);
    const group = new THREE.Group();
    group.name = `piece-${piece.id}-${piece.kind}`;
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    const body = new THREE.Mesh(geo.body, bodyMaterial);
    body.userData.pieceId = piece.id;
    group.add(body);
    const stickerMaterials = geo.stickers.map((sg, i) => {
      const mat = new THREE.MeshPhysicalMaterial({
        color: COLORS[piece.stickers[i].face],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(sg, mat);
      mesh.userData.pieceId = piece.id;
      group.add(mesh);
      return mat;
    });
    return { pieceId: piece.id, group, bodyMaterial, stickerMaterials };
  });
}

export function buildCore(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(CORE_R, 48, 32),
    new THREE.MeshPhysicalMaterial({ color: LOOK.coreColor, roughness: 0.7, metalness: 0, specularIntensity: 0.2 }),
  );
  mesh.name = 'core';
  return mesh;
}

const M4 = new THREE.Matrix4();

/** Put a piece where the state says. */
export function setPieceTransform(v: DecethVisual, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  v.group.quaternion.setFromRotationMatrix(M4);
}

export type Highlight = 'none' | 'moving' | 'blocker';

const TINT = { moving: new THREE.Color('#60a5fa'), blocker: new THREE.Color('#ef4444') };
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: DecethVisual, h: Highlight): void {
  const on = h !== 'none';
  v.bodyMaterial.emissive.copy(on ? TINT[h] : BLACK);
  v.bodyMaterial.emissiveIntensity = h === 'blocker' ? 0.9 : on ? 0.5 : 0;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'blocker' ? TINT.blocker : on ? m.color : BLACK);
    m.emissiveIntensity = h === 'blocker' ? 0.55 : on ? 0.16 : 0;
  }
}
