import * as THREE from 'three';
import { FACE_COLORS, LOOK, MM } from '../config';
import { WORLD_ROTATIONS } from '../geometry';
import type { DuoPiece } from '../pieces';
import { buildPieceMeshSpecs } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface DuoPieceVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly pickMesh: THREE.Mesh;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

function plasticMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.4,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.32,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.72,
  });
}

/** The same matte vinyl sticker as the other puzzles in the app. */
function stickerMaterial(color: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.45,
    metalness: 0,
    specularIntensity: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

const matrix = new THREE.Matrix4();

/** Place a piece at one of the 24 orientations of the mechanism. */
export function setPieceOrientation(visual: DuoPieceVisual, rotationIndex: number): void {
  const m = WORLD_ROTATIONS[rotationIndex];
  matrix.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  visual.group.position.set(0, 0, 0);
  visual.group.quaternion.setFromRotationMatrix(matrix);
}

/** Darken a piece's stickers, so the pieces blocking a turn stand out among the rest. */
export function setDimmed(visual: DuoPieceVisual, on: boolean): void {
  for (const m of visual.stickerMaterials) m.color.setHex(m.userData.base as number).multiplyScalar(on ? 0.22 : 1);
}

export function setHighlighted(visual: DuoPieceVisual, on: boolean, blocked = false): void {
  visual.bodyMaterial.emissive.setHex(on ? (blocked ? 0x551818 : 0x2a2f3a) : 0x000000);
  for (const m of visual.stickerMaterials) m.emissive.setHex(on ? (blocked ? 0x451212 : 0x1e1e1e) : 0x000000);
}

export function buildDuoVisuals(pieces: readonly DuoPiece[]): {
  readonly visuals: readonly DuoPieceVisual[];
  readonly core: THREE.Mesh;
} {
  const specs = buildPieceMeshSpecs(pieces);
  const visuals = pieces.map((piece, i): DuoPieceVisual => {
    const spec = specs[i];
    const group = new THREE.Group();
    group.name = `duo-${piece.kind}-${piece.half}-${piece.cell.join('')}`;

    const bodyMaterial = plasticMaterial();
    group.add(new THREE.Mesh(spec.bodyGeo, bodyMaterial));

    const pickMesh = new THREE.Mesh(spec.pickGeo, PICK_MATERIAL);
    pickMesh.layers.set(PICK_LAYER);
    pickMesh.userData.pieceId = piece.id;
    group.add(pickMesh);

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    piece.stickers.forEach((sticker, si) => {
      const geo = spec.stickerGeos[si];
      if (!geo) return;
      const mat = stickerMaterial(FACE_COLORS[sticker.face]);
      mat.userData.base = FACE_COLORS[sticker.face];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.stickerFace = sticker.face;
      group.add(mesh);
      stickerMaterials.push(mat);
    });

    return { pieceId: piece.id, group, pickMesh, bodyMaterial, stickerMaterials };
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(LOOK.coreRadiusMm * MM, 28, 20),
    new THREE.MeshStandardMaterial({ color: LOOK.coreColor, roughness: 0.72, metalness: 0 }),
  );
  core.name = 'duo-core';
  return { visuals, core };
}
