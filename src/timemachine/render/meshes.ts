/**
 * Scene objects of the stickered Time Machine: one group per piece, built where the piece sits in the
 * solved puzzle and turned from there.
 *
 *  - Corner: a rounded cube eighth with three hub quarters standing on its outer faces, a coloured quarter
 *    sticker on each, and a curved-triangle sticker in the face corner outside the wheel.
 *  - Ring sector: a 30° piece of the wheel's ring, a coloured sticker with its number on top and a
 *    coloured sticker on the rim.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Mat3, Vec3 } from '../../puzzle/vec';
import { FACE_COLORS, LOOK, MM, SECTORS, SECTOR_DEG, WHEEL } from '../config';
import {
  type Face,
  FRAMES,
  NORMALS,
  cornerFaces,
  cornerSigns,
  faceOfNormal,
  numberOfSlot,
  slotAngle,
} from '../geometry';
import { CORNERS, PIECES, type TimeMachineState, homeOf } from '../state';
import { type P2, cornerTriangleOutline, quarterOutline, roundCorners, sectorOutline, sideAngle } from './shapes';

/** Half the gap between neighbouring pieces: pieces stand this far back from each cut. */
const G = (LOOK.gapMm * MM) / 2;
const BEV = LOOK.bevelMm * MM;
/** Black from the edge of the plastic (bevel included) to a sticker. */
const MARGIN = (LOOK.bevelMm + LOOK.stickerMarginMm) * MM;
const RADIUS = LOOK.stickerRadiusMm * MM;
const LIFT = LOOK.stickerLiftMm * MM;
const { hubRadius: RH, outerRadius: RO, height: H } = WHEEL;
/** The ring's inner radius: one gap outside the hub. */
const RI = RH + 2 * G;

export interface PieceVisual {
  readonly kind: 'corner' | 'ring';
  readonly id: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

/** Visual index: the 8 corners first, then the 72 ring sectors. */
export const visualIndex = (kind: 'corner' | 'ring', id: number): number => (kind === 'corner' ? id : CORNERS + id);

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

/** Matte vinyl, as on the other puzzles in the app. */
function stickerMaterial(color: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.45,
    metalness: 0,
    specularIntensity: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

// ---------------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------------

function flipWinding(g: THREE.BufferGeometry): void {
  const index = g.getIndex();
  if (index) {
    const a = index.array as unknown as number[];
    for (let i = 0; i < a.length; i += 3) {
      const t = a[i + 1];
      a[i + 1] = a[i + 2];
      a[i + 2] = t;
    }
    index.needsUpdate = true;
    return;
  }
  for (const attr of Object.values(g.attributes)) {
    const size = attr.itemSize;
    const arr = attr.array as unknown as number[];
    for (let t = 0; t < attr.count; t += 3) {
      for (let k = 0; k < size; k++) {
        const i1 = (t + 1) * size + k;
        const i2 = (t + 2) * size + k;
        const tmp = arr[i1];
        arr[i1] = arr[i2];
        arr[i2] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

/** Carry geometry from face coordinates (x right, y up, z out; z = 0 on the face plane) to the model. */
function place(g: THREE.BufferGeometry, ex: Vec3, ey: Vec3, ez: Vec3, origin: Vec3): THREE.BufferGeometry {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez));
  m.setPosition(origin[0], origin[1], origin[2]);
  g.applyMatrix4(m);
  if (m.determinant() < 0) flipWinding(g);
  return g;
}

/** A plastic solid over a 2D outline, standing on the face plane, `top` above it, with rounded edges. */
function solid(outline: P2[], top: number, inset = BEV): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: top - BEV,
    bevelEnabled: true,
    bevelThickness: BEV,
    bevelSize: inset,
    bevelOffset: 0,
    bevelSegments: 3,
    curveSegments: 1,
  });
  return g;
}

/** A flat sticker over a 2D outline at height z above the face plane. */
function flatSticker(outline: P2[], z: number): THREE.BufferGeometry {
  const round = roundCorners(outline, RADIUS);
  const g = new THREE.ShapeGeometry(new THREE.Shape(round.map(([x, y]) => new THREE.Vector2(x, y))));
  g.translate(0, 0, z);
  return g;
}

/** A strip on a wheel's rim between two angles, between two heights above the face plane. */
function rimSticker(a0: number, a1: number, z0: number, z1: number): THREE.BufferGeometry {
  const r = RO + LIFT;
  const steps = 10;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pos.push(r * c, r * s, z0, r * c, r * s, z1);
    nor.push(c, s, 0, c, s, 0);
    if (i < steps) {
      const k = 2 * i;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

const numberTextures = new Map<number, THREE.CanvasTexture>();
function numberTexture(n: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null; // headless: the numbers are not drawn
  let tex = numberTextures.get(n);
  if (tex) return tex;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = LOOK.numberColor;
  ctx.font = '800 104px "Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 96, 70);
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  numberTextures.set(n, tex);
  return tex;
}

const numberMaterials = new Map<number, THREE.MeshBasicMaterial>();
function numberMaterial(n: number): THREE.MeshBasicMaterial {
  let m = numberMaterials.get(n);
  if (!m) {
    const map = numberTexture(n);
    m = new THREE.MeshBasicMaterial({
      map,
      visible: map !== null,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    numberMaterials.set(n, m);
  }
  return m;
}

// ---------------------------------------------------------------------------------------------------
// Ring sectors: the same 12 shapes serve every wheel
// ---------------------------------------------------------------------------------------------------

interface SectorGeometry {
  readonly body: THREE.BufferGeometry;
  readonly top: THREE.BufferGeometry;
  readonly rim: THREE.BufferGeometry;
  readonly digit: THREE.BufferGeometry;
}

const DIGIT_W = 0.25;
const DIGIT_H = 0.167;

let sectorGeometries: SectorGeometry[] | null = null;
function sectorGeometry(slot: number): SectorGeometry {
  sectorGeometries ??= Array.from({ length: SECTORS }, (_, s) => {
    const a0 = (s * SECTOR_DEG * Math.PI) / 180;
    const a1 = ((s + 1) * SECTOR_DEG * Math.PI) / 180;
    // The plastic outline is pulled in by the bevel, which grows it back to the true size.
    const body = solid(sectorOutline(a0, a1, RI + BEV, RO - BEV, G + BEV), H);
    const top = flatSticker(sectorOutline(a0, a1, RI + MARGIN, RO - MARGIN, G + MARGIN), H + LIFT);
    const edge = sideAngle(G + MARGIN, RO);
    const rim = rimSticker(a0 + edge, a1 - edge, MARGIN * 0.8, H - MARGIN * 0.9);
    // The number sits in the middle of the sticker, upright when its sector is at the top of the wheel.
    const digit = new THREE.PlaneGeometry(DIGIT_W, DIGIT_H);
    const mid = slotAngle(s);
    const radius = (RI + RO) / 2 + 0.01;
    digit.rotateZ(mid - Math.PI / 2);
    digit.translate(radius * Math.cos(mid), radius * Math.sin(mid), H + LIFT * 2);
    return { body, top, rim, digit };
  });
  return sectorGeometries[slot];
}

function buildSector(piece: number): PieceVisual {
  const home = homeOf(piece);
  const geo = sectorGeometry(home.slot);
  const body = bodyMaterial();
  const sticker = stickerMaterial(FACE_COLORS[home.face]);

  // The mount carries face coordinates to the model, so the group itself can hold the piece's pose.
  const f = FRAMES[home.face];
  const n = NORMALS[home.face];
  const mount = new THREE.Group();
  mount.matrixAutoUpdate = false;
  mount.matrix.set(f[0], f[1], f[2], n[0], f[3], f[4], f[5], n[1], f[6], f[7], f[8], n[2], 0, 0, 0, 1);
  mount.add(new THREE.Mesh(geo.body, body));
  const top = new THREE.Mesh(geo.top, sticker);
  top.name = 'sticker-top';
  mount.add(top);
  const rim = new THREE.Mesh(geo.rim, sticker);
  rim.name = 'sticker-rim';
  mount.add(rim);
  const digit = new THREE.Mesh(geo.digit, numberMaterial(numberOfSlot(home.slot)));
  digit.name = `number-${numberOfSlot(home.slot)}`;
  mount.add(digit);

  const group = new THREE.Group();
  group.name = `ring-${piece}`;
  group.userData.piece = { kind: 'ring', id: piece };
  group.add(mount);
  return { kind: 'ring', id: piece, group, bodyMaterial: body, stickerMaterials: [sticker] };
}

// ---------------------------------------------------------------------------------------------------
// Corners
// ---------------------------------------------------------------------------------------------------

interface HubGeometry {
  readonly body: THREE.BufferGeometry;
  readonly sticker: THREE.BufferGeometry;
  readonly triangle: THREE.BufferGeometry;
}

/** The parts that stand on one outer face of a corner, in the face's coordinates, for the quadrant x, y > 0. */
function hubGeometry(): HubGeometry {
  const body = solid(quarterOutline(RH - BEV, G + BEV), H);
  const sticker = flatSticker(quarterOutline(RH - MARGIN, G + MARGIN), H + LIFT);
  // The wheel's rim stands out to RO; the triangle begins a margin beyond it and stops a margin from the cube's edge.
  const triangle = flatSticker(cornerTriangleOutline(RO + MARGIN, 1 - MARGIN), LIFT);
  return { body, sticker, triangle };
}

function buildCorner(i: number): PieceVisual {
  const signs = cornerSigns(i);
  const body = bodyMaterial();
  const group = new THREE.Group();
  group.name = `corner-${i}`;
  group.userData.piece = { kind: 'corner', id: i };

  // The cube eighth, from one half-gap off the centre to the outer faces.
  const size = 1 - G;
  const centre = (1 + G) / 2;
  const box = new RoundedBoxGeometry(size, size, size, 3, BEV);
  box.translate(signs[0] * centre, signs[1] * centre, signs[2] * centre);
  group.add(new THREE.Mesh(box, body));

  const stickers: THREE.MeshPhysicalMaterial[] = [];
  const hub = hubGeometry();
  const faces = cornerFaces(i);
  for (let k = 0; k < 3; k++) {
    // The face on axis k: its right-hand and up directions here are the other two axes, in cyclic order.
    const e = (axis: number): Vec3 => [axis === 0 ? signs[0] : 0, axis === 1 ? signs[1] : 0, axis === 2 ? signs[2] : 0];
    const ex = e((k + 1) % 3);
    const ey = e((k + 2) % 3);
    const ez = e(k);
    const origin: Vec3 = ez;
    const face = faceOfNormal(ez) as Face;
    if (!faces.includes(face)) throw new Error('Corner face mismatch');
    const material = stickerMaterial(FACE_COLORS[face]);
    stickers.push(material);
    group.add(new THREE.Mesh(place(hub.body.clone(), ex, ey, ez, origin), body));
    const quarter = new THREE.Mesh(place(hub.sticker.clone(), ex, ey, ez, origin), material);
    quarter.name = 'sticker-hub';
    group.add(quarter);
    const corner = new THREE.Mesh(place(hub.triangle.clone(), ex, ey, ez, origin), material);
    corner.name = 'sticker-corner';
    group.add(corner);
  }
  return { kind: 'corner', id: i, group, bodyMaterial: body, stickerMaterials: stickers };
}

export function buildVisuals(): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'time-machine';
  const visuals: PieceVisual[] = [];
  for (let i = 0; i < CORNERS; i++) visuals.push(buildCorner(i));
  for (let p = 0; p < PIECES; p++) visuals.push(buildSector(p));
  for (const v of visuals) root.add(v.group);
  return { root, visuals };
}

// ---------------------------------------------------------------------------------------------------
// Placement and highlight
// ---------------------------------------------------------------------------------------------------

const M4 = new THREE.Matrix4();

/** Orientation of a piece's group (every group sits at the centre of the puzzle). */
export function groupPlacement(m: Mat3, q: THREE.Quaternion): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

/** Put every piece where the position has it. */
export function placeAll(visuals: readonly PieceVisual[], state: TimeMachineState): void {
  for (const v of visuals) {
    groupPlacement(v.kind === 'corner' ? state.corners[v.id] : state.ringPoseOf(v.id), v.group.quaternion);
  }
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
