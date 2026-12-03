import * as THREE from 'three';
import { COLORS, CUBIE_UNIT, LOOK } from '../config';
import { CUBE_GROUP, type GridPos } from '../geometry';
import { PIECES } from '../model';
import type { BodyMeshData, CrazyBadGeometry, PickMeshData, StickerMeshData } from './pieces';

/**
 * Layer of the invisible sharp-box picking meshes. The camera renders only layer 0; the picker's
 * raycaster tests only layer 1 so pointer hits land cleanly on exact cubie planes.
 */
export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface CrazyBadVisual {
  readonly pieceId: number;
  readonly isCap: boolean;
  readonly group: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

function toBodyGeometry(m: BodyMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function toPickGeometry(m: PickMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function toStickerGeometry(m: StickerMeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Glossy black ABS plastic matching the real Calvin's CrazyBad 4×4×5 and the other puzzles in this
 * app: low base specularIntensity keeps faces rich black head-on while clearcoat catches crisp
 * highlights along the rounded cubie edges.
 */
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

export function buildCrazyBadVisuals(geo: CrazyBadGeometry): CrazyBadVisual[] {
  const bodyGeo = toBodyGeometry(geo.body);
  const pickGeo = toPickGeometry(geo.pick);
  const stickerGeos = {
    U: toStickerGeometry(geo.stickers.U),
    D: toStickerGeometry(geo.stickers.D),
    R: toStickerGeometry(geo.stickers.R),
    L: toStickerGeometry(geo.stickers.L),
    F: toStickerGeometry(geo.stickers.F),
    B: toStickerGeometry(geo.stickers.B),
  };

  return PIECES.map((piece) => {
    const group = new THREE.Group();
    group.name = `piece-${piece.id}-${piece.name}`;

    const bodyMaterial = plasticMaterial();
    const body = new THREE.Mesh(bodyGeo, bodyMaterial);
    body.userData.pieceId = piece.id;
    group.add(body);

    const pick = new THREE.Mesh(pickGeo, PICK_MATERIAL);
    pick.layers.set(PICK_LAYER);
    pick.userData.pieceId = piece.id;
    group.add(pick);

    const meshes: THREE.Mesh[] = [body];
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];

    for (const s of piece.stickers) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: COLORS[s.color],
        roughness: 0.42,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.28,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(stickerGeos[s.face], mat);
      mesh.userData.pieceId = piece.id;
      group.add(mesh);
      meshes.push(mesh);
      stickerMaterials.push(mat);
    }

    return {
      pieceId: piece.id,
      isCap: piece.isCap,
      group,
      meshes,
      bodyMaterial,
      stickerMaterials,
    };
  });
}

export function buildCoreMesh(geo: CrazyBadGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(
    toBodyGeometry(geo.core),
    new THREE.MeshPhysicalMaterial({
      color: LOOK.coreColor,
      roughness: 0.92,
      metalness: 0,
      specularIntensity: 0.18,
    }),
  );
  mesh.name = 'core';
  return mesh;
}

/** Place a piece at exact grid position `gridPos` (doubled cubie coords) and orientation `oriIdx`. */
export function setPieceTransform(v: CrazyBadVisual, gridPos: GridPos, oriIdx: number): void {
  const halfStep = CUBIE_UNIT * 0.5;
  v.group.position.set(gridPos[0] * halfStep, gridPos[1] * halfStep, gridPos[2] * halfStep);
  const [qx, qy, qz, qw] = CUBE_GROUP.quats[oriIdx];
  v.group.quaternion.set(qx, qy, qz, qw);
}

export type Highlight = 'none' | 'moving' | 'blocker';

const MOVING = new THREE.Color('#60a5fa');
const BLOCKER = new THREE.Color('#f43f5e');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: CrazyBadVisual, h: Highlight): void {
  const c = h === 'moving' ? MOVING : h === 'blocker' ? BLOCKER : BLACK;
  v.bodyMaterial.emissive.copy(c);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.85 : 0.55;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : h === 'blocker' ? BLOCKER : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.45 : 0.18;
  }
}
