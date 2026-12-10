/**
 * Scene objects: one group per piece, sharing the body and sticker geometry of its shape. Materials
 * are per piece so pieces can be highlighted.
 *
 * A piece's group is turned by (pose ∘ solved placement), so its mesh stays in the shape's own frame.
 */

import type { ManifoldToplevel } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import { type Mat3, mat3Mul } from '../../puzzle/vec';
import { loadManifoldKernel } from '../../render/manifold';
import { FACE_COLORS, LOOK, SHELL_RADIUS } from '../config';
import { CORE_PIECE, PIECES, PIECE_KINDS, type PieceKind } from '../pieces';
import { type ShapeGeometry, buildAllShapes } from './csg';

export type ShapeSet = Readonly<Record<PieceKind, ShapeGeometry>>;

export const buildShapes = (wasm: ManifoldToplevel): ShapeSet => buildAllShapes(wasm);

export async function loadShapes(): Promise<ShapeSet> {
  return buildShapes(await loadManifoldKernel(wasmUrl));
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

/** Orientation of a piece's group in the pose `pose` (every group sits at the centre). */
export function groupPlacement(piece: number, pose: Mat3, q: THREE.Quaternion): void {
  const m = mat3Mul(pose, PIECES[piece].rot);
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  q.setFromRotationMatrix(M4);
}

export function buildVisuals(shapes: ShapeSet): { root: THREE.Group; visuals: PieceVisual[] } {
  const bodies = new Map(
    PIECE_KINDS.map((k) => [k, geometry(shapes[k].body.positions, shapes[k].body.normals, shapes[k].body.indices)]),
  );
  const stickers = new Map(
    PIECE_KINDS.map((k) => [
      k,
      shapes[k].stickers.map((s) => ({
        name: `sticker-${s.layer}-${s.face}`,
        geometry: geometry(s.positions, s.normals, s.indices),
      })),
    ]),
  );

  const root = new THREE.Group();
  root.name = 'multiskewb';
  // The inside of the shell. Only its far half is drawn, so it never hides the ball: it just stops
  // the page showing through where a window looks past the ball and out of another one.
  const liner = new THREE.Mesh(
    new THREE.SphereGeometry(SHELL_RADIUS - 0.004, 64, 32),
    new THREE.MeshBasicMaterial({ color: LOOK.coreColor, side: THREE.BackSide }),
  );
  liner.name = 'liner';
  root.add(liner);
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
    const stickerMaterials = stickers.get(piece.kind)!.map((s, k) => {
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
      mesh.name = s.name;
      group.add(mesh);
      return material;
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
