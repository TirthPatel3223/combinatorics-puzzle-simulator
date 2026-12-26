import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { colourBall } from '../../render/colourBall';
import { flatFace } from '../../render/through';
import { FACE_COLORS, type FaceId, PATTERN } from '../config';
import { FACE_NORMAL } from '../geometry';
import type { PolarisModel } from '../pieces';
import type { MeshData, PickMeshData, ShapeGeometry } from './csg';

/**
 * Hidden layer for sharp picking meshes (raycaster tests only PICK_LAYER).
 */
export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface PolarisVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly materials: readonly THREE.MeshPhysicalMaterial[];
  readonly marked: Set<number>;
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
export function buildPolarisVisuals(model: PolarisModel, geos: readonly ShapeGeometry[]): PolarisVisual[] {
  const partGeos = geos.map((sg) => new Map(sg.parts.map((p) => [p.localFace, makePartGeometry(p)])));
  const pickGeos = geos.map((sg) => makePickGeometry(sg.pick));

  return model.pieces.map((piece) => {
    const group = new THREE.Group();
    group.name = `piece-${piece.id}-${piece.kind}`;
    group.matrixAutoUpdate = true;

    const meshes: THREE.Mesh[] = [];
    const materials: THREE.MeshPhysicalMaterial[] = [];

    for (const s of piece.stickers) {
      const geo = partGeos[piece.shape].get(s.localFace);
      if (!geo) continue;
      // Frosted MeiLong stickerless plastic: smooth diffuse + subtle soft clearcoat + vertex crevice shading
      const mat = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[s.color],
        vertexColors: true,
        roughness: 0.56,
        metalness: 0,
        specularIntensity: 0.28,
        clearcoat: 0.14,
        clearcoatRoughness: 0.42,
        envMapIntensity: 0.55,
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

    return { pieceId: piece.id, group, meshes, materials, marked: new Set() };
  });
}

/** Central core sphere visible inside open seams during 60° and 120° turns, in the colours of the faces over it. */
export function buildCore(): THREE.Mesh {
  const mesh = colourBall(PATTERN.coreR, (Object.keys(FACE_COLORS) as FaceId[]).map((f) => ({ ...flatFace(FACE_NORMAL[f], 0, 0), color: FACE_COLORS[f] })));
  mesh.name = 'core';
  return mesh;
}

const M4 = new THREE.Matrix4();

export function setPieceTransform(v: PolarisVisual, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  v.group.quaternion.setFromRotationMatrix(M4);
}

export type HighlightKind = 'none' | 'turn' | 'blocker';

const EMISSIVE_NONE = new THREE.Color(0x000000);
const EMISSIVE_TURN = new THREE.Color(0x283044);
const EMISSIVE_BLOCKER = new THREE.Color(0x7a1a1a);

export function setHighlight(v: PolarisVisual, kind: HighlightKind): void {
  const target = kind === 'blocker' ? EMISSIVE_BLOCKER : kind === 'turn' ? EMISSIVE_TURN : EMISSIVE_NONE;
  for (const mat of v.materials) {
    mat.emissive.copy(target);
  }
}
