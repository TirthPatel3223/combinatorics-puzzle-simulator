/**
 * Scene objects: one group per piece, sharing the body and sticker geometry of its shape. Materials
 * are per piece so pieces can be highlighted.
 *
 * A piece's group is placed at (pose ∘ solved placement), so its mesh stays in the shape's own frame.
 */

import type { ManifoldToplevel } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import { type Vec3, add, mat3Mul, mat3Vec } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import { FACE_COLORS, LOOK } from '../config';
import { FACE_NORMAL, type Pose } from '../geometry';
import { CORE_PIECE, PIECES, PIECE_KINDS, type PieceKind, SHAPES } from '../pieces';
import { type ShapeGeometry, buildShapeGeometry } from './csg';

export type ShapeSet = Readonly<Record<PieceKind, ShapeGeometry>>;

export function buildShapes(wasm: ManifoldToplevel): ShapeSet {
  return Object.fromEntries(PIECE_KINDS.map((k) => [k, buildShapeGeometry(wasm, SHAPES[k])])) as Record<
    PieceKind,
    ShapeGeometry
  >;
}

export async function loadShapes(): Promise<ShapeSet> {
  return baked('bubbloid4x4x5', 'carls-bubbloid-4x4x5', async () => buildShapes(await loadManifoldKernel(wasmUrl)));
}

export interface PieceVisual {
  readonly piece: number;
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
  g.computeBoundingBox();
  return g;
}

const M4 = new THREE.Matrix4();

/** Orientation and position of a piece's group in the pose `pose`. */
export function groupPlacement(piece: number, pose: Pose, q: THREE.Quaternion, at: THREE.Vector3): void {
  const p = PIECES[piece];
  const m = mat3Mul(pose.m, p.rot);
  const t: Vec3 = add(mat3Vec(pose.m, p.offset), pose.t);
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
  at.set(t[0], t[1], t[2]);
}

export function buildVisuals(shapes: ShapeSet): { root: THREE.Group; visuals: PieceVisual[] } {
  const bodies = new Map(
    PIECE_KINDS.map((k) => [k, geometry(shapes[k].body.positions, shapes[k].body.normals, shapes[k].body.indices)]),
  );
  const stickers = new Map(
    PIECE_KINDS.map((k) => [
      k,
      shapes[k].stickers.map((s) => {
        // A flat sticker: every vertex has the face's own normal.
        const n = FACE_NORMAL[s.face];
        const normals = new Float32Array(s.positions.length);
        for (let i = 0; i < normals.length; i += 3) normals.set(n, i);
        return { face: s.face, geometry: geometry(s.positions, normals, s.indices) };
      }),
    ]),
  );

  const root = new THREE.Group();
  root.name = 'bubbloid';
  const visuals = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${piece.kind}`;
    group.userData.piece = id;
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: id === CORE_PIECE ? LOOK.coreColor : LOOK.plasticColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    group.add(new THREE.Mesh(bodies.get(piece.kind)!, bodyMaterial));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    SHAPES[piece.kind].faces.forEach((face, k) => {
      const s = stickers.get(piece.kind)!.find((x) => x.face === face);
      if (!s) return;
      // Matte vinyl, as on the other puzzles in the app.
      const material = new THREE.MeshPhysicalMaterial({
        color: FACE_COLORS[piece.colors[k]],
        roughness: 0.45,
        metalness: 0,
        specularIntensity: 0.5,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(s.geometry, material);
      mesh.name = `sticker-${face}`;
      group.add(mesh);
      stickerMaterials.push(material);
    });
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
