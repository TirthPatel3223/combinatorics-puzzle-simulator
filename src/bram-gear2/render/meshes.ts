/**
 * Three.js visual builders for Calvin's Puzzle Bram & Oskar Gear 2×2 (Original 20:7 & Plus 20:6).
 */

import * as THREE from 'three';
import type { BodyData, MeshData } from '../../render/fillet';
import { COLORS, LOOK } from '../config';
import { CORNER_SLOTS, GEAR_SLOTS } from '../geometry';
import type { BramGear2Geometry, StickerMesh } from './pieces';

export const PICK_LAYER = 1;

export interface CornerVisual {
  readonly pieceId: number;
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshPhysicalMaterial;
  readonly pickMesh: THREE.Mesh;
}

export interface GearVisual {
  readonly pieceId: number;
  /** Outer carrier group: carries slot placement + equatorial orbit + 180° carrier flip (and slider bar on Plus). */
  readonly carrierGroup: THREE.Group;
  /** Inner wheel group: carries the gear's radial spin around its outward +Z axle. */
  readonly wheelGroup: THREE.Group;
  readonly gearBodyMat: THREE.MeshPhysicalMaterial;
  readonly sliderBodyMat: THREE.MeshPhysicalMaterial | null;
  readonly pickMesh: THREE.Mesh;
  readonly sliderPickMesh: THREE.Mesh | null;
}

export interface BramGear2Visuals {
  readonly corners: readonly CornerVisual[];
  readonly gears: readonly GearVisual[];
  readonly core: THREE.Mesh;
}

function toBufferGeometry(data: BodyData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function pickGeo(data: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function stickerGeo(s: StickerMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3));
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function makeBodyMat(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: LOOK.bodyRoughness,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: LOOK.bodyClearcoat,
    clearcoatRoughness: LOOK.bodyClearcoatRoughness,
    envMapIntensity: 0.72,
  });
}

export function buildBramGear2Visuals(geo: BramGear2Geometry): BramGear2Visuals {
  const cornerBodyGeo = toBufferGeometry(geo.cornerBody);
  const cornerPickGeo = pickGeo(geo.cornerPick);
  const cornerStickerGeos = geo.cornerStickers.map(stickerGeo);

  const gearBodyGeo = toBufferGeometry(geo.gearBody);
  const gearPickGeo = pickGeo(geo.gearPick);
  const gearStickerGeo = stickerGeo(geo.gearSticker);

  const sliderBodyGeo = geo.sliderBody ? toBufferGeometry(geo.sliderBody) : null;
  const sliderPickGeo = geo.sliderPick ? pickGeo(geo.sliderPick) : null;
  const sliderStickerGeo = geo.sliderSticker ? stickerGeo(geo.sliderSticker) : null;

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

  const corners: CornerVisual[] = CORNER_SLOTS.map((slot) => {
    const group = new THREE.Group();
    group.name = `bram-corner-${slot.id}-${slot.name}`;
    const bodyMat = makeBodyMat();
    group.add(new THREE.Mesh(cornerBodyGeo, bodyMat));
    for (let i = 0; i < 3; i++) {
      group.add(new THREE.Mesh(cornerStickerGeos[i]!, getStickerMat(slot.faces[i]!)));
    }
    const pickMesh = new THREE.Mesh(cornerPickGeo, pickMat);
    pickMesh.userData.cornerPieceId = slot.id;
    pickMesh.layers.set(PICK_LAYER);
    group.add(pickMesh);
    return { pieceId: slot.id, group, bodyMat, pickMesh };
  });

  const gears: GearVisual[] = GEAR_SLOTS.map((slot) => {
    const carrierGroup = new THREE.Group();
    carrierGroup.name = `bram-gear-carrier-${slot.id}-${slot.name}`;
    const wheelGroup = new THREE.Group();
    wheelGroup.name = `bram-gear-wheel-${slot.id}-${slot.name}`;
    carrierGroup.add(wheelGroup);

    const gearBodyMat = makeBodyMat();
    wheelGroup.add(new THREE.Mesh(gearBodyGeo, gearBodyMat));
    const faceMat = getStickerMat(slot.face);
    wheelGroup.add(new THREE.Mesh(gearStickerGeo, faceMat));

    const pickMesh = new THREE.Mesh(gearPickGeo, pickMat);
    pickMesh.userData.gearPieceId = slot.id;
    pickMesh.layers.set(PICK_LAYER);
    wheelGroup.add(pickMesh);

    let sliderBodyMat: THREE.MeshPhysicalMaterial | null = null;
    let sliderPickMesh: THREE.Mesh | null = null;
    if (sliderBodyGeo && sliderPickGeo && sliderStickerGeo) {
      sliderBodyMat = makeBodyMat();
      carrierGroup.add(new THREE.Mesh(sliderBodyGeo, sliderBodyMat));
      carrierGroup.add(new THREE.Mesh(sliderStickerGeo, faceMat));
      sliderPickMesh = new THREE.Mesh(sliderPickGeo, pickMat);
      sliderPickMesh.userData.gearPieceId = slot.id;
      sliderPickMesh.layers.set(PICK_LAYER);
      carrierGroup.add(sliderPickMesh);
    }

    return {
      pieceId: slot.id,
      carrierGroup,
      wheelGroup,
      gearBodyMat,
      sliderBodyMat,
      pickMesh,
      sliderPickMesh,
    };
  });

  const core = new THREE.Mesh(
    toBufferGeometry(geo.core),
    new THREE.MeshPhysicalMaterial({
      color: LOOK.coreColor,
      roughness: 0.88,
      metalness: 0,
      specularIntensity: 0.16,
    }),
  );
  core.name = 'bram-core';

  return { corners, gears, core };
}

export function setHighlight(
  visuals: BramGear2Visuals,
  cornerIds: ReadonlySet<number>,
  gearIds: ReadonlySet<number>,
): void {
  for (const c of visuals.corners) {
    c.bodyMat.emissive.setHex(cornerIds.has(c.pieceId) ? LOOK.highlightEmissive : 0x000000);
  }
  for (const g of visuals.gears) {
    const on = gearIds.has(g.pieceId);
    g.gearBodyMat.emissive.setHex(on ? LOOK.highlightEmissive : 0x000000);
    g.sliderBodyMat?.emissive.setHex(on ? LOOK.highlightEmissive : 0x000000);
  }
}
