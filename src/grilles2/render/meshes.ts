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
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import { FACE_COLORS, LOOK } from '../config';
import { FACE_NORMAL } from '../geometry';
import { PIECES, SHAPES, isHidden } from '../pieces';
import { type ShapeGeometry, buildShapeGeometry } from './csg';

/** Radius of the dark ball inside the puzzle; it stays below every face (at 1). */
const CORE_RADIUS = 0.97;

/** Geometry of every shape, indexed like SHAPES. */
export type ShapeSet = readonly ShapeGeometry[];

export function buildShapes(wasm: ManifoldToplevel): ShapeSet {
  return SHAPES.map((shape) => buildShapeGeometry(wasm, shape));
}

export async function loadShapes(): Promise<ShapeSet> {
  return baked('grilles2', 'mf8-grilles-2', async () => buildShapes(await loadManifoldKernel(wasmUrl)));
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
  const bodies = shapes.map((s) => geometry(s.body.positions, s.body.normals, s.body.indices));
  const stickers = shapes.map((s) =>
    s.stickers.map((st) => {
      // A flat sticker: every vertex has the face's own normal.
      const n = FACE_NORMAL[st.face];
      const normals = new Float32Array(st.positions.length);
      for (let i = 0; i < normals.length; i += 3) normals.set(n, i);
      return { face: st.face, geometry: geometry(st.positions, normals, st.indices) };
    }),
  );

  const root = new THREE.Group();
  root.name = 'grilles2';
  // A dark ball inside the pieces: the thin gaps between face layers run straight through the cube, and
  // without it the page behind shows through them in a face-on view. Every turn is about an axis through
  // the centre, so a ball never meets a moving piece's surface.
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(CORE_RADIUS, 48, 32),
    new THREE.MeshStandardMaterial({ color: LOOK.coreColor, roughness: 0.9, metalness: 0 }),
  );
  core.name = 'core';
  root.add(core);
  const visuals = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}`;
    group.userData.piece = id;
    const hidden = isHidden(piece);
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: hidden ? LOOK.coreColor : LOOK.plasticColor,
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.7,
    });
    group.add(new THREE.Mesh(bodies[piece.shape], bodyMaterial));
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    SHAPES[piece.shape].faces.forEach((face, k) => {
      const s = stickers[piece.shape].find((x) => x.face === face);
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
