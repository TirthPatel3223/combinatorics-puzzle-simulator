import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import type { BodyData, MeshData } from '../../render/fillet';
import { COLORS, LOOK } from '../config';
import { PIECES, type PieceKind } from '../model';
import type { GearedMixupGeometry, ProtoGeometry, StickerMesh } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface MixupVisual {
  readonly pieceId: number;
  readonly kind: PieceKind;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

function bodyGeo(b: BodyData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
  g.setIndex(new THREE.BufferAttribute(b.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function pickGeo(p: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
  g.setIndex(new THREE.BufferAttribute(p.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function stickerGeo(s: StickerMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const nVert = s.positions.length / 3;
  const normals = new Float32Array(nVert * 3);
  for (let i = 0; i < nVert; i++) {
    normals[3 * i] = s.normal[0];
    normals[3 * i + 1] = s.normal[1];
    normals[3 * i + 2] = s.normal[2];
  }
  g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  g.computeBoundingSphere();
  return g;
}

export function buildMixupVisuals(geo: GearedMixupGeometry): MixupVisual[] {
  const pack = (p: ProtoGeometry) => ({
    body: bodyGeo(p.body),
    pick: pickGeo(p.pick),
    stickers: p.stickers.map(stickerGeo),
  });
  const shared = { corner: pack(geo.corner), centre: pack(geo.centre), edge: pack(geo.edge) };

  return PIECES.map((piece) => {
    const g = shared[piece.kind];
    const group = new THREE.Group();
    group.name = `mixup-${piece.id}-${piece.kind}-${piece.name}`;

    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: LOOK.bodyRoughness,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: LOOK.bodyClearcoat,
      clearcoatRoughness: LOOK.bodyClearcoatRoughness,
      envMapIntensity: 0.72,
    });
    const body = new THREE.Mesh(g.body, bodyMaterial);
    body.userData.pieceId = piece.id;
    group.add(body);

    const pick = new THREE.Mesh(g.pick, PICK_MATERIAL);
    pick.layers.set(PICK_LAYER);
    pick.userData.pieceId = piece.id;
    group.add(pick);

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    g.stickers.forEach((sg, i) => {
      const mat = new THREE.MeshPhysicalMaterial({
        color: COLORS[piece.colors[i]],
        roughness: LOOK.stickerRoughness,
        metalness: 0,
        specularIntensity: 0.45,
        clearcoat: LOOK.stickerClearcoat,
        clearcoatRoughness: LOOK.stickerClearcoatRoughness,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const sm = new THREE.Mesh(sg, mat);
      sm.userData.pieceId = piece.id;
      group.add(sm);
      stickerMaterials.push(mat);
    });

    return { pieceId: piece.id, kind: piece.kind, group, bodyMaterial, stickerMaterials };
  });
}

export function buildCoreMesh(geo: GearedMixupGeometry): THREE.Mesh {
  const m = new THREE.Mesh(
    bodyGeo(geo.core),
    new THREE.MeshPhysicalMaterial({ color: LOOK.coreColor, roughness: 0.92, metalness: 0, specularIntensity: 0.18 }),
  );
  m.name = 'core';
  return m;
}

const M4 = new THREE.Matrix4();

export function setPieceTransform(v: MixupVisual, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  v.group.quaternion.setFromRotationMatrix(M4);
}

export type Highlight = 'none' | 'layer' | 'ring';
const LAYER_COL = new THREE.Color(LOOK.highlightLayer);
const RING_COL = new THREE.Color(LOOK.highlightRing);
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: MixupVisual, h: Highlight): void {
  const col = h === 'layer' ? LAYER_COL : h === 'ring' ? RING_COL : BLACK;
  v.bodyMaterial.emissive.copy(col);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : h === 'layer' ? 0.5 : 0.32;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : h === 'layer' ? 0.16 : 0.1;
  }
}
