/**
 * Three.js mesh assembly for Meffert's Gear Shift (8 rounded corner bevel gears + ribbed dark sliding core).
 */

import * as THREE from 'three';
import type { BodyData } from '../../render/fillet';
import { COLORS, LOOK } from '../config';
import { CORNERS, type CornerSlot } from '../geometry';
import type { CornerProtoGeometry, GearShiftGeometry, StickerMesh } from './pieces';

export const PICK_LAYER = 1;

export interface CornerVisual {
  readonly id: number;
  readonly slot: CornerSlot;
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshPhysicalMaterial;
  readonly pickMesh: THREE.Mesh;
}

function toBufferGeometry(data: BodyData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function stickerToBufferGeometry(s: StickerMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3));
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function v4Matrix(diag: readonly [1 | -1, 1 | -1, 1 | -1]): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.set(
    diag[0], 0, 0, 0,
    0, diag[1], 0, 0,
    0, 0, diag[2], 0,
    0, 0, 0, 1,
  );
  return m;
}

function buildProtoGeometries(proto: CornerProtoGeometry) {
  const bodyGeo = toBufferGeometry(proto.body);
  const pickGeo = new THREE.BufferGeometry();
  pickGeo.setAttribute('position', new THREE.BufferAttribute(proto.pick.positions, 3));
  pickGeo.setIndex(new THREE.BufferAttribute(proto.pick.indices, 1));
  pickGeo.computeBoundingSphere();
  const stickerGeos = proto.stickers.map(stickerToBufferGeometry);
  return { bodyGeo, pickGeo, stickerGeos };
}

export function buildCornerVisuals(geo: GearShiftGeometry): CornerVisual[] {
  const largeShared = buildProtoGeometries(geo.large);
  const smallShared = buildProtoGeometries(geo.small);
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });

  const stickerMats = new Map<string, THREE.MeshPhysicalMaterial>();
  const getStickerMat = (face: keyof typeof COLORS) => {
    let m = stickerMats.get(face);
    if (!m) {
      m = new THREE.MeshPhysicalMaterial({
        color: COLORS[face],
        roughness: LOOK.stickerRoughness,
        metalness: 0,
        specularIntensity: 0.42,
        clearcoat: LOOK.stickerClearcoat,
        clearcoatRoughness: LOOK.stickerClearcoatRoughness,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      stickerMats.set(face, m);
    }
    return m;
  };

  return CORNERS.map((slot) => {
    const shared = slot.kind === 'large' ? largeShared : smallShared;
    // Inner rigid mount carries the static V4 placement from prototype (UFR/UFL) to this corner;
    // outer `group` receives the runtime spin around `slot.axis` and split-axis translation.
    const group = new THREE.Group();
    group.name = `gear-shift-${slot.id}-${slot.name}`;
    const mount = new THREE.Group();
    mount.applyMatrix4(v4Matrix(slot.v4Diag));
    group.add(mount);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: LOOK.bodyColor,
      roughness: LOOK.bodyRoughness,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: LOOK.bodyClearcoat,
      clearcoatRoughness: LOOK.bodyClearcoatRoughness,
      envMapIntensity: 0.72,
    });
    const bodyMesh = new THREE.Mesh(shared.bodyGeo, bodyMat);
    mount.add(bodyMesh);

    for (let i = 0; i < 3; i++) {
      const face = slot.faces[i]!;
      const sm = new THREE.Mesh(shared.stickerGeos[i]!, getStickerMat(face));
      mount.add(sm);
    }

    const pickMesh = new THREE.Mesh(shared.pickGeo, pickMat);
    pickMesh.userData.cornerId = slot.id;
    pickMesh.layers.set(PICK_LAYER);
    mount.add(pickMesh);

    return { id: slot.id, slot, group, bodyMat, pickMesh };
  });
}

export function buildCoreGroup(geo: GearShiftGeometry): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gear-shift-core';
  const hubMat = new THREE.MeshPhysicalMaterial({
    color: LOOK.coreColor,
    roughness: 0.88,
    metalness: 0,
    specularIntensity: 0.16,
  });
  const railMat = new THREE.MeshPhysicalMaterial({
    color: LOOK.railColor,
    roughness: 0.58,
    metalness: 0.04,
    specularIntensity: 0.25,
  });
  group.add(new THREE.Mesh(toBufferGeometry(geo.coreHub), hubMat));
  group.add(new THREE.Mesh(toBufferGeometry(geo.coreRails), railMat));
  return group;
}

export function setHighlight(visuals: readonly CornerVisual[], ids: ReadonlySet<number>): void {
  for (const v of visuals) {
    v.bodyMat.emissive.setHex(ids.has(v.id) ? LOOK.highlightEmissive : 0x000000);
  }
}
