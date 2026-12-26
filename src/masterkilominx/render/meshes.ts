/**
 * Scene objects. Three shapes are built (csg.ts) and shared: every piece is one of them turned into its
 * solved place by a rotation of the dodecahedron, inside a group that carries the state's pose.
 */

import * as THREE from 'three';
import { type Mat3, mat3Vec } from '../../puzzle/vec';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { CORE_RADIUS, FACE_COLORS, LOOK, MM } from '../config';
import { FACES, GROUP, faceOfPoint } from '../geometry';
import { PIECES, PIECE_KINDS, type Piece, type PieceKind } from '../pieces';
import { type BuiltShape, PROTOTYPES } from './csg';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

/** The rotation (a GROUP index) that takes the prototype's layers onto the piece's. */
export function placement(piece: Piece): number {
  const key = (outer: readonly number[], second: readonly number[]) => `${outer.join()}|${second.join()}`;
  const home = key(piece.outer, piece.second);
  const proto = PROTOTYPES[piece.kind];
  const g = GROUP.findIndex((m) => {
    const turned = (faces: readonly number[]) => faces.map((f) => faceOfPoint(mat3Vec(m, FACES[f].n))).sort((a, b) => a - b);
    return key(turned(proto.outer), turned(proto.second)) === home;
  });
  if (g < 0) throw new Error(`no rotation takes the ${piece.kind} to ${home}`);
  return g;
}

const M4 = new THREE.Matrix4();

/** Orientation of a group turned by the rotation `m` (every group sits at the centre). */
export function groupPlacement(m: Mat3, q: THREE.Quaternion): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

function bodyGeometry(shape: BuiltShape): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(shape.body.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(shape.body.normals, 3));
  g.setIndex(new THREE.BufferAttribute(shape.body.indices, 1));
  return g;
}

const plastic = (): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.7,
  });

export function buildVisuals(shapes: Readonly<Record<PieceKind, BuiltShape>>): { root: THREE.Group; visuals: PieceVisual[] } {
  const root = new THREE.Group();
  root.name = 'master-kilominx';
  const bodies = Object.fromEntries(PIECE_KINDS.map((k) => [k, bodyGeometry(shapes[k])])) as Record<PieceKind, THREE.BufferGeometry>;
  // one geometry per sticker of each shape, by kind and face
  const stickers = new Map(
    PIECE_KINDS.flatMap((k) =>
      shapes[k].stickers.map((s) => [`${k}:${s.face}`, buildVinylStickerGeometry(s.basis, s.outline, LOOK.stickerLiftMm * MM)] as const),
    ),
  );

  const core = new THREE.Mesh(new THREE.SphereGeometry(CORE_RADIUS, 48, 32), plastic());
  core.name = 'core';
  root.add(core);

  const visuals = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${piece.kind}`;
    group.userData.piece = id;
    const g = placement(piece);
    const home = new THREE.Group();
    groupPlacement(GROUP[g], home.quaternion);
    group.add(home);

    const bodyMaterial = plastic();
    home.add(new THREE.Mesh(bodies[piece.kind], bodyMaterial));

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    for (const face of PROTOTYPES[piece.kind].stickers) {
      const at = faceOfPoint(mat3Vec(GROUP[g], FACES[face].n));
      // Matte vinyl, as on the other puzzles in the app.
      const material = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[at],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(stickers.get(`${piece.kind}:${face}`)!, material);
      mesh.name = `sticker-${FACES[at].name}`;
      home.add(mesh);
      stickerMaterials.push(material);
    }
    root.add(group);
    return { piece: id, group, bodyMaterial, stickerMaterials };
  });
  return { root, visuals };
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
