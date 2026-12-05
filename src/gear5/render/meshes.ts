/**
 * Three.js mesh assembly for all 98 pieces (+ 24 wingCarriers & 24 spinning 51 pinions) + core of Geared 5×5×5.
 */

import * as THREE from 'three';
import { type Mat3, mat3Vec } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import { COLORS, LOOK, SPEC } from '../config';
import { PIECE_SLOTS, type PieceKind, type PieceSlot } from '../geometry';
import { type Gear5Geometry, type StickerMesh, normKey } from './pieces';

export interface PieceVisual {
  readonly pieceId: number;
  readonly slot: PieceSlot;
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshPhysicalMaterial;
  readonly pickMesh: THREE.Mesh;
  /** Carrier slider + two outer 53 bullet wedges (wing slots only, origin-centered). */
  readonly carrierGroup?: THREE.Group;
  readonly carrierPickMesh?: THREE.Mesh;
  /** Spinning 4-petal 51 cross pinion (`tcenter` slots only, child of `group`). */
  readonly pinionGroup?: THREE.Group;
}

export interface Gear5Visuals {
  readonly pieces: readonly PieceVisual[];
  readonly core: THREE.Mesh;
}

function toBufferGeometry(data: BodyData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return g;
}

function stickerToBufferGeometry(s: StickerMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3));
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  return g;
}

function mat3Transpose(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

export function buildGear5Visuals(geo: Gear5Geometry): Gear5Visuals {
  const sharedBody = {} as Record<PieceKind, THREE.BufferGeometry>;
  const sharedPick = {} as Record<PieceKind, THREE.BufferGeometry>;
  const sharedStickers = {} as Record<PieceKind, Map<string, THREE.BufferGeometry>>;

  for (const kind of ['corner', 'midge', 'wing', 'center', 'tcenter', 'xcenter'] as const) {
    const p = geo.protos[kind];
    sharedBody[kind] = toBufferGeometry(p.body);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(p.pick.positions, 3));
    pg.setIndex(new THREE.BufferAttribute(p.pick.indices, 1));
    sharedPick[kind] = pg;
    const smap = new Map<string, THREE.BufferGeometry>();
    for (const [k, s] of p.stickers) smap.set(k, stickerToBufferGeometry(s));
    sharedStickers[kind] = smap;
  }

  const wcBodyGeo = toBufferGeometry(geo.wingCarrier.body);
  const wcPickGeo = new THREE.BufferGeometry();
  wcPickGeo.setAttribute('position', new THREE.BufferAttribute(geo.wingCarrier.pick.positions, 3));
  wcPickGeo.setIndex(new THREE.BufferAttribute(geo.wingCarrier.pick.indices, 1));
  const wcStickers = new Map<string, THREE.BufferGeometry>();
  for (const [k, s] of geo.wingCarrier.stickers) wcStickers.set(k, stickerToBufferGeometry(s));

  const pinionBodyGeo = toBufferGeometry(geo.tcenterPinion.body);
  const pinionStickerGeo = stickerToBufferGeometry(geo.tcenterPinion.stickers.get('0,0,1')!);

  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const stickerMats = new Map<string, THREE.MeshStandardMaterial>();
  const getStickerMat = (face: keyof typeof COLORS) => {
    let m = stickerMats.get(face);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: COLORS[face],
        roughness: LOOK.stickerRoughness,
        metalness: 0.04,
      });
      stickerMats.set(face, m);
    }
    return m;
  };

  const addMatchingStickers = (
    target: THREE.Group,
    smap: ReadonlyMap<string, THREE.BufferGeometry>,
    slot: PieceSlot,
  ) => {
    const hT = mat3Transpose(slot.homeOri);
    for (const st of slot.stickers) {
      const protoKey = normKey(mat3Vec(hT, st.normal));
      const mat = getStickerMat(st.face);
      let matched = 0;
      for (const [k, sGeo] of smap) {
        if (k === protoKey || k.startsWith(`${protoKey}#`)) {
          target.add(new THREE.Mesh(sGeo, mat));
          matched++;
        }
      }
      if (matched === 0) throw new Error(`Missing prototype sticker ${protoKey} for ${slot.kind}`);
    }
  };

  const pieces: PieceVisual[] = PIECE_SLOTS.map((slot) => {
    const group = new THREE.Group();
    const isWing = slot.kind === 'wing';
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: isWing ? LOOK.wingBodyColor : LOOK.bodyColor,
      roughness: LOOK.bodyRoughness,
      metalness: isWing ? 0.08 : 0.04,
      clearcoat: LOOK.clearcoat,
      clearcoatRoughness: LOOK.clearcoatRoughness,
    });
    group.add(new THREE.Mesh(sharedBody[slot.kind], bodyMat));
    addMatchingStickers(group, sharedStickers[slot.kind], slot);

    const pickMesh = new THREE.Mesh(sharedPick[slot.kind], pickMat);
    pickMesh.userData.pieceId = slot.id;
    pickMesh.layers.set(1);
    group.add(pickMesh);

    let carrierGroup: THREE.Group | undefined;
    let carrierPickMesh: THREE.Mesh | undefined;
    if (isWing) {
      carrierGroup = new THREE.Group();
      carrierGroup.add(new THREE.Mesh(wcBodyGeo, bodyMat));
      addMatchingStickers(carrierGroup, wcStickers, slot);
      carrierPickMesh = new THREE.Mesh(wcPickGeo, pickMat);
      carrierPickMesh.userData.pieceId = slot.id;
      carrierPickMesh.layers.set(1);
      carrierGroup.add(carrierPickMesh);
    }

    let pinionGroup: THREE.Group | undefined;
    if (slot.kind === 'tcenter') {
      pinionGroup = new THREE.Group();
      pinionGroup.position.set(0, SPEC.axisCenter, SPEC.pinionCenterZ);
      pinionGroup.add(new THREE.Mesh(pinionBodyGeo, bodyMat));
      const st = slot.stickers[0]!;
      pinionGroup.add(new THREE.Mesh(pinionStickerGeo, getStickerMat(st.face)));
      group.add(pinionGroup);
    }

    return { pieceId: slot.id, slot, group, bodyMat, pickMesh, carrierGroup, carrierPickMesh, pinionGroup };
  });

  const core = new THREE.Mesh(
    toBufferGeometry(geo.core),
    new THREE.MeshStandardMaterial({ color: LOOK.coreColor, roughness: 0.72, metalness: 0.06 }),
  );

  return { pieces, core };
}

export function setHighlight(visuals: Gear5Visuals, pieceIds: ReadonlySet<number>): void {
  for (const p of visuals.pieces) {
    p.bodyMat.emissive.setHex(pieceIds.has(p.pieceId) ? LOOK.highlightEmissive : 0x000000);
  }
}
