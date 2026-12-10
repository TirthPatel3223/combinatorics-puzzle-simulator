import * as THREE from 'three';
import { type Mat3 } from '../../puzzle/vec';
import { FACE_COLORS, LOOK } from '../config';
import { type InsanityPiece } from '../pieces';
import { buildAllPieceMeshSpecs, buildCoreGeometry, type InsanityMeshSpec } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface InsanityPieceVisual {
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

/**
 * Matte vinyl sticker, identical to the stickers of the Maltese, David's Gear, CrazyBad and Tangram
 * models: a soft satin finish (roughness 0.45, weak low-gloss clearcoat) rather than a glossy gel.
 * The small polygon offset keeps the sticker from flickering against the plastic far from the camera.
 */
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

export function setPieceTransform(visual: InsanityPieceVisual, mat: Mat3): void {
  const m = new THREE.Matrix4().set(
    mat[0], mat[1], mat[2], 0,
    mat[3], mat[4], mat[5], 0,
    mat[6], mat[7], mat[8], 0,
    0, 0, 0, 1,
  );
  visual.group.quaternion.setFromRotationMatrix(m);
}

export function setHighlighted(visual: InsanityPieceVisual, on: boolean, blocked = false): void {
  const tint = on ? (blocked ? 0x551818 : 0x2d3442) : 0x000000;
  visual.bodyMaterial.emissive.setHex(tint);
  for (const m of visual.stickerMaterials) {
    m.emissive.setHex(on ? (blocked ? 0x451212 : 0x202020) : 0x000000);
  }
}

export interface InsanitySceneVisuals {
  readonly specs: readonly InsanityMeshSpec[];
  readonly visuals: readonly InsanityPieceVisual[];
  readonly core: THREE.Mesh;
}

export function buildInsanityVisuals(pieces: readonly InsanityPiece[]): InsanitySceneVisuals {
  const specs = buildAllPieceMeshSpecs(pieces);
  const visuals: InsanityPieceVisual[] = pieces.map((piece, i) => {
    const spec = specs[i];
    const group = new THREE.Group();
    group.name = `insanity-piece-${piece.id}-${piece.kind}`;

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
  const core = new THREE.Mesh(buildCoreGeometry(), coreMat);
  core.name = 'insanity-core';

  return { specs, visuals, core };
}
