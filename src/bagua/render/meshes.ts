import * as THREE from 'three';
import { type Mat3 } from '../../puzzle/vec';
import { FACE_COLORS, LOOK, MM } from '../config';
import { type BaguaPiece } from '../pieces';
import { buildAllPieceMeshSpecs, type PieceMeshSpecs } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface BaguaPieceVisual {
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
    roughness: 0.4,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.32,
    clearcoatRoughness: 0.22,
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

export function setPieceTransform(visual: BaguaPieceVisual, mat: Mat3): void {
  const m = new THREE.Matrix4().set(
    mat[0], mat[1], mat[2], 0,
    mat[3], mat[4], mat[5], 0,
    mat[6], mat[7], mat[8], 0,
    0, 0, 0, 1,
  );
  visual.group.quaternion.setFromRotationMatrix(m);
}

export function setHighlighted(
  visual: BaguaPieceVisual,
  on: boolean,
  blocked = false,
): void {
  const tint = on ? (blocked ? 0x551818 : 0x2a2f3a) : 0x000000;
  visual.bodyMaterial.emissive.setHex(tint);
  for (const m of visual.stickerMaterials) {
    m.emissive.setHex(on ? (blocked ? 0x451212 : 0x1e1e1e) : 0x000000);
  }
}

export interface BaguaSceneVisuals {
  readonly specs: readonly PieceMeshSpecs[];
  readonly visuals: readonly BaguaPieceVisual[];
  readonly core: THREE.Mesh;
}

export function buildBaguaVisuals(pieces: readonly BaguaPiece[]): BaguaSceneVisuals {
  const specs = buildAllPieceMeshSpecs(pieces);
  const visuals: BaguaPieceVisual[] = pieces.map((piece, i) => {
    const spec = specs[i];
    const group = new THREE.Group();
    group.name = `bagua-piece-${piece.id}-${piece.kind}`;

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

  // Spherical matte core so 45° / 180° turns never reveal empty space between internal cuts.
  const coreGeo = new THREE.SphereGeometry(LOOK.coreRadiusMm * MM, 28, 20);
  const coreMat = new THREE.MeshStandardMaterial({
    color: LOOK.coreColor,
    roughness: 0.72,
    metalness: 0,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.name = 'bagua-core';

  return { specs, visuals, core };
}
