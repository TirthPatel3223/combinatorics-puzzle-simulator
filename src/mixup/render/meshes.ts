import type { ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { type Mat3 } from '../../puzzle/vec';
import { type MixupSpec } from '../catalog';
import { coreRadiusForFamily, FACE_COLORS, PLASTIC_COLOR } from '../config';
import { type PieceDef } from '../pieces';
import { buildAllPieceMeshSpecs, type PieceMeshSpec, SCENE_HALF_EXTENT } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial({ visible: false });

export interface MixupPieceVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMesh: THREE.Mesh;
  readonly pickMesh: THREE.Mesh;
  readonly stickerMeshes: readonly THREE.Mesh[];
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface MixupSceneVisuals {
  readonly specs: readonly PieceMeshSpec[];
  readonly visuals: readonly MixupPieceVisual[];
  readonly core: THREE.Mesh;
  dispose(): void;
}

function plasticMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: PLASTIC_COLOR,
    roughness: 0.4,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.32,
    clearcoatRoughness: 0.22,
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

export function setPieceTransform(visual: MixupPieceVisual, mat: Mat3): void {
  const m = new THREE.Matrix4().set(
    mat[0], mat[1], mat[2], 0,
    mat[3], mat[4], mat[5], 0,
    mat[6], mat[7], mat[8], 0,
    0, 0, 0, 1,
  );
  visual.group.quaternion.setFromRotationMatrix(m);
}

export function setHighlighted(
  visual: MixupPieceVisual,
  on: boolean,
  blocked = false,
): void {
  const tint = on ? (blocked ? 0x551818 : 0x262c38) : 0x000000;
  visual.bodyMaterial.emissive.setHex(tint);
  for (const m of visual.stickerMaterials) {
    m.emissive.setHex(on ? (blocked ? 0x451212 : 0x1e1e1e) : 0x000000);
  }
}

/** The cut and rounded pieces; without the kernel nothing is cut away round the core. */
export const mixupMeshSpecs = (spec: MixupSpec, pieces: readonly PieceDef[], wasm?: ManifoldToplevel): PieceMeshSpec[] =>
  buildAllPieceMeshSpecs(pieces, coreRadiusForFamily(spec.family, spec.octa?.mech), wasm, spec.octa, spec.hollow);

export function buildMixupVisuals(
  spec: MixupSpec,
  pieces: readonly PieceDef[],
  meshSpecs: readonly PieceMeshSpec[] = mixupMeshSpecs(spec, pieces),
): MixupSceneVisuals {
  const visuals: MixupPieceVisual[] = pieces.map((piece, i) => {
    const ms = meshSpecs[i];
    const group = new THREE.Group();
    group.name = `mixup-piece-${piece.id}-${piece.kind}`;

    const bodyMaterial = plasticMaterial();
    const bodyMesh = new THREE.Mesh(ms.bodyGeo, bodyMaterial);
    bodyMesh.userData.pieceId = piece.id;
    group.add(bodyMesh);

    const pickMesh = new THREE.Mesh(ms.pickGeo, PICK_MATERIAL);
    pickMesh.userData.pieceId = piece.id;
    pickMesh.layers.set(PICK_LAYER);
    group.add(pickMesh);

    const stickerMeshes: THREE.Mesh[] = [];
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const st of ms.stickers) {
      const mat = stickerMaterial(st.color ?? (spec.faceColors ?? FACE_COLORS)[st.face]);
      const mesh = new THREE.Mesh(st.geometry, mat);
      mesh.userData.pieceId = piece.id;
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

  // Spherical internal ball-core matching physical WitEden center mechanism
  const coreRadius = coreRadiusForFamily(spec.family, spec.octa?.mech) * SCENE_HALF_EXTENT;
  const coreGeo = new THREE.SphereGeometry(coreRadius, 36, 24);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x101114,
    roughness: 0.78,
    metalness: 0.02,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.name = 'mixup-ball-core';

  return {
    specs: meshSpecs,
    visuals,
    core,
    dispose() {
      for (const ms of meshSpecs) {
        ms.bodyGeo.dispose();
        ms.pickGeo.dispose();
        for (const st of ms.stickers) st.geometry.dispose();
      }
      for (const v of visuals) {
        v.bodyMaterial.dispose();
        for (const m of v.stickerMaterials) m.dispose();
      }
      coreGeo.dispose();
      coreMat.dispose();
    },
  };
}
