import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { FACE_COLORS, LOOK, PATTERN } from '../config';
import type { Mixup1Model } from '../pieces';
import type { MeshData, PickMeshData, ShapeGeometry } from './csg';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface Mixup1Visual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly materials: readonly THREE.MeshPhysicalMaterial[];
}

function makePartGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(m.colors, 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function makePickGeometry(m: PickMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  g.computeBoundingSphere();
  return g;
}

/** Build the 38 piece visual groups from the 3 shared ShapeGeometries. */
export function buildMixup1Visuals(model: Mixup1Model, geos: readonly ShapeGeometry[]): Mixup1Visual[] {
  const bodyGeos = geos.map((sg) => makePartGeometry(sg.body));
  const stickerGeos = geos.map((sg) => new Map(sg.stickers.map((p) => [p.localFace, makePartGeometry(p)])));
  const pickGeos = geos.map((sg) => makePickGeometry(sg.pick));

  return model.pieces.map((piece) => {
    const group = new THREE.Group();
    group.name = `piece-${piece.id}-${piece.kind}`;
    group.matrixAutoUpdate = true;

    const meshes: THREE.Mesh[] = [];
    const materials: THREE.MeshPhysicalMaterial[] = [];

    // Glossy black plastic body.
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      vertexColors: true,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.72,
    });
    const bodyMesh = new THREE.Mesh(bodyGeos[piece.shape], bodyMat);
    bodyMesh.userData.pieceId = piece.id;
    group.add(bodyMesh);
    meshes.push(bodyMesh);
    materials.push(bodyMat);

    // Raised vinyl stickers (same material model as the Puppet Cubes).
    for (const s of piece.stickers) {
      const geo = stickerGeos[piece.shape].get(s.localFace);
      if (!geo) continue;
      const mat = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[s.color],
        vertexColors: true,
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.pieceId = piece.id;
      mesh.userData.localFace = s.localFace;
      mesh.userData.color = s.color;
      group.add(mesh);
      meshes.push(mesh);
      materials.push(mat);
    }
    const pick = new THREE.Mesh(pickGeos[piece.shape], PICK_MATERIAL);
    pick.layers.set(PICK_LAYER);
    pick.userData.pieceId = piece.id;
    group.add(pick);

    return { pieceId: piece.id, group, meshes, materials };
  });
}

/** Central dark core sphere visible inside open seams during 60°/120° Skewb turns. */
export function buildCore(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(PATTERN.coreR, 64, 48),
    new THREE.MeshPhysicalMaterial({ color: LOOK.coreColor, roughness: 0.65, metalness: 0 }),
  );
  mesh.name = 'core';
  return mesh;
}

const M4 = new THREE.Matrix4();

export function setPieceTransform(v: Mixup1Visual, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  v.group.quaternion.setFromRotationMatrix(M4);
}

export type HighlightKind = 'none' | 'turn' | 'blocker';

const EMISSIVE_NONE = new THREE.Color(0x000000);
const EMISSIVE_TURN = new THREE.Color(0x283044);
const EMISSIVE_BLOCKER = new THREE.Color(0x7a1a1a);

export function setHighlight(v: Mixup1Visual, kind: HighlightKind): void {
  const target = kind === 'blocker' ? EMISSIVE_BLOCKER : kind === 'turn' ? EMISSIVE_TURN : EMISSIVE_NONE;
  for (const mat of v.materials) {
    mat.emissive.copy(target);
  }
}
