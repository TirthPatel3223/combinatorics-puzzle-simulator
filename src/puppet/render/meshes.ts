import * as THREE from 'three';
import { type Mat3, type Vec3 } from '../../puzzle/vec';
import { FACE_COLORS, LOOK, PUPPET_VARIANTS, type PuppetVariantId } from '../config';
import { PUPPET_PIECES, type PuppetPiece } from '../pieces';
import { type PuppetGeometryResult, type PuppetMeshSpec } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface PuppetPieceVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMesh: THREE.Mesh;
  readonly pickMesh: THREE.Mesh;
  readonly stickerMeshes: readonly THREE.Mesh[];
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

function plasticMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.32,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.72,
  });
}

function stickerMaterial(colorHex: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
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

export function setPieceTransform(visual: PuppetPieceVisual, mat: Mat3, coreCenter: Vec3): void {
  const m = new THREE.Matrix4().set(
    mat[0], mat[1], mat[2], 0,
    mat[3], mat[4], mat[5], 0,
    mat[6], mat[7], mat[8], 0,
    0, 0, 0, 1,
  );
  visual.group.position.set(coreCenter[0], coreCenter[1], coreCenter[2]);
  visual.group.quaternion.setFromRotationMatrix(m);
}

export function setHighlighted(visual: PuppetPieceVisual, on: boolean, blocked = false): void {
  const tint = on ? (blocked ? 0x551818 : 0x2d3442) : 0x000000;
  visual.bodyMaterial.emissive.setHex(tint);
  for (const m of visual.stickerMaterials) {
    m.emissive.setHex(on ? (blocked ? 0x451212 : 0x202020) : 0x000000);
  }
}

export interface PuppetSceneVisuals {
  readonly specs: readonly PuppetMeshSpec[];
  readonly visuals: readonly PuppetPieceVisual[];
  readonly core: THREE.Mesh;
}

export function buildPuppetVisuals(
  variant: PuppetVariantId,
  geom: PuppetGeometryResult,
): PuppetSceneVisuals {
  const pieces: readonly PuppetPiece[] = PUPPET_PIECES[variant];
  const C = PUPPET_VARIANTS[variant].coreCenter;

  const visuals: PuppetPieceVisual[] = pieces.map((piece, i) => {
    const spec = geom.specs[i];
    const group = new THREE.Group();
    group.name = `puppet-${variant}-piece-${piece.id}-${piece.kind}`;
    group.position.set(C[0], C[1], C[2]);

    const bodyMaterial = plasticMaterial();
    const bodyMesh = new THREE.Mesh(spec.bodyGeo, bodyMaterial);
    bodyMesh.userData.pieceId = piece.id;
    group.add(bodyMesh);

    const pickMesh = new THREE.Mesh(spec.pickGeo, PICK_MATERIAL);
    pickMesh.layers.set(PICK_LAYER);
    pickMesh.userData.pieceId = piece.id;
    group.add(pickMesh);

    const stickerMeshes: THREE.Mesh[] = [];
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];

    for (let si = 0; si < piece.stickers.length; si++) {
      const mat = stickerMaterial(FACE_COLORS[piece.stickers[si].face]);
      const mesh = new THREE.Mesh(spec.stickerGeos[si], mat);
      mesh.userData.pieceId = piece.id;
      mesh.userData.stickerFace = piece.stickers[si].face;
      group.add(mesh);
      stickerMeshes.push(mesh);
      stickerMaterials.push(mat);
    }

    return {
      pieceId: piece.id,
      group,
      bodyMesh,
      pickMesh,
      stickerMeshes,
      bodyMaterial,
      stickerMaterials,
    };
  });

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: LOOK.coreColor,
    roughness: 0.65,
    metalness: 0,
    envMapIntensity: 0.5,
  });
  const core = new THREE.Mesh(geom.coreGeo, coreMat);
  core.name = `puppet-${variant}-core`;

  return { specs: geom.specs, visuals, core };
}
