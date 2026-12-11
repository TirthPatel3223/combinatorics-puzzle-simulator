/**
 * Scene objects: one group per piece, built where it sits in the solved puzzle and turned from there.
 * Every piece is a convex prism, so the shared bevelled-hull body and flat vinyl sticker serve as they
 * are.
 */

import * as THREE from 'three';
import { FACE_NORMALS } from '../../puzzle/pieces';
import type { Mat3 } from '../../puzzle/vec';
import { type LookDims, bodyGeometry, stickerOutline } from '../../render/meshes';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { FACE_COLORS, LOOK, MM } from '../config';
import { CELLS, pieceMatrix } from '../geometry';
import type { Square1State } from '../state';

export const DIMS: LookDims = {
  gap: LOOK.gapMm * MM,
  bevelOuter: LOOK.bevelOuterMm * MM,
  bevelInner: LOOK.bevelInnerMm * MM,
  // the shared helper measures from the cell's face; the config measures from the shrunk plastic
  margin: (LOOK.stickerMarginMm + LOOK.gapMm / 2) * MM,
  radius: LOOK.stickerRadiusMm * MM,
  lift: LOOK.stickerLiftMm * MM,
};

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export function buildVisuals(): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'square1';
  const visuals = CELLS.map((cell): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${cell.id}-${cell.name}`;
    group.userData.piece = cell.id;
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    group.add(new THREE.Mesh(bodyGeometry(cell, DIMS), bodyMaterial));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const s of cell.stickers) {
      const outline = stickerOutline(s.polygon, FACE_NORMALS[s.face], DIMS);
      if (!outline) throw new Error(`No room for the ${s.face} sticker of ${cell.name}`);
      // Matte vinyl, as on the other puzzles in the app.
      const material = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[s.face],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(buildVinylStickerGeometry(outline.basis, outline.outline, DIMS.lift), material);
      mesh.name = `sticker-${s.face}`;
      group.add(mesh);
      stickerMaterials.push(material);
    }
    root.add(group);
    return { piece: cell.id, group, bodyMaterial, stickerMaterials };
  });
  root.add(buildCore());
  return { root, visuals };
}

/** The core's radius: just inside the faces, so that the grooves between pieces are shallow. */
export const CORE_RADIUS = 0.97;

/**
 * A dark ball behind the gaps, standing for the puzzle's core: without it the page shows straight
 * through the layer gaps and the slice. A ball is the one shape every turn and slice leaves where it
 * is, so it never comes out from under a moving piece.
 */
export function buildCore(): THREE.Mesh {
  const core = new THREE.Mesh(new THREE.SphereGeometry(CORE_RADIUS, 64, 48), new THREE.MeshBasicMaterial({ color: '#0a0a0b' }));
  core.name = 'core';
  return core;
}

const M4 = new THREE.Matrix4();

/** Orientation of a piece's group (every group sits at the centre of the cube). */
export function groupPlacement(m: Mat3, q: THREE.Quaternion): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

/** Put every piece where the position has it. */
export function placeAll(visuals: readonly PieceVisual[], state: Square1State): void {
  for (const v of visuals) groupPlacement(pieceMatrix(state, v.piece), v.group.quaternion);
}

const MOVING = new THREE.Color('#60a5fa');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: PieceVisual, on: boolean): void {
  v.bodyMaterial.emissive.copy(on ? MOVING : BLACK);
  v.bodyMaterial.emissiveIntensity = on ? 0.5 : 0;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(on ? m.color : BLACK);
    m.emissiveIntensity = on ? 0.2 : 0;
  }
}
