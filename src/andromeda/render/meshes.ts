/**
 * Scene objects: one group per piece, sharing the body and sticker geometry of its shape. A piece's
 * place is just its group's rotation. Materials are per piece so pieces can be highlighted.
 */

import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { CORE_R, FACE_COLORS, LOOK } from '../config';
import { FACE_NORMAL } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import type { ShapeGeometry } from './csg';

export interface PieceVisual {
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

function geometry(positions: Float32Array, normals: Float32Array, indices: Uint32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeBoundingSphere();
  return g;
}

export function buildVisuals(geos: readonly ShapeGeometry[]): PieceVisual[] {
  const bodies = geos.map((g) => geometry(g.body.positions, g.body.normals, g.body.indices));
  const stickers = geos.map(
    (g) =>
      new Map(
        g.stickers.map((s) => {
          // A flat sticker: every vertex has the face's own normal.
          const n = FACE_NORMAL[s.face];
          const normals = new Float32Array(s.positions.length);
          for (let i = 0; i < normals.length; i += 3) normals.set(n, i);
          return [s.face, geometry(s.positions, normals, s.indices)];
        }),
      ),
  );
  return PIECES.map((piece, id) => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${SHAPES[piece.shape].kind}`;
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    group.add(new THREE.Mesh(bodies[piece.shape], bodyMaterial));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const s of piece.stickers) {
      const geo = stickers[piece.shape].get(s.face);
      if (!geo) continue;
      // Matte vinyl, as on the other puzzles in the app.
      const material = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[s.color],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      group.add(new THREE.Mesh(geo, material));
      stickerMaterials.push(material);
    }
    return { group, bodyMaterial, stickerMaterials };
  });
}

/** The fixed core, seen through the gaps and the tiny hole at each face centre. */
export function buildCore(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(CORE_R, 64, 48),
    new THREE.MeshPhysicalMaterial({ color: LOOK.coreColor, roughness: 0.65, metalness: 0 }),
  );
  mesh.name = 'andromeda-core';
  return mesh;
}

const M4 = new THREE.Matrix4();

export function pieceQuaternion(m: Mat3, target: THREE.Quaternion): THREE.Quaternion {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return target.setFromRotationMatrix(M4);
}

export type Highlight = 'none' | 'moving' | 'blocker';

const MOVING = new THREE.Color('#60a5fa');
const BLOCKER = new THREE.Color('#f43f5e');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: PieceVisual, h: Highlight): void {
  v.bodyMaterial.emissive.copy(h === 'moving' ? MOVING : h === 'blocker' ? BLOCKER : BLACK);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.85 : 0.55;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : h === 'blocker' ? BLOCKER : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.45 : 0.18;
  }
}
