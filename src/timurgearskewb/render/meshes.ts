/**
 * Scene objects: one group per piece, built in its solved place and turned by its pose. A geared corner
 * has a second group inside, its gear, turned about the corner's diagonal by the gear's own steps.
 */

import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mat3 } from '../../puzzle/vec';
import { FACE_COLORS, GEAR_STEP, LOOK, SUN_STEP } from '../config';
import { CORNERS } from '../geometry';
import { PIECES } from '../pieces';
import { type MeshData, type PieceMesh, type StickerMesh, buildPieceMeshes } from './solids';
import type { ManifoldToplevel } from 'manifold-3d';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  /** Geared corners: the gear's group, a child of `group`. */
  readonly gear: THREE.Group | null;
  /** Suns: the group that holds the sun's meshes and spins on the sun's own axis, a child of `group`. */
  readonly spinner: THREE.Group | null;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

function geometry(m: MeshData, crease = 35): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  return toCreasedNormals(g, (crease * Math.PI) / 180);
}

function stickerGeometry(m: StickerMesh): THREE.BufferGeometry {
  return geometry(m, 20);
}

const M4 = new THREE.Matrix4();

/** Orientation of a piece's group in the pose `pose` (every group sits at the centre). */
export function groupPlacement(pose: Mat3, q: THREE.Quaternion): void {
  const m = pose;
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

/** Orientation of a geared corner's gear in its carrier after `steps` (fractions allowed) steps. */
export function gearPlacement(corner: number, steps: number, q: THREE.Quaternion): void {
  const axis = new THREE.Vector3(...CORNERS[corner].vertex).normalize();
  q.setFromAxisAngle(axis, steps * GEAR_STEP);
}

/** Orientation of a sun on its own axis after `teeth` (fractions allowed) teeth turned. */
export function sunPlacement(piece: number, teeth: number, q: THREE.Quaternion): void {
  const axis = new THREE.Vector3(...PIECES[piece].rep).normalize();
  q.setFromAxisAngle(axis, teeth * SUN_STEP);
}

function bodyMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.7,
  });
}

function stickerMesh(s: StickerMesh, materials: THREE.MeshPhysicalMaterial[]): THREE.Mesh {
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
  materials.push(material);
  const mesh = new THREE.Mesh(stickerGeometry(s), material);
  mesh.name = `sticker-${s.face}`;
  return mesh;
}

export function buildVisualsFrom(meshes: readonly PieceMesh[]): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'timurgearskewb';
  const visuals = meshes.map((pm, id): PieceVisual => {
    const piece = PIECES[id];
    const group = new THREE.Group();
    group.name = `piece-${id}-${piece.kind}`;
    group.userData.piece = id;
    const body = bodyMaterial();
    const spinner = piece.kind === 'centre' ? new THREE.Group() : null;
    if (spinner) {
      spinner.name = `sun-${id}`;
      group.add(spinner);
    }
    const holder = spinner ?? group;
    holder.add(new THREE.Mesh(geometry(pm.body), body));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const s of pm.stickers) holder.add(stickerMesh(s, stickerMaterials));
    let gear: THREE.Group | null = null;
    if (pm.gear) {
      gear = new THREE.Group();
      gear.name = `gear-${id}`;
      gear.userData.piece = id;
      gear.add(new THREE.Mesh(geometry(pm.gear.body), body));
      for (const s of pm.gear.stickers) gear.add(stickerMesh(s, stickerMaterials));
      group.add(gear);
    }
    root.add(group);
    return { piece: id, group, gear, spinner, bodyMaterial: body, stickerMaterials };
  });
  return { root, visuals };
}

export function buildVisuals(wasm: ManifoldToplevel): { root: THREE.Group; visuals: PieceVisual[] } {
  return buildVisualsFrom(buildPieceMeshes(wasm));
}

export type Highlight = 'none' | 'moving';

const MOVING = new THREE.Color('#60a5fa');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: PieceVisual, h: Highlight): void {
  v.bodyMaterial.emissive.copy(h === 'moving' ? MOVING : BLACK);
  v.bodyMaterial.emissiveIntensity = h === 'none' ? 0 : 0.5;
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : m.color);
    m.emissiveIntensity = h === 'none' ? 0 : 0.2;
  }
}
